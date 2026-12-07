
import {
  ref,
  get,
  set,
  remove,
  update,
  runTransaction,
  onValue,
  onDisconnect,
  serverTimestamp
} from 'firebase/database';

import { auth, database } from '../firebase.js';
import { createSeededTextGenerator } from '../typing/textGenerator.js';

const ROOM_CHARACTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RECONNECT_GRACE_MS = 30_000;
const ROOM_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const lifecycleChecks = new Set();

export function generateRoomCode() {
  const randomValues = new Uint32Array(6);
  crypto.getRandomValues(randomValues);
  return Array.from(randomValues, value =>
    ROOM_CHARACTERS[value % ROOM_CHARACTERS.length]
  ).join('');
}

function makePlayer(name, roundNumber = 1) {
  return {
    name,
    ready: false,
    progress: 0,
    wpm: 0,
    accuracy: 100,
    finished: false,
    typed: '',
    returnedToLobby: false,
    lastResetRound: Number(roundNumber) || 1,
    presence: { online: false, lastSeen: Date.now() }
  };
}

export function getActiveRacePlayerIds(room) {
  return Object.entries(room?.activePlayers || {})
    .filter(([uid, active]) => active === true && room?.raceLeavers?.[uid] !== true)
    .map(([uid]) => uid)
}

function isOfflinePastGrace(player, now = Date.now()) {
  const presence = player?.presence;
  return presence?.online === false &&
    Number(presence.lastSeen) > 0 &&
    now - Number(presence.lastSeen) >= RECONNECT_GRACE_MS;
}

export async function createRoom(playerName, duration = 30) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');

  const name = playerName.trim();
  if (!name || name.length > 20) throw new Error('Player name must be 1–20 characters.');
  if (![15, 30, 60, 120].includes(duration)) throw new Error('Invalid game duration.');

  for (let attempt = 0; attempt < 5; attempt++) {
    const roomCode = generateRoomCode();
    const roomRef = ref(database, `rooms/${roomCode}`);
    const snapshot = await get(roomRef);
    if (snapshot.exists()) continue;

    await set(roomRef, {
      host: user.uid,
      status: 'waiting',
      settings: { duration },
      players: { [user.uid]: makePlayer(name) },
      createdAt: Date.now(),
      roundNumber: 1,
      expiresAt: Date.now() + ROOM_MAX_AGE_MS
    });
    return roomCode;
  }
  throw new Error('Could not generate a unique room code.');
}

export async function joinRoom(roomCode, playerName) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');

  const code = roomCode.trim().toUpperCase();
  const name = playerName.trim();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) throw new Error('Invalid room code.');
  if (!name || name.length > 20) throw new Error('Player name must be 1–20 characters.');

  const roomRef = ref(database, `rooms/${code}`);
  const snapshot = await get(roomRef);
  if (!snapshot.exists()) throw new Error('Room not found.');

  const room = snapshot.val();
  if (Number(room.expiresAt) > 0 && Date.now() >= Number(room.expiresAt)) {
    try {
      await remove(roomRef);
    } catch (error) {
      console.warn('Expired room cleanup will be retried later:', error);
    }
    throw new Error('This room has expired. Please ask the host to create a new one.');
  }

  if (room.status !== 'waiting') {
    throw new Error('This race is locked. New players can join after everyone returns to the lobby.');
  }
  if (room.players?.[user.uid]) throw new Error('You are already in this room.');

  await set(
    ref(database, `rooms/${code}/players/${user.uid}`),
    makePlayer(name, room.roundNumber || 1)
  );
  return code;
}

// Realtime Database runs this write on its server if this browser connection drops.
// The player record is retained so the same anonymous UID can reconnect after refresh.
export function watchRoomPresence(roomCode) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');

  const connectedRef = ref(database, '.info/connected');
  const presenceRef = ref(database, `rooms/${roomCode}/players/${user.uid}/presence`);
  const activePlayerRef = ref(database, `rooms/${roomCode}/activePlayers/${user.uid}`);

  let heartbeat = null;

  const unsubscribe = onValue(connectedRef, async snapshot => {
    if (snapshot.val() !== true) {
      if (heartbeat) {
        clearInterval(heartbeat);
        heartbeat = null;
      }
      return;
    }

    try {
      await onDisconnect(activePlayerRef).remove();
      await onDisconnect(presenceRef).set({
        online: false,
        lastSeen: serverTimestamp()
      });

      await Promise.all([
        set(activePlayerRef, true),
        set(presenceRef, {
          online: true,
          lastSeen: serverTimestamp()
        })
      ]);

      if (!heartbeat) {
        heartbeat = setInterval(() => {
          void set(presenceRef, {
            online: true,
            lastSeen: serverTimestamp()
          }).catch(error => console.error('Presence heartbeat failed:', error));
        }, 10_000);
      }
    } catch (error) {
      console.error('Could not update room presence:', error);
    }
  });

  return () => {
    unsubscribe();
    if (heartbeat) clearInterval(heartbeat);
    heartbeat = null;
  };
}

export async function setPlayerReady(roomCode, ready) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');
  if (typeof ready !== 'boolean') throw new Error('Invalid ready status.');

  await set(ref(database, `rooms/${roomCode}/players/${user.uid}/ready`), ready);
}

export async function updateRoomDuration(roomCode, duration) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');

  if (![15, 30, 60, 120].includes(Number(duration))) {
    throw new Error('Invalid game duration.');
  }

  const roomRef = ref(database, `rooms/${roomCode}`);
  const snapshot = await get(roomRef);
  if (!snapshot.exists()) throw new Error('Room no longer exists.');

  const room = snapshot.val();
  if (room.host !== user.uid) throw new Error('Only the host can change the duration.');
  if (room.status !== 'waiting') throw new Error('The duration can only be changed in the lobby.');

  await set(ref(database, `rooms/${roomCode}/settings/duration`), Number(duration));
}

export async function startRoom(roomCode, serverNow = Date.now()) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');

  const roomRef = ref(database, `rooms/${roomCode}`);
  const snapshot = await get(roomRef);
  if (!snapshot.exists()) throw new Error('Room no longer exists.');

  const room = snapshot.val();
  if (room.host !== user.uid) throw new Error('Only the host can start the game.');
  if (room.status !== 'waiting') throw new Error('This room has already started.');

  const players = Object.values(room.players || {});
  if (players.length < 2) throw new Error('At least 2 players are required.');
  if (!players.every(player => player.ready === true)) {
    throw new Error('Everyone must be ready before starting.');
  }
  const activePlayerIds = Object.entries(room.activePlayers || {})
    .filter(([, active]) => active === true)
    .map(([uid]) => uid);
  const playerIds = Object.keys(room.players || {});
  if (!playerIds.every(uid => activePlayerIds.includes(uid))) {
    throw new Error('Everyone must be connected before starting.');
  }

  // Clear the previous round before locking the room again.
  // These are separate child writes because the Spark rules
  // do not grant whole-room writes.
  await Promise.all([
    remove(ref(database, `rooms/${roomCode}/results`)),
    remove(ref(database, `rooms/${roomCode}/returnAcks`)),
    remove(ref(database, `rooms/${roomCode}/terminationOwner`)),
    remove(ref(database, `rooms/${roomCode}/raceLeavers`))
  ]);

  const startAt = Number(serverNow) + 5000;
  const textGenerator = createSeededTextGenerator(`${roomCode}:${startAt}`);
  const firstTextChunk = textGenerator.next(100);

  await set(ref(database, `rooms/${roomCode}/text`), firstTextChunk);
  await set(ref(database, `rooms/${roomCode}/startAt`), startAt);
  await set(ref(database, `rooms/${roomCode}/status`), 'countdown');
}

export async function activateRoom(roomCode) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');

  const roomRef = ref(database, `rooms/${roomCode}`);
  const roomSnapshot = await get(roomRef);
  if (!roomSnapshot.exists()) throw new Error('Room no longer exists.');

  const room = roomSnapshot.val();
  if (!room.players?.[user.uid]) throw new Error('You are not a player in this room.');
  if (room.status === 'running' || room.status === 'finished') return;
  if (room.status !== 'countdown') throw new Error('The race has not started yet.');

  const statusRef = ref(database, `rooms/${roomCode}/status`);

  const result = await runTransaction(statusRef, currentStatus => {
    if (currentStatus === 'countdown') return 'running';
    return currentStatus;
  }, { applyLocally: false });

  if (
    !result.committed &&
    result.snapshot.val() !== 'running' &&
    result.snapshot.val() !== 'finished'
  ) {
    throw new Error('Could not activate the race.');
  }
}

export async function updatePlayerProgress(
  roomCode,
  progress,
  wpm,
  accuracy,
  finished,
  typed = '',
  attempts = 0
) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');
  // Spark-compatible rooms store the current score in Realtime Database.
  // The client values are constrained by database rules but cannot be
  // independently verified without a server-side scoring service.
  const typedState = JSON.stringify({
    keydotTypingState: 1,
    value: String(typed).slice(0, 9000),
    attempts: Math.max(0, Number(attempts) || 0)
  });

  await update(ref(database, `rooms/${roomCode}/players/${user.uid}`), {
    progress: Math.max(0, Math.min(100, Number(progress) || 0)),
    wpm,
    accuracy,
    finished,
    typed: typedState
  });
}

export async function finalizeRoomResults(roomCode) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');
  const roomRef = ref(database, `rooms/${roomCode}`);
  const roomSnapshot = await get(roomRef);
  if (!roomSnapshot.exists()) throw new Error('Room no longer exists.');

  const room = roomSnapshot.val();
  if (!room.players?.[user.uid]) throw new Error('You are not a player in this room.');
  if (room.results?.players) return room.results;
  if (room.status !== 'running') throw new Error('The race is not ready to be finalized.');

  const players = Object.entries(room.players || {}).map(([uid, player]) => ({
    uid,
    name: player.name || 'Player',
    progress: Number(player.progress) || 0,
    wpm: Number(player.wpm) || 0,
    accuracy: Number.isFinite(Number(player.accuracy)) ? Number(player.accuracy) : 100,
    finished: player.finished === true
  }));
  players.sort((a, b) => b.wpm - a.wpm || b.accuracy - a.accuracy || a.uid.localeCompare(b.uid));

  const resultsRef = ref(database, `rooms/${roomCode}/results`);
  const transaction = await runTransaction(resultsRef, current => current ?? {
    createdAt: Date.now(),
    roundNumber: Number(room.roundNumber) || 1,
    players
  }, { applyLocally: false });
  if (!transaction.snapshot.exists()) throw new Error('Could not save the shared race results.');
  await set(ref(database, `rooms/${roomCode}/status`), 'finished');
  return transaction.snapshot.val();
}

async function tryReopenFinishedRoom(roomCode) {
  const roomRef = ref(database, `rooms/${roomCode}`);
  let snapshot = await get(roomRef);
  if (!snapshot.exists()) return;

  let room = snapshot.val();
  if (room.status !== 'finished') return;

  const players = room.players || {};
  const now = Date.now();
  const ackRef = ref(database, `rooms/${roomCode}/returnAcks`);

  // A disconnected player is treated as having returned only after the grace period.
  const staleOfflineIds = Object.entries(players)
    .filter(([uid, player]) =>
      !room.returnAcks?.[uid] && isOfflinePastGrace(player, now)
    )
    .map(([uid]) => uid);

  await Promise.all(staleOfflineIds.map(uid =>
    set(ref(database, `rooms/${roomCode}/returnAcks/${uid}`), true)
  ));

  snapshot = await get(roomRef);
  if (!snapshot.exists()) return;
  room = snapshot.val();

  const currentPlayers = Object.keys(room.players || {});
  const acknowledgements = room.returnAcks || {};

  const everyoneReturned = currentPlayers.length > 0 &&
    currentPlayers.every(uid => acknowledgements[uid] === true);

  if (!everyoneReturned) return;

  // Only the current host coordinates reopening the room.
  // This matches the roundNumber security rule and prevents every
  // player's browser from racing to write the same value.
  const user = auth.currentUser;
  if (!user || room.host !== user.uid) return;

  // The completed round number is stored in the results object.
  // Abort if another host-side call has already advanced the round.
  // Returning the unchanged value would still attempt a write and can
  // be rejected by the rule, which only permits an increment of exactly one.
  const completedRound =
    Number(room.results?.roundNumber) || Number(room.roundNumber) || 1;

  const roundResult = await runTransaction(
    ref(database, `rooms/${roomCode}/roundNumber`),
    currentRound => {
      if (Number(currentRound) === completedRound) {
        return completedRound + 1;
      }

      // Returning undefined aborts the transaction without attempting a write.
      return;
    },
    { applyLocally: false }
  );

  // Continue only if this call advanced the round or another concurrent
  // host-side call has already advanced it to the expected next round.
  if (Number(roundResult.snapshot.val()) !== completedRound + 1) return;

  const statusRef = ref(database, `rooms/${roomCode}/status`);

  const result = await runTransaction(statusRef, currentStatus => {
    if (currentStatus === 'finished') return 'waiting';

    // Avoid attempting a redundant write if another call reopened the room.
    return;
  }, { applyLocally: false });

  if (result.snapshot.val() === 'waiting') {
    await Promise.all([
      remove(ref(database, `rooms/${roomCode}/results`)),
      remove(ackRef)
    ]);
  }
}

async function pruneStalePlayers(roomCode, room) {
  const user = auth.currentUser;
  if (!user || room.host !== user.uid) return;

  const now = Date.now();

  const staleIds = Object.entries(room.players || {})
    .filter(([uid, player]) =>
      uid !== user.uid &&
      isOfflinePastGrace(player, now)
    )
    .map(([uid]) => uid);

  if (!staleIds.length) return;

  await Promise.all(staleIds.map(uid =>
    remove(ref(database, `rooms/${roomCode}/players/${uid}`)).catch(error => {
      console.warn(`Could not remove stale player ${uid}:`, error);
    })
  ));
}

async function tryMigrateHost(roomCode, room) {
  const user = auth.currentUser;
  if (!user || !room.players?.[user.uid]) return;

  const currentHost = room.host;
  const hostPlayer = room.players?.[currentHost];

  if (!currentHost || currentHost === user.uid) return;
  if (hostPlayer && !isOfflinePastGrace(hostPlayer)) return;

  const onlineCandidates = Object.entries(room.players)
    .filter(([, player]) => player.presence?.online === true)
    .map(([uid]) => uid)
    .sort();

  const electedHost = onlineCandidates[0];
  if (!electedHost || electedHost !== user.uid) return;

  const hostRef = ref(database, `rooms/${roomCode}/host`);

  await runTransaction(hostRef, existingHost => {
    if (existingHost === currentHost) return user.uid;
    return existingHost;
  }, { applyLocally: false });
}

// Run by connected room members when room snapshots change.
// This replaces the scheduled Cloud Function with client-coordinated recovery
// on the Spark plan.
export async function maintainRoomLifecycle(roomCode) {
  if (lifecycleChecks.has(roomCode)) return;
  lifecycleChecks.add(roomCode);

  try {
    const snapshot = await get(ref(database, `rooms/${roomCode}`));
    if (!snapshot.exists()) return;

    const room = snapshot.val();

    if (Number(room.expiresAt) > 0 && Date.now() >= Number(room.expiresAt)) {
      await remove(ref(database, `rooms/${roomCode}`)).catch(error => {
        console.warn('Could not remove expired room:', error);
      });
      return;
    }

    await tryMigrateHost(roomCode, room);

    if (room.status === 'waiting' || room.status === 'finished') {
      await pruneStalePlayers(roomCode, room);
    }

    if (room.status === 'finished') {
      await tryReopenFinishedRoom(roomCode);
    }

    // Each returning player resets only their own record.
    // The lobby's ready check prevents a new round from starting
    // until all players are ready again.
    const user = auth.currentUser;
    const ownPlayer = room.players?.[user?.uid];
    const currentRound = Number(room.roundNumber) || 1;

    if (
      room.status === 'waiting' &&
      ownPlayer &&
      Number(ownPlayer.lastResetRound || 0) < currentRound
    ) {
      await update(ref(database, `rooms/${roomCode}/players/${user.uid}`), {
        ready: false,
        progress: 0,
        wpm: 0,
        accuracy: 100,
        finished: false,
        typed: '',
        returnedToLobby: false,
        lastResetRound: currentRound
      });
    }
  } catch (error) {
    console.error('Room lifecycle maintenance failed:', error);
  } finally {
    lifecycleChecks.delete(roomCode);
  }
}

export async function acknowledgeResultsAndReturn(roomCode) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');

  const playerRef = ref(database, `rooms/${roomCode}/players/${user.uid}`);
  const playerSnapshot = await get(playerRef);

  if (!playerSnapshot.exists()) {
    throw new Error('You are no longer in this room.');
  }

  await Promise.all([
    update(playerRef, { returnedToLobby: true }),
    set(ref(database, `rooms/${roomCode}/returnAcks/${user.uid}`), true)
  ]);

  await tryReopenFinishedRoom(roomCode);
}

export async function leaveActiveRace(roomCode) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');

  const roomSnapshot = await get(ref(database, `rooms/${roomCode}`));
  if (!roomSnapshot.exists() || roomSnapshot.val().status !== 'running') {
    throw new Error('This race is no longer active.');
  }

  await set(ref(database, `rooms/${roomCode}/raceLeavers/${user.uid}`), true);
}

// Count online racers who have not returned to the lobby. Spark rules can
// verify the requester is still racing and synchronize the transition, but
// they cannot independently count children in the roster.
export async function terminateRaceForLastPlayer(roomCode) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');

  const roomRef = ref(database, `rooms/${roomCode}`);
  const snapshot = await get(roomRef);
  if (!snapshot.exists()) return false;

  const room = snapshot.val();
  const activePlayers = getActiveRacePlayerIds(room);
  if (room.status !== 'running' || activePlayers.length !== 1 || activePlayers[0] !== user.uid) {
    return false;
  }

  await set(ref(database, `rooms/${roomCode}/terminationOwner/${user.uid}`), true);
  const confirmedSnapshot = await get(roomRef);
  if (!confirmedSnapshot.exists()) return false;
  const confirmedRoom = confirmedSnapshot.val();
  const confirmedActivePlayers = getActiveRacePlayerIds(confirmedRoom);
  if (
    confirmedRoom.status !== 'running' ||
    confirmedActivePlayers.length !== 1 ||
    confirmedActivePlayers[0] !== user.uid
  ) {
    return false;
  }

  const result = await runTransaction(ref(database, `rooms/${roomCode}/status`), status => {
    if (status === 'running') return 'terminated';
    return;
  }, { applyLocally: false });

  return result.snapshot.val() === 'terminated';
}

export async function claimTerminatedRace(roomCode) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');

  const snapshot = await get(ref(database, `rooms/${roomCode}`));
  if (!snapshot.exists()) return false;
  const room = snapshot.val();
  const activePlayers = getActiveRacePlayerIds(room);
  if (room.status !== 'terminated' || activePlayers.length !== 1 || activePlayers[0] !== user.uid) {
    return false;
  }
  if (room.terminationOwner?.[user.uid] === true) return true;

  await set(ref(database, `rooms/${roomCode}/terminationOwner/${user.uid}`), true);
  return true;
}

export async function returnFromTerminatedRace(roomCode) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');

  const roomRef = ref(database, `rooms/${roomCode}`);
  const snapshot = await get(roomRef);
  if (!snapshot.exists()) throw new Error('Room no longer exists.');

  const room = snapshot.val();
  if (room.status !== 'terminated' || room.terminationOwner?.[user.uid] !== true) {
    throw new Error('This player cannot return the terminated race to the lobby.');
  }

  await set(ref(database, `rooms/${roomCode}/status`), 'waiting');
  await Promise.all([
    update(ref(database, `rooms/${roomCode}/players/${user.uid}`), {
      ready: false,
      progress: 0,
      wpm: 0,
      accuracy: 100,
      finished: false,
      typed: '',
      returnedToLobby: false,
      lastResetRound: Number(room.roundNumber) || 1
    }),
    remove(ref(database, `rooms/${roomCode}/raceLeavers`))
  ]);
  await remove(ref(database, `rooms/${roomCode}/terminationOwner`));
}

export async function leaveRoom(roomCode) {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in.');

  const roomRef = ref(database, `rooms/${roomCode}`);
  const snapshot = await get(roomRef);
  if (!snapshot.exists()) return;

  const room = snapshot.val();

  const otherPlayers = Object.entries(room.players || {})
    .filter(([uid]) => uid !== user.uid);

  if (room.host === user.uid) {
    const onlineReplacement = otherPlayers
      .filter(([, player]) => player.presence?.online === true)
      .map(([uid]) => uid)
      .sort()[0];

    const replacement = onlineReplacement ||
      otherPlayers.map(([uid]) => uid).sort()[0];

    if (replacement) {
      // Transfer ownership before removing the current host.
      await set(ref(database, `rooms/${roomCode}/host`), replacement);
    } else {
      // Delete the room if the host is the last player.
      await remove(roomRef);
      return;
    }
  }

  // Remove only the player's record.
  // Do not delete individual returnAcks entries here because
  // the Firebase rules do not permit this deletion while waiting.
  await remove(ref(database, `rooms/${roomCode}/players/${user.uid}`));
  await remove(ref(database, `rooms/${roomCode}/activePlayers/${user.uid}`));

  await maintainRoomLifecycle(roomCode);
}
