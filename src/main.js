import { APP_TEMPLATE } from './ui/appTemplate.js';
import { get, onValue, ref } from 'firebase/database';
import { auth, database } from './firebase.js';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { generateRandomName } from './multiplayer/names.js';
import {
  createRoom,
  joinRoom,
  leaveRoom,
  setPlayerReady,
  updateRoomDuration,
  startRoom,
  activateRoom,
  updatePlayerProgress,
  finalizeRoomResults,
  watchRoomPresence,
  acknowledgeResultsAndReturn,
  maintainRoomLifecycle,
  terminateRaceForLastPlayer,
  claimTerminatedRace,
  returnFromTerminatedRace,
  leaveActiveRace,
  getActiveRacePlayerIds
} from './multiplayer/room.js';
import { gsap } from 'gsap';
import { TypingSession } from './typing/typingEngine.js';
import { createTextGenerator, createSeededTextGenerator } from './typing/textGenerator.js';
import './style.css'


// Wait for Firebase to restore the anonymous session before creating a new one.
// This keeps the same UID after refresh, which is how room reconnection works.
onAuthStateChanged(auth, async user => {
  if (!user) {
    try {
      await signInAnonymously(auth);
    } catch (error) {
      console.error('Firebase authentication failed:', error);
    }
    return;
  }

  console.log('Firebase connected!');
  console.log('Player UID:', user.uid);

  const savedRoomCode = localStorage.getItem('keydot-active-room');
  if (!savedRoomCode || currentRoomCode) return;

  try {
    const roomSnapshot = await get(ref(database, `rooms/${savedRoomCode}`));
    const room = roomSnapshot.val();
    if (room?.players?.[user.uid]) {
      openRoomLobby(savedRoomCode);
      showToast('Reconnected to your room.');
    } else {
      localStorage.removeItem('keydot-active-room');
    }
  } catch (error) {
    console.error('Could not restore the previous room:', error);
  }
});

const themes = [
  { id: 'retro-arcade', name: 'Retro Arcade' },
  { id: 'chrome-static', name: 'Chrome Static' },
  { id: 'strawberry-panic', name: 'Strawberry Panic' },
  { id: 'grape-soda', name: 'Grape Soda' },
  { id: 'miami-vice', name: 'Miami Vice' },
  { id: 'arctic-rush', name: 'Arctic Rush' },
  { id: 'cyber-blood', name: 'Cyber Blood' },
  { id: 'deep-ocean', name: 'Deep Ocean' }
]

const themeColors = {
  'retro-arcade': '#17152B',
  'chrome-static': '#09090B',
  'strawberry-panic': '#21151D',
  'grape-soda': '#171126',
  'miami-vice': '#17152C',
  'arctic-rush': '#101923',
  'cyber-blood': '#150F12',
  'deep-ocean': '#0B171B'
}

const savedTheme = localStorage.getItem('keydot-theme')
const initialTheme = themes.some(theme => theme.id === savedTheme)
  ? savedTheme
  : 'retro-arcade'

document.documentElement.dataset.theme = initialTheme

const app = document.querySelector('#app')

app.innerHTML = APP_TEMPLATE;

// Keep the modal directly under body so it always covers the entire viewport.
const resultsOverlay = document.querySelector('#results-overlay')
const toast = document.querySelector('#toast')
document.body.appendChild(resultsOverlay)
document.body.appendChild(toast)

// Theme switching: all built-in themes share the same persistent selector.
const themeTrigger = document.querySelector('#theme-trigger')
const themePopover = document.querySelector('#theme-popover')
const themeChoices = document.querySelectorAll('.theme-choice')

function applyTheme(themeId) {
  const theme = themes.find(item => item.id === themeId)
  if (!theme) return

  document.documentElement.dataset.theme = themeId
  localStorage.setItem('keydot-theme', themeId)
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', themeColors[themeId])

  themeChoices.forEach(button => {
    button.classList.toggle('selected', button.dataset.theme === themeId)
  })
}

themeTrigger.addEventListener('click', () => {
  themePopover.hidden = !themePopover.hidden
})

themeChoices.forEach(button => {
  button.addEventListener('click', () => {
    applyTheme(button.dataset.theme)
    themePopover.hidden = true
  })
})

document.addEventListener('click', event => {
  if (!event.target.closest('.theme-control')) themePopover.hidden = true
})

applyTheme(initialTheme)

// GSAP intro sequence
const introMark = document.querySelector('#intro-mark')
const introDot = document.querySelector('#intro-dot')
const introKey = document.querySelector('#intro-key')
const introFinalDot = document.querySelector('#intro-final-dot')
const modeContent = document.querySelector('#mode-content')

// Keep the choices hidden until the Keydot wordmark resolves into Key.
gsap.set(introMark, {
  autoAlpha: 0,
  scale: 0.92,
  letterSpacing: '-0.08em',
  willChange: 'opacity, transform'
})
gsap.set(introFinalDot, { autoAlpha: 0, scale: 0.25, transformOrigin: 'center' })
gsap.set(modeContent, { autoAlpha: 0, y: 36, scale: 0.99, pointerEvents: 'none' })

const introTimeline = gsap.timeline({
  onComplete: () => {
    modeContent.style.pointerEvents = 'auto'
    introMark.style.willChange = 'auto'
    document.querySelector('.app-shell').classList.add('brand-visible')
  }
})

introTimeline.to(introMark, {
  autoAlpha: 1,
  scale: 1,
  duration: 0.72,
  ease: 'power2.out'
})
introTimeline.to({}, { duration: 0.34 })

// Place punctuation immediately after the stable "Key", then converge d/o/t
// into that point so the finished mark reads naturally as "Key.".
const dotConvergence = []
const dotLetters = [...introDot.children]
introTimeline.call(() => {
  const markRect = introMark.getBoundingClientRect()
  const keyRect = introKey.getBoundingClientRect()
  const fontSize = parseFloat(getComputedStyle(introMark).fontSize)
  gsap.set(introFinalDot, {
    left: `${keyRect.right - markRect.left + fontSize * 0.025}px`,
    // Sit around the text baseline so the period reads after the bottom of "y".
    top: `${fontSize * 0.78}px`
  })
  const targetRect = introFinalDot.getBoundingClientRect()
  const centerShift = markRect.left + markRect.width / 2 -
    (keyRect.left + targetRect.right) / 2
  dotLetters.forEach(letter => {
    const letterRect = letter.getBoundingClientRect()
    dotConvergence.push({
      element: letter,
      x: targetRect.left + targetRect.width / 2 -
        (letterRect.left + letterRect.width / 2) - centerShift,
      y: targetRect.top + targetRect.height / 2 - (letterRect.top + letterRect.height / 2)
    })
  })
  dotConvergence.centerShift = centerShift
})
introTimeline.to(dotLetters, {
  x: index => dotConvergence[index].x,
  y: index => dotConvergence[index].y,
  scale: 0.12,
  autoAlpha: 0,
  duration: 0.78,
  stagger: 0.055,
  ease: 'power2.inOut'
}, '+=0.08')
introTimeline.to(introMark, {
  x: () => dotConvergence.centerShift,
  duration: 0.78,
  ease: 'power2.inOut'
}, '<')
introTimeline.to(introFinalDot, {
  autoAlpha: 1,
  scale: 1,
  duration: 0.42,
  ease: 'power2.out'
}, '<0.36')
introTimeline.to({}, { duration: 0.58 })
introTimeline.to(introMark, {
  autoAlpha: 0,
  y: () => -parseFloat(getComputedStyle(introMark).fontSize) * 0.38,
  scale: 0.98,
  duration: 0.44,
  ease: 'power2.in'
})
introTimeline.to(modeContent, {
  autoAlpha: 1,
  y: 0,
  scale: 1,
  duration: 0.56,
  ease: 'power2.out'
}, '-=0.18')
introTimeline.fromTo('.mode-prompt',
  { autoAlpha: 0, y: 12 },
  { autoAlpha: 1, y: 0, duration: 0.36, ease: 'power2.out' },
  '-=0.35'
)
introTimeline.fromTo('.mode-card',
  { autoAlpha: 0, y: 32, rotationX: 7, scale: 0.96 },
  {
    autoAlpha: 1,
    y: 0,
    rotationX: 0,
    scale: 1,
    duration: 0.56,
    ease: 'power2.out',
    stagger: 0.1
  },
  '-=0.12'
)


document.querySelector('#practice-choice').addEventListener('click', openPractice)
document.querySelector('#brand-home').addEventListener('click', () => {
  // Use the existing leave flows when a room is active so the player is
  // removed cleanly before returning to the main menu.
  if (roomLobbyScreen && !roomLobbyScreen.hidden) {
    lobbyBackButton.click()
    return
  }

  if (multiplayerGameScreen && !multiplayerGameScreen.hidden) {
    openRaceExitModal('main-menu')
    return
  }

  returnHome()
})

// Screen references and room setup state
const homeScreen = document.querySelector('#home-screen')
const practiceScreen = document.querySelector('#practice-screen')
const roomSetupScreen = document.querySelector('#room-setup-screen')
const multiplayerScreen = document.querySelector('#multiplayer-screen')
const joinRoomScreen = document.querySelector('#join-room-screen')
const joinPlayerNameInput = document.querySelector('#join-player-name')
const roomCodeInput = document.querySelector('#room-code-input')
const playerNameInput = document.querySelector('#player-name')
const roomLobbyScreen = document.querySelector('#room-lobby-screen');
const lobbyRoomCode = document.querySelector('#lobby-room-code');
const lobbyPlayerCount = document.querySelector('#lobby-player-count');
const lobbyPlayerList = document.querySelector('#lobby-player-list');
const copyRoomCodeButton = document.querySelector('#copy-room-code');
const lobbyBackButton = document.querySelector('#lobby-back');
const lobbyExitModal = document.querySelector('#lobby-exit-modal');
const confirmLobbyExitButton = document.querySelector('#confirm-lobby-exit');
const cancelLobbyExitButton = document.querySelector('#cancel-lobby-exit');
document.body.appendChild(lobbyExitModal);
const lobbyReadyButton = document.querySelector('#lobby-ready-button');
const lobbyStatus = document.querySelector('#lobby-status');
const lobbyStartButton = document.querySelector('#lobby-start-button');
const lobbyDurationField = document.querySelector('#lobby-duration-field');
const lobbyDurationOptions = document.querySelector('#lobby-duration-options');
const multiplayerGameScreen = document.querySelector('#multiplayer-game-screen');
const raceTime = document.querySelector('#race-time');
const raceWpm = document.querySelector('#race-wpm');
const raceAccuracy = document.querySelector('#race-accuracy');
const raceCharacters = document.querySelector('#race-characters');
const raceState = document.querySelector('#race-state');
const raceTypingArea = document.querySelector('#race-typing-area');
const raceTypingText = document.querySelector('#race-typing-text');
const raceTypingInput = document.querySelector('#race-typing-input');
const raceFinishPanel = document.querySelector('#race-finish-panel');
const racePodium = document.querySelector('#race-podium');
const raceFinalStandings = document.querySelector('#race-final-standings');
document.body.appendChild(raceFinishPanel);

let isStartingRoom = false;
let lastObservedRoomStatus = null;

let currentRoomCode = null;
let currentPlayerReady = false;
let isUpdatingReady = false;
let isUpdatingRoomDuration = false;
let lobbyAllPlayersReady = false;
let currentLobbyDuration = 30;
let canEditLobbyDuration = false;

let selectedRoomDuration = 30
let pendingRoomSettings = null
let pendingJoinRoom = null

// Multiplayer navigation
document.querySelector('#room-choice').addEventListener('click', openMultiplayerScreen)
document.querySelector('#multiplayer-back-home').addEventListener('click', returnHome)
document.querySelector('#create-room-choice').addEventListener('click', openRoomSetup)
document.querySelector('#join-room-choice').addEventListener('click', openJoinRoom)
document.querySelector('#join-room-back').addEventListener('click', openMultiplayerScreen)
document.querySelector('#room-back-home').addEventListener('click', openMultiplayerScreen)

function openMultiplayerScreen() {
  document.querySelector('.app-shell').classList.add('practice-active')
  document.querySelector('#brand-home').classList.add('is-compact')

  homeScreen.hidden = true
  practiceScreen.hidden = true
  roomSetupScreen.hidden = true
  joinRoomScreen.hidden = true
  multiplayerScreen.hidden = false

  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function openJoinRoom() {
  document.querySelector('.app-shell').classList.add('practice-active')
  document.querySelector('#brand-home').classList.add('is-compact')

  homeScreen.hidden = true
  practiceScreen.hidden = true
  multiplayerScreen.hidden = true
  roomSetupScreen.hidden = true
  joinRoomScreen.hidden = false

  joinPlayerNameInput.value = generateRandomName()
  roomCodeInput.value = ''
  refreshJoinRoomPreview()

  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// Room setup screen
function openRoomSetup() {
  document.querySelector('.app-shell').classList.add('practice-active')
  document.querySelector('#brand-home').classList.add('is-compact')

  homeScreen.hidden = true
  practiceScreen.hidden = true
  multiplayerScreen.hidden = true
  joinRoomScreen.hidden = true
  roomSetupScreen.hidden = false

  playerNameInput.value = generateRandomName()

  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// Generate another random display name.
document.querySelector('#random-name').addEventListener('click', () => {
  playerNameInput.value = generateRandomName()
})

// Generate another random name on the Join Room screen.
document.querySelector('#join-random-name').addEventListener('click', () => {
  joinPlayerNameInput.value = generateRandomName()
})

// Keep room codes uppercase as the user types.
roomCodeInput.addEventListener('input', () => {
  roomCodeInput.value = roomCodeInput.value.toUpperCase().replace(/\s/g, '')
})

let joinPreviewRequest = 0
async function refreshJoinRoomPreview() {
  const requestId = ++joinPreviewRequest
  const code = roomCodeInput.value.trim().toUpperCase()
  const preview = document.querySelector('#join-room-preview')
  const count = document.querySelector('#join-preview-count')

  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    preview.innerHTML = '<p class="room-field-hint">Enter a 6-character room code to preview its players.</p>'
    count.textContent = '—'
    return
  }

  preview.innerHTML = '<p class="room-field-hint">Looking up room...</p>'
  try {
    const snapshot = await get(ref(database, `rooms/${code}`))
    if (requestId !== joinPreviewRequest) return
    if (!snapshot.exists()) {
      preview.innerHTML = '<p class="room-field-hint">Room not found.</p>'
      count.textContent = '0'
      return
    }

    const room = snapshot.val()
    const entries = Object.entries(room.players || {})
    count.textContent = String(entries.length)
    if (room.status !== 'waiting') {
      preview.innerHTML = '<p class="room-field-hint">This race has started. New players cannot join until the lobby reopens.</p>'
      return
    }
    preview.innerHTML = ''
    entries.forEach(([uid, player]) => {
      const row = document.createElement('div')
      row.className = 'room-preview-player'
      const avatar = document.createElement('span')
      avatar.className = 'room-preview-avatar'
      avatar.textContent = (player.name || 'P').trim().charAt(0).toUpperCase()
      const name = document.createElement('strong')
      name.textContent = `${player.name || 'Player'}${uid === auth.currentUser?.uid ? ' (You)' : ''}`
      const state = document.createElement('span')
      state.textContent = uid === room.host ? 'HOST' : (player.presence?.online ? 'ONLINE' : 'RECONNECTING')
      row.append(avatar, name, state)
      preview.appendChild(row)
    })
  } catch (error) {
    if (requestId !== joinPreviewRequest) return
    preview.innerHTML = '<p class="room-field-hint">Could not load room preview.</p>'
    count.textContent = '—'
  }
}
roomCodeInput.addEventListener('input', refreshJoinRoomPreview)
playerNameInput.addEventListener('input', () => {
  document.querySelector('#create-preview-name').textContent = playerNameInput.value.trim() || 'You'
})


// Select room duration.
document.querySelectorAll('[data-room-duration]').forEach(button => {
  button.addEventListener('click', () => {
    selectedRoomDuration = Number(button.dataset.roomDuration)

    document.querySelectorAll('[data-room-duration]').forEach(option => {
      option.classList.toggle('active', option === button)
    })
  })
})

let stopListeningToRoom = null;
let stopListeningToPresence = null;

let serverTimeOffset = 0;

onValue(ref(database, '.info/serverTimeOffset'), (snapshot) => {
  serverTimeOffset = snapshot.val() || 0;
});

let countdownInterval = null;
let countdownFinishTimeout = null;
let activeCountdownTarget = null;

// Multiplayer match state. Typing and scoring are handled by the shared engine.
let raceStarted = false;
let raceFinished = false;
let raceFinalizing = false;
let raceEndReached = false;
let leftActiveRace = false;
let raceTerminationHandled = false;
let raceTerminationActionPending = false;
let raceStartTime = null;
let raceDuration = 30;
let raceTargetText = '';
let raceTimer = null;
let raceSyncInterval = null;
let raceTextGenerator = null;
let raceTypingSession = new TypingSession();

const raceLeaveButton = document.querySelector('#race-leave-button');
const raceReturnHomeButton = document.querySelector('#race-return-home');
const raceMainMenuButton = document.querySelector('#race-main-menu');

function getRaceStats() {
  const elapsedSeconds = Math.max(
    0.1,
    ((Date.now() + serverTimeOffset) - raceStartTime) / 1000
  );
  return raceTypingSession.getStats(elapsedSeconds);
}

function advanceTypingViewport(area, textElement) {
  const current = textElement.querySelector('.is-current')
  if (!current) return

  const lineHeight = parseFloat(getComputedStyle(textElement).lineHeight) ||
    current.getBoundingClientRect().height || 28
  const areaRect = area.getBoundingClientRect()
  const currentRect = current.getBoundingClientRect()
  const lineTopInViewport = currentRect.top - areaRect.top
  const bottomThreshold = area.clientHeight - lineHeight * 1.25

  if (lineTopInViewport < bottomThreshold) return

  // Move the visible text window in one settled step. Keeping the caret near
  // the top leaves the next lines visible until the caret approaches the
  // bottom again, without an animation that can be interrupted by typing.
  const contentTop = lineTopInViewport + area.scrollTop
  const targetScrollTop = contentTop - lineHeight * 1.5
  const maxScrollTop = Math.max(0, area.scrollHeight - area.clientHeight)
  area.scrollTop = Math.max(0, Math.min(targetScrollTop, maxScrollTop))
}

const typingRenderStates = new WeakMap()

function setTypingCharacterState(container, target, typed, index) {
  const character = container.children[index]
  if (!character) return

  const isTyped = index < typed.length
  character.classList.toggle('is-correct', isTyped && typed[index] === target[index])
  character.classList.toggle('is-incorrect', isTyped && typed[index] !== target[index])
  character.classList.toggle('is-current', index === typed.length)
}

function updateTypingCharacters(container, target, typed) {
  const previous = typingRenderStates.get(container)
  const canAppend = previous && target.startsWith(previous.target)

  if (!canAppend) {
    container.replaceChildren()
    for (let index = 0; index < target.length; index++) {
      const character = document.createElement('span')
      character.className = 'typing-character'
      character.textContent = target[index]
      container.appendChild(character)
    }
    for (let index = 0; index <= Math.min(typed.length, target.length - 1); index++) {
      setTypingCharacterState(container, target, typed, index)
    }
  } else {
    for (let index = previous.target.length; index < target.length; index++) {
      const character = document.createElement('span')
      character.className = 'typing-character'
      character.textContent = target[index]
      container.appendChild(character)
    }

    // Only characters changed by typing, deleting, or replacing text need
    // their correctness styles recalculated. Keeping the other spans intact
    // preserves the scroll position and avoids rebuilding the whole passage.
    let prefix = 0
    while (
      prefix < previous.typed.length &&
      prefix < typed.length &&
      previous.typed[prefix] === typed[prefix]
    ) prefix++

    let suffix = 0
    while (
      suffix < previous.typed.length - prefix &&
      suffix < typed.length - prefix &&
      previous.typed[previous.typed.length - 1 - suffix] ===
        typed[typed.length - 1 - suffix]
    ) suffix++

    const changedEnd = Math.max(previous.typed.length, typed.length) - suffix
    for (let index = prefix; index < changedEnd; index++) {
      setTypingCharacterState(container, target, typed, index)
    }
    setTypingCharacterState(container, target, typed, previous.typed.length)
    setTypingCharacterState(container, target, typed, typed.length)
  }

  typingRenderStates.set(container, { target, typed })
}

function extendRacePassageIfNeeded() {
  if (!raceTextGenerator) return;
  while (raceTargetText.length - raceTypingInput.value.length < 700) {
    raceTargetText += ' ' + raceTextGenerator.next(100);
  }
}

function renderRaceText() {
  const typed = raceTypingInput.value;
  updateTypingCharacters(raceTypingText, raceTargetText, typed)

  advanceTypingViewport(raceTypingArea, raceTypingText)
}

function updateRaceDashboard() {
  const stats = getRaceStats();
  raceWpm.textContent = stats.netWpm;
  raceAccuracy.innerHTML = `${Math.round(stats.accuracy)}<span>%</span>`;
  raceCharacters.textContent = stats.characters;
  return stats;
}

function sendRaceProgress(stats, finished = false) {
  if (!currentRoomCode) return Promise.resolve();

  // Keep the existing Firebase player fields so the current Spark rules
  // and room schema remain compatible. wpm stores adjusted (net) WPM.
  return updatePlayerProgress(
    currentRoomCode,
    Math.min(100, stats.typed),
    stats.netWpm,
    Math.round(stats.accuracy * 100) / 100,
    finished,
    raceTypingInput.value,
    stats.typed
  ).catch(error => {
    console.error('Could not update race progress:', error);
    throw error;
  });
}

function showRaceResults(resultPlayers) {
  if (raceFinished || !Array.isArray(resultPlayers)) return;

  raceFinished = true;
  raceEndReached = true;
  raceFinalizing = false;
  raceStarted = false;

  clearInterval(raceTimer);
  clearInterval(raceSyncInterval);
  raceTypingInput.disabled = true;
  roomLobbyScreen.hidden = true;
  multiplayerGameScreen.hidden = false;
  raceTerminationModal.hidden = true;
  document.body.classList.add('keydot-match-active');
  raceState.textContent = 'COMPLETED';

  const sortedPlayers = [...resultPlayers].sort((a, b) => {
    if (Number(b.wpm) !== Number(a.wpm)) return Number(b.wpm) - Number(a.wpm);
    if (Number(b.accuracy) !== Number(a.accuracy)) {
      return Number(b.accuracy) - Number(a.accuracy);
    }
    return String(a.uid).localeCompare(String(b.uid));
  });

  raceReturnHomeButton.disabled = false;
  raceReturnHomeButton.innerHTML = 'Play Again <span>↗</span>';
  racePodium.innerHTML = '';
  raceFinalStandings.innerHTML = '';

  const podiumOrder = [
    { player: sortedPlayers[1], rank: 2, className: 'second' },
    { player: sortedPlayers[0], rank: 1, className: 'first' },
    { player: sortedPlayers[2], rank: 3, className: 'third' }
  ].filter(item => item.player);

  podiumOrder.forEach(({ player, rank, className }) => {
    const card = document.createElement('div');
    card.className = `race-podium-place ${className}`;

    const medal = document.createElement('span');
    medal.className = 'race-podium-medal';
    medal.textContent = rank === 1 ? '1ST' : rank === 2 ? '2ND' : '3RD';

    const avatar = document.createElement('span');
    avatar.className = 'race-podium-avatar';
    avatar.textContent = (player.name || 'P').trim().charAt(0).toUpperCase();

    const name = document.createElement('strong');
    const isCurrentPlayer = player.uid === auth.currentUser?.uid;
    name.className = `race-podium-name${isCurrentPlayer ? ' is-you' : ''}`;
    name.textContent = `${player.name || 'Player'}${isCurrentPlayer ? ' (You)' : ''}`;

    const score = document.createElement('span');
    score.className = 'race-podium-score';
    score.textContent = `${player.wpm || 0} WPM`;

    const accuracy = document.createElement('span');
    accuracy.className = 'race-podium-accuracy';
    accuracy.textContent = `${player.accuracy ?? 100}% accuracy`;

    const step = document.createElement('div');
    step.className = 'race-podium-step';
    step.textContent = rank;

    card.append(medal, avatar, name, score, accuracy, step);
    racePodium.appendChild(card);
  });

  sortedPlayers.slice(3).forEach((player, index) => {
    const row = document.createElement('div');
    row.className = 'race-result-row';

    const position = document.createElement('strong');
    position.className = 'race-result-rank';
    position.textContent = `#${index + 4}`;

    const name = document.createElement('span');
    name.className = 'race-result-name';
    name.textContent = `${player.name || 'Player'}${player.uid === auth.currentUser?.uid ? ' (You)' : ''}`;

    const result = document.createElement('span');
    result.className = 'race-result-score';
    result.textContent = `${player.wpm || 0} WPM · ${player.accuracy ?? 100}%`;

    row.append(position, name, result);
    raceFinalStandings.appendChild(row);
  });

  raceFinalStandings.parentElement.hidden = sortedPlayers.length <= 3;
  raceFinishPanel.hidden = false;
}

function updateRaceClock() {
  if (!raceStartTime || !raceStarted || raceFinished || raceFinalizing) return;

  const now = Date.now() + serverTimeOffset;
  const endTime = raceStartTime + raceDuration * 1000;
  const remaining = Math.max(0, endTime - now);
  raceTime.textContent = Math.ceil(remaining / 1000);

  // The timer is the only condition that ends a multiplayer match.
  if (remaining <= 0) void beginRaceFinalization();
}

async function beginRaceFinalization() {
  if (raceFinalizing || raceFinished || !currentRoomCode) return;

  raceFinalizing = true;
  raceEndReached = true;
  raceStarted = false;
  clearInterval(raceTimer);
  clearInterval(raceSyncInterval);

  raceTypingInput.disabled = true;
  raceState.textContent = 'FINALIZING';

  try {
    await sendRaceProgress(getRaceStats(), true);

    // Let the other players' final one-off writes reach Firebase before
    // the first client commits the shared results object.
    await new Promise(resolve => window.setTimeout(resolve, 1200));

    const results = await finalizeRoomResults(currentRoomCode);
    showRaceResults(results.players);
  } catch (error) {
    console.error('Could not finalize shared match results:', error);
    raceFinalizing = false;
    raceState.textContent = 'RESULT SYNC RETRYING';
    showToast('Syncing final results. Please wait...');
    window.setTimeout(() => {
      if (!raceFinished && currentRoomCode) void beginRaceFinalization();
    }, 1500);
  }
}

function handleRaceInput() {
  if (!raceStarted || raceFinished || raceFinalizing) return;

  extendRacePassageIfNeeded();
  raceTypingSession.update(raceTypingInput.value, raceTargetText);
  renderRaceText();
  updateRaceDashboard();
}

function decodeSavedTypingState(player) {
  const raw = String(player?.typed || '');
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.keydotTypingState === 1) {
      return {
        typed: String(parsed.value || ''),
        attempts: Math.max(0, Number(parsed.attempts) || 0)
      };
    }
  } catch {
    // Older room data stored the raw typed string rather than a state object.
  }

  return {
    typed: raw,
    attempts: raw.length
  };
}

async function enterMultiplayerGame(startAt, duration, text, savedTyped = '', savedAttempts = 0, savedAccuracy = 100) {
  if (raceStarted || raceFinished || raceFinalizing || raceEndReached) return;

  try {
    await activateRoom(currentRoomCode);
  } catch (error) {
    console.error('Could not activate multiplayer match:', error);
    showToast(error.message || 'Could not start the match.');
    return;
  }

  if (raceStarted || raceFinished || raceFinalizing || raceEndReached) return;

  raceFinalizing = false;
  raceEndReached = false;
  raceStarted = true;
  raceStartTime = Number(startAt);
  raceDuration = Number(duration);
  raceTargetText = String(text || '');
  raceTextGenerator = createSeededTextGenerator(`${currentRoomCode}:${raceStartTime}`);
  raceTextGenerator.next(100); // Advance past the initial chunk stored in the room.
  raceTypingSession.restore(savedTyped, savedAttempts, savedAccuracy, raceTargetText);
  raceTypingInput.value = String(savedTyped || '');
  while (raceTargetText.length - raceTypingInput.value.length < 700) {
    raceTargetText += ' ' + raceTextGenerator.next(100);
  }

  clearInterval(countdownInterval);
  clearTimeout(countdownFinishTimeout);
  clearInterval(raceTimer);
  clearInterval(raceSyncInterval);

  roomLobbyScreen.hidden = true;
  multiplayerGameScreen.hidden = false;
  document.body.classList.add('keydot-match-active');
  document.querySelector('.app-shell').classList.add('practice-active', 'practice-screen-active');
  window.scrollTo({ top: 0, behavior: 'auto' });

  raceFinishPanel.hidden = true;
  raceTypingInput.disabled = false;
  raceTypingArea.scrollTop = 0;

  raceTime.textContent = raceDuration;
  raceState.textContent = 'IN PROGRESS';
  updateRaceDashboard();
  renderRaceText();

  raceTimer = window.setInterval(updateRaceClock, 200);
  raceSyncInterval = window.setInterval(() => {
    if (!raceStarted || raceFinished || raceFinalizing) return;
    void sendRaceProgress(getRaceStats()).catch(() => {});
  }, 1000);

  updateRaceClock();
  raceTypingInput.focus();
  showToast('GO! The match has started.');
}

const raceExitModal = document.querySelector('#race-exit-modal');
const confirmRaceExitButton = document.querySelector('#confirm-race-exit');
const cancelRaceExitButton = document.querySelector('#cancel-race-exit');
const raceExitTitle = document.querySelector('#race-exit-title');
const raceExitMessage = document.querySelector('#race-exit-message');
const raceTerminationModal = document.querySelector('#race-terminated-modal');
const terminatedBackToLobbyButton = document.querySelector('#terminated-back-to-lobby');
const terminatedMainMenuButton = document.querySelector('#terminated-main-menu');
document.body.appendChild(raceExitModal);
document.body.appendChild(raceTerminationModal);

let raceExitIntent = 'leave-race';

function openRaceExitModal(intent) {
  raceExitIntent = intent;
  const leavingToMenu = intent === 'main-menu';
  raceExitTitle.innerHTML = leavingToMenu
    ? 'Leaving the room<span>?</span>'
    : 'Leaving the race<span>?</span>';
  raceExitMessage.textContent = leavingToMenu
    ? 'Are you sure you want to leave this room and return to the main menu? You will no longer be part of this room.'
    : 'Leave this race and return to the room lobby? The race will continue for the other players.';
  confirmRaceExitButton.innerHTML = leavingToMenu
    ? 'Leave room <span>↗</span>'
    : 'Leave race <span>↗</span>';
  cancelRaceExitButton.textContent = leavingToMenu ? 'Stay in room' : 'Continue race';
  raceExitModal.hidden = false;
  cancelRaceExitButton.focus();
}

raceLeaveButton.addEventListener('click', () => openRaceExitModal('leave-race'));
raceMainMenuButton.addEventListener('click', () => openRaceExitModal('main-menu'));

function closeRaceExitModal() {
  raceExitModal.hidden = true;
  (raceExitIntent === 'main-menu' ? raceMainMenuButton : raceLeaveButton).focus();
}

async function leaveRoomAndReturnHome() {
  const roomCode = currentRoomCode;
  if (!roomCode) return;

  await leaveRoom(roomCode);
  localStorage.removeItem('keydot-active-room');
  stopListeningToPresence?.();
  stopListeningToRoom?.();
  stopListeningToPresence = null;
  stopListeningToRoom = null;
  clearInterval(raceTimer);
  clearInterval(raceSyncInterval);
  clearInterval(countdownInterval);
  clearTimeout(countdownFinishTimeout);

  currentRoomCode = null;
  currentPlayerReady = false;
  isStartingRoom = false;
  isUpdatingReady = false;
  raceStarted = false;
  raceFinished = false;
  raceFinalizing = false;
  raceEndReached = false;
  leftActiveRace = false;
  raceTerminationHandled = false;
  raceStartTime = null;
  raceTargetText = '';
  activeCountdownTarget = null;
  raceTypingInput.value = '';
  raceTypingInput.disabled = true;
  raceExitModal.hidden = true;
  raceTerminationModal.hidden = true;
  raceFinishPanel.hidden = true;
  multiplayerGameScreen.hidden = true;
  pendingRoomSettings = null;
  pendingJoinRoom = null;
  returnHome();
}

cancelRaceExitButton.addEventListener('click', closeRaceExitModal);

raceExitModal.addEventListener('click', event => {
  if (event.target === raceExitModal) {
    closeRaceExitModal();
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !raceExitModal.hidden) {
    closeRaceExitModal();
  }
});

confirmRaceExitButton.addEventListener('click', async () => {
  if (!currentRoomCode) return;

  confirmRaceExitButton.disabled = true;
  cancelRaceExitButton.disabled = true;
  confirmRaceExitButton.textContent = raceExitIntent === 'main-menu'
    ? 'Leaving room...'
    : 'Leaving race...';

  try {
    if (raceExitIntent === 'leave-race') {
      await leaveActiveRace(currentRoomCode);
      clearInterval(raceTimer);
      clearInterval(raceSyncInterval);
      raceStarted = false;
      raceFinished = false;
      raceFinalizing = false;
      raceEndReached = true;
      leftActiveRace = true;
      raceTypingInput.disabled = true;
      raceExitModal.hidden = true;
      multiplayerGameScreen.hidden = true;
      roomLobbyScreen.hidden = false;
      document.body.classList.remove('keydot-match-active');
      document.querySelector('.app-shell').classList.remove('practice-screen-active');
      lobbyStatus.textContent = 'You left this race. Results will appear here when the race ends.';
      showToast('You left the race and stayed in the room.');
    } else {
      await leaveRoomAndReturnHome();
      showToast('You have left the room.');
    }
  } catch (error) {
    console.error('Could not leave room:', error);
    showToast(error.message || 'Could not leave room.');
  } finally {
    confirmRaceExitButton.disabled = false;
    cancelRaceExitButton.disabled = false;
    confirmRaceExitButton.innerHTML = raceExitIntent === 'main-menu'
      ? 'Leave room <span>↗</span>'
      : 'Leave race <span>↗</span>';
  }
});

terminatedBackToLobbyButton.addEventListener('click', async () => {
  if (!currentRoomCode || raceTerminationActionPending) return;
  raceTerminationActionPending = true;
  terminatedBackToLobbyButton.disabled = true;
  terminatedMainMenuButton.disabled = true;

  try {
    await returnFromTerminatedRace(currentRoomCode);
    raceTerminationModal.hidden = true;
    raceEndReached = false;
    raceFinished = false;
    raceFinalizing = false;
    leftActiveRace = false;
    multiplayerGameScreen.hidden = true;
    roomLobbyScreen.hidden = false;
    document.body.classList.remove('keydot-match-active');
    document.querySelector('.app-shell').classList.remove('practice-screen-active');
    showToast('Back in the room lobby.');
  } catch (error) {
    raceTerminationActionPending = false;
    console.error('Could not return from the terminated race:', error);
    showToast(error.message || 'Could not return to the lobby.');
  } finally {
    raceTerminationActionPending = false;
    terminatedBackToLobbyButton.disabled = false;
    terminatedMainMenuButton.disabled = false;
  }
});

terminatedMainMenuButton.addEventListener('click', async () => {
  if (!currentRoomCode || raceTerminationActionPending) return;
  raceTerminationActionPending = true;
  terminatedBackToLobbyButton.disabled = true;
  terminatedMainMenuButton.disabled = true;

  try {
    // Clear the shared terminated state before removing this player, so the
    // other room member's lobby returns to its normal waiting state.
    await returnFromTerminatedRace(currentRoomCode);
    await leaveRoomAndReturnHome();
  } catch (error) {
    raceTerminationActionPending = false;
    console.error('Could not leave the terminated room:', error);
    showToast(error.message || 'Could not leave the room.');
  } finally {
    raceTerminationActionPending = false;
    terminatedBackToLobbyButton.disabled = false;
    terminatedMainMenuButton.disabled = false;
  }
});

raceTypingInput.addEventListener('input', handleRaceInput);

raceTypingArea.addEventListener('click', () => {
  if (raceStarted && !raceFinished) {
    raceTypingInput.focus();
  }
});

raceReturnHomeButton.addEventListener('click', async () => {
  if (!currentRoomCode || raceReturnHomeButton.disabled) return;

  raceReturnHomeButton.disabled = true;
  raceReturnHomeButton.textContent = 'Waiting for players...';

  try {
    await acknowledgeResultsAndReturn(currentRoomCode);
    showToast('Waiting for the other players to return to the lobby.');
  } catch (error) {
    console.error('Could not return to the room lobby:', error);
    raceReturnHomeButton.disabled = false;
    raceReturnHomeButton.innerHTML = 'Play Again <span>↗</span>';
    showToast(error.message || 'Could not return to the lobby.');
  }
});

function startLobbyCountdown(startAt, duration, text) {
  if (!startAt || !text || !duration) {
    lobbyStatus.textContent = 'Waiting for countdown information...';
    return;
  }

  const targetTime = Number(startAt);

  if (raceStarted || raceFinished) return;

  if (activeCountdownTarget === targetTime) return;

  clearInterval(countdownInterval);
  clearTimeout(countdownFinishTimeout);

  activeCountdownTarget = targetTime;

  function updateCountdown() {
    const serverNow = Date.now() + serverTimeOffset;
    const remaining = targetTime - serverNow;

    if (remaining <= 0) {
      lobbyStatus.textContent = 'GO!';
      clearInterval(countdownInterval);

      void enterMultiplayerGame(targetTime, duration, text);
      return;
    }

    const seconds = Math.ceil(remaining / 1000);
    lobbyStatus.textContent = `${seconds}...`;
  }

  updateCountdown();
  countdownInterval = window.setInterval(updateCountdown, 100);
}

function renderLobbyPlayers(players, roundNumber = 1) {
  lobbyPlayerCount.textContent = `${players.length} ${players.length === 1 ? 'player' : 'players'}`;
  lobbyPlayerList.innerHTML = '';

  if (!players.length) {
    const empty = document.createElement('p');
    empty.className = 'room-field-hint';
    empty.textContent = 'Waiting for players...';
    lobbyPlayerList.appendChild(empty);
    return;
  }

  players.forEach(player => {
    const row = document.createElement('div');
    row.className = 'lobby-player';

    const name = document.createElement('span');
    name.textContent = `${player.name || 'Player'}${player.uid === auth.currentUser?.uid ? ' (You)' : ''}${player.isHost ? ' · Host' : ''}`;

    const status = document.createElement('span');
    const readyForCurrentRound = player.ready === true &&
      Number(player.lastResetRound || 0) >= Number(roundNumber || 1);
    if (player.presence?.online === false) {
      status.className = 'is-reconnecting';
      status.textContent = 'RECONNECTING';
    } else {
      status.className = readyForCurrentRound ? 'is-ready' : '';
      status.textContent = readyForCurrentRound ? 'READY' : 'NOT READY';
    }

    row.append(name, status);
    lobbyPlayerList.appendChild(row);
  });
}

function openRoomLobby(roomCode) {
  currentRoomCode = roomCode;
  localStorage.setItem('keydot-active-room', roomCode);

  if (stopListeningToPresence) {
    stopListeningToPresence();
    stopListeningToPresence = null;
  }
  try {
    stopListeningToPresence = watchRoomPresence(roomCode);
  } catch (error) {
    console.error('Could not start room presence:', error);
  }
  currentPlayerReady = false;
  isStartingRoom = false;
  lastObservedRoomStatus = null;
  lobbyAllPlayersReady = false;
  isUpdatingRoomDuration = false;
  raceStarted = false;
  raceFinished = false;
  raceFinalizing = false;
  raceEndReached = false;
  leftActiveRace = false;
  leftActiveRace = false;
  raceTerminationHandled = false;
  activeCountdownTarget = null;
  raceTerminationModal.hidden = true;

  clearInterval(countdownInterval);
  clearTimeout(countdownFinishTimeout);
  clearInterval(raceTimer);
  clearInterval(raceSyncInterval);

  if (stopListeningToRoom) {
    stopListeningToRoom();
    stopListeningToRoom = null;
  }

  document.body.classList.remove('keydot-match-active');
  homeScreen.hidden = true;
  practiceScreen.hidden = true;
  roomSetupScreen.hidden = true;
  multiplayerScreen.hidden = true;
  joinRoomScreen.hidden = true;
  multiplayerGameScreen.hidden = true;
  roomLobbyScreen.hidden = false;

  document.querySelector('.app-shell').classList.add('practice-active');
  document.querySelector('.app-shell').classList.remove('practice-screen-active');
  document.querySelector('#brand-home').classList.add('is-compact');
  lobbyRoomCode.textContent = roomCode;
  lobbyPlayerList.innerHTML = '<p class="room-field-hint">Connecting to room...</p>';
  lobbyStatus.textContent = '';
  lobbyReadyButton.hidden = false;
  lobbyReadyButton.disabled = false;
  lobbyReadyButton.innerHTML = 'I\'m Ready <span>↗</span>';
  lobbyStartButton.hidden = true;
  lobbyStartButton.disabled = true;
  lobbyStartButton.innerHTML = 'Start Game <span>↗</span>';

  const roomRef = ref(database, `rooms/${roomCode}`);
  stopListeningToRoom = onValue(roomRef, snapshot => {
    if (!snapshot.exists()) {
      if (stopListeningToRoom) {
        stopListeningToRoom();
        stopListeningToRoom = null;
      }
      currentRoomCode = null;
      localStorage.removeItem('keydot-active-room');
      if (stopListeningToPresence) {
        stopListeningToPresence();
        stopListeningToPresence = null;
      }
      currentPlayerReady = false;
      roomLobbyScreen.hidden = true;
      clearInterval(countdownInterval);
      showToast('This room is no longer available.');
      returnHome();
      return;
    }

    const room = snapshot.val();
    const previousRoomStatus = lastObservedRoomStatus;
    lastObservedRoomStatus = room.status;
    if (room.status === 'waiting' && previousRoomStatus && previousRoomStatus !== 'waiting') {
      isStartingRoom = false;
    }
    void maintainRoomLifecycle(roomCode);
    const uid = auth.currentUser?.uid;
    if (room.status === 'running') {
      const activePlayerIds = getActiveRacePlayerIds(room);
      if (activePlayerIds.length === 1 && activePlayerIds[0] === uid) {
        void terminateRaceForLastPlayer(roomCode).catch(error => {
          console.error('Could not terminate the race for the last player:', error);
        });
      }
    }
    const players = Object.entries(room.players || {}).map(([playerUid, player]) => ({
      uid: playerUid,
      ...player,
      isHost: playerUid === room.host
    }));

    renderLobbyPlayers(players, room.roundNumber);

    const currentPlayer = room.players?.[uid];
    const currentRound = Number(room.roundNumber) || 1;
    currentPlayerReady = currentPlayer?.ready === true &&
      Number(currentPlayer?.lastResetRound || 0) >= currentRound;
    const isHost = room.host === uid;
    const allReady = players.length >= 2 && players.every(player =>
      player.ready === true && Number(player.lastResetRound || 0) >= currentRound
    );
    lobbyAllPlayersReady = allReady;
    currentLobbyDuration = Number(room.settings?.duration) || 30;
    canEditLobbyDuration = isHost && room.status === 'waiting';
    lobbyDurationField.hidden = room.status !== 'waiting';
    lobbyDurationField.classList.toggle('is-readonly', !isHost);
    lobbyDurationOptions.querySelectorAll('[data-lobby-duration]').forEach(option => {
      option.classList.toggle('active', Number(option.dataset.lobbyDuration) === currentLobbyDuration);
      option.disabled = isUpdatingRoomDuration || !canEditLobbyDuration;
    });

    lobbyReadyButton.hidden = room.status !== 'waiting';
    lobbyReadyButton.disabled = !currentPlayer || isUpdatingReady;
    lobbyReadyButton.innerHTML = currentPlayerReady
      ? 'Ready ✓ <span>↗</span>'
      : 'I\'m Ready <span>↗</span>';

    lobbyStartButton.hidden = !isHost || room.status !== 'waiting';
    lobbyStartButton.disabled = isStartingRoom;
    lobbyStartButton.innerHTML = currentRound > 1
      ? 'Start Next Race <span>↗</span>'
      : 'Start Game <span>↗</span>';

    if (room.status === 'waiting') {

      isStartingRoom = false;
      
      // Connected players coordinate reopening after every player returns or their grace period expires.
      if (raceFinished || !multiplayerGameScreen.hidden || !raceFinishPanel.hidden) {
        raceFinished = false;
        raceFinalizing = false;
        raceEndReached = false;
        leftActiveRace = false;
        raceTerminationHandled = false;
        raceTerminationModal.hidden = true;
        raceStarted = false;
        raceStartTime = null;
        raceTargetText = '';
        raceTextGenerator = null;
        raceTypingSession.reset();
        raceTypingInput.value = '';
        raceTypingInput.disabled = true;
        raceFinishPanel.hidden = true;
        multiplayerGameScreen.hidden = true;
        document.body.classList.remove('keydot-match-active');
        document.querySelector('.app-shell').classList.remove('practice-screen-active');
        roomLobbyScreen.hidden = false;
        raceReturnHomeButton.disabled = false;
        raceReturnHomeButton.innerHTML = 'Play Again <span>↗</span>';
            }

      lobbyStatus.textContent = players.length < 2
        ? ''
        : allReady
          ? 'Everyone is ready. The host can start the race.'
          : 'Waiting for everyone to get ready...';
    } else if (
      room.status === 'countdown' ||
      room.status === 'running' ||
      room.status === 'finished'
    ) {
      lobbyReadyButton.hidden = true;
      lobbyStartButton.hidden = true;

      if (room.results?.players) {
        showRaceResults(room.results.players);
        const hasReturned = room.players?.[uid]?.returnedToLobby === true;
        raceReturnHomeButton.disabled = hasReturned;
        raceReturnHomeButton.textContent = hasReturned ? 'Waiting for players...' : 'Play Again ↗';
      } else if (room.status === 'countdown') {
        lobbyStatus.textContent = 'Get ready...';
        startLobbyCountdown(room.startAt, room.settings?.duration, room.text);
      } else if (room.status === 'running') {
        lobbyStatus.textContent = leftActiveRace
          ? 'You left this race. Results will appear here when the race ends.'
          : 'Race in progress...';
        if (!raceStarted && !raceFinished && !raceFinalizing && !raceEndReached) {
          const savedTypingState = decodeSavedTypingState(room.players?.[uid]);
          void enterMultiplayerGame(
            room.startAt,
            room.settings?.duration,
            room.text,
            savedTypingState.typed,
            savedTypingState.attempts,
            Number(room.players?.[uid]?.accuracy ?? 100)
          );
        }

      }
    } else if (room.status === 'terminated') {
      lobbyReadyButton.hidden = true;
      lobbyStartButton.hidden = true;
      lobbyDurationField.hidden = true;
      const activePlayerIds = getActiveRacePlayerIds(room);
      if (
        activePlayerIds.length === 1 &&
        activePlayerIds[0] === uid &&
        room.terminationOwner?.[uid] !== true
      ) {
        void claimTerminatedRace(roomCode).catch(error => {
          console.error('Could not identify the remaining player:', error);
        });
      }
      const terminationOwnerUid = Object.entries(room.terminationOwner || {})
        .find(([playerUid, isOwner]) => isOwner === true && room.activePlayers?.[playerUid] === true)?.[0];
      const isRemainingPlayer = terminationOwnerUid === uid;

      raceStarted = false;
      raceFinished = true;
      raceFinalizing = false;
      raceEndReached = true;
      clearInterval(raceTimer);
      clearInterval(raceSyncInterval);
      clearInterval(countdownInterval);
      raceTypingInput.disabled = true;
      raceFinishPanel.hidden = true;
      raceExitModal.hidden = true;
      lobbyStatus.textContent = 'This race ended because only one player remained connected.';

      if (isRemainingPlayer) {
        roomLobbyScreen.hidden = true;
        multiplayerGameScreen.hidden = false;
        document.body.classList.add('keydot-match-active');
        if (!raceTerminationHandled) {
          raceTerminationHandled = true;
          raceTerminationModal.hidden = false;
          terminatedBackToLobbyButton.focus();
        }
      } else {
        raceTerminationModal.hidden = true;
        multiplayerGameScreen.hidden = true;
        roomLobbyScreen.hidden = false;
      }
    }
  }, error => {
    console.error('Room listener failed:', error);
    showToast('Could not load room updates.');
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}


lobbyReadyButton.addEventListener('click', async () => {
  if (!currentRoomCode || isUpdatingReady) return;

  const nextReadyState = !currentPlayerReady;

  isUpdatingReady = true;
  lobbyReadyButton.disabled = true;

  try {
    await setPlayerReady(currentRoomCode, nextReadyState);
  } catch (error) {
    console.error('Could not update ready status:', error);
    showToast(error.message || 'Could not update ready status.');
  } finally {
    isUpdatingReady = false;
    lobbyReadyButton.disabled = false;
  }
});



lobbyDurationOptions.querySelectorAll('[data-lobby-duration]').forEach(button => {
  button.addEventListener('click', async () => {
    if (!currentRoomCode || isUpdatingRoomDuration || !canEditLobbyDuration) return;
    const nextDuration = Number(button.dataset.lobbyDuration);
    if (![15, 30, 60, 120].includes(nextDuration)) return;

    isUpdatingRoomDuration = true;
    lobbyDurationOptions.querySelectorAll('button').forEach(option => {
      option.disabled = true;
    });

    try {
      await updateRoomDuration(currentRoomCode, nextDuration);
      currentLobbyDuration = nextDuration;
      selectedRoomDuration = nextDuration;
      lobbyDurationOptions.querySelectorAll('[data-lobby-duration]').forEach(option => {
        option.classList.toggle('active', Number(option.dataset.lobbyDuration) === nextDuration);
      });
      showToast(`Match duration set to ${nextDuration}s.`);
    } catch (error) {
      console.error('Could not update room duration:', error);
      showToast(error.message || 'Could not change the match duration.');
    } finally {
      isUpdatingRoomDuration = false;
      lobbyDurationOptions.querySelectorAll('button').forEach(option => {
        option.disabled = !canEditLobbyDuration;
      });
    }
  });
});

lobbyStartButton.addEventListener('click', async () => {
  if (!currentRoomCode || isStartingRoom) return;

  const currentLobbyPlayers = lobbyPlayerList.querySelectorAll('.lobby-player').length;
  if (currentLobbyPlayers < 2) {
    showToast('At least two players are needed to start.');
    return;
  }

  if (!lobbyAllPlayersReady) {
    showToast('Everyone must be ready before starting.');
    return;
  }

  isStartingRoom = true;
  lobbyStartButton.disabled = true;
  lobbyStartButton.textContent = 'Starting...';

  try {
    await startRoom(currentRoomCode, Date.now() + serverTimeOffset);
    showToast('Game starting!');
  } catch (error) {
    console.error('Could not start room:', error);
    showToast(error.message || 'Could not start the game.');
    isStartingRoom = false;
    lobbyStartButton.disabled = false;
    lobbyStartButton.innerHTML = 'Start Game <span>↗</span>';
  }
});


// Save the setup details for the Firebase creation step.
const continueRoomButton = document.querySelector('#continue-room');

continueRoomButton.addEventListener('click', async () => {
  const playerName = playerNameInput.value.trim();

  if (!playerName) {
    showToast('Please enter a display name.');
    playerNameInput.focus();
    return;
  }

  if (!auth.currentUser) {
    showToast('Connecting to Firebase. Please try again shortly.');
    return;
  }

  continueRoomButton.disabled = true;
  continueRoomButton.textContent = 'Creating room...';

  try {
    const roomCode = await createRoom(
      playerName,
      selectedRoomDuration
    );

    pendingRoomSettings = {
      playerName,
      duration: selectedRoomDuration,
      roomCode
    };

    openRoomLobby(roomCode);

    console.log('Room created successfully!');
    console.log('Room code:', roomCode);

    showToast(`Room created! Code: ${roomCode}`);
  } catch (error) {
    console.error('Room creation failed:', error);
    showToast(error.message || 'Could not create room.');
  } finally {
    continueRoomButton.disabled = false;
    continueRoomButton.innerHTML = 'Continue <span>↗</span>';
  }
});

copyRoomCodeButton.addEventListener('click', async () => {
  const roomCode = lobbyRoomCode.textContent;

  try {
    await navigator.clipboard.writeText(roomCode);
    showToast('Room code copied!');
  } catch (error) {
    console.error('Could not copy room code:', error);
    showToast('Could not copy room code.');
  }
});

function openLobbyExitModal() {
  lobbyExitModal.hidden = false;
  cancelLobbyExitButton.focus();
}

function closeLobbyExitModal() {
  lobbyExitModal.hidden = true;
  lobbyBackButton.focus();
}

lobbyBackButton.addEventListener('click', () => {
  if (!currentRoomCode) {
    showToast('Could not find room information.');
    return;
  }
  openLobbyExitModal();
});

cancelLobbyExitButton.addEventListener('click', closeLobbyExitModal);
lobbyExitModal.addEventListener('click', event => {
  if (event.target === lobbyExitModal) closeLobbyExitModal();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !lobbyExitModal.hidden) {
    closeLobbyExitModal();
  }
});

confirmLobbyExitButton.addEventListener('click', async () => {
  const roomCode = currentRoomCode;
  if (!roomCode) return;

  confirmLobbyExitButton.disabled = true;
  cancelLobbyExitButton.disabled = true;
  confirmLobbyExitButton.textContent = 'Leaving room...';

  try {
    await leaveRoom(roomCode);
    localStorage.removeItem('keydot-active-room');
    if (stopListeningToPresence) {
      stopListeningToPresence();
      stopListeningToPresence = null;
    }
    if (stopListeningToRoom) {
      stopListeningToRoom();
      stopListeningToRoom = null;
    }

    currentRoomCode = null;
    currentPlayerReady = false;
    canEditLobbyDuration = false;
    roomLobbyScreen.hidden = true;
    lobbyExitModal.hidden = true;
    pendingRoomSettings = null;
    pendingJoinRoom = null;
    returnHome();
    showToast('You have left the room.');
  } catch (error) {
    console.error('Could not leave room:', error);
    showToast(error.message || 'Could not leave room.');
  } finally {
    confirmLobbyExitButton.disabled = false;
    cancelLobbyExitButton.disabled = false;
    confirmLobbyExitButton.innerHTML = 'Yes, leave room <span>↗</span>';
  }
});

// Join an existing Firebase room.
const joinRoomButton = document.querySelector('#join-room-button')

joinRoomButton.addEventListener('click', async () => {
  const playerName = joinPlayerNameInput.value.trim()
  const roomCode = roomCodeInput.value.trim().toUpperCase()

  if (!playerName) {
    showToast('Please enter a display name.')
    joinPlayerNameInput.focus()
    return
  }

  if (!roomCode) {
    showToast('Please enter a room code.')
    roomCodeInput.focus()
    return
  }

  if (!auth.currentUser) {
    showToast('Connecting to Firebase. Please try again shortly.')
    return
  }

  joinRoomButton.disabled = true
  joinRoomButton.textContent = 'Joining...'

  try {
    const joinedRoomCode = await joinRoom(roomCode, playerName)

    pendingJoinRoom = {
      playerName,
      roomCode: joinedRoomCode
    }

    openRoomLobby(joinedRoomCode);

    console.log('Joined room successfully!')
    console.log('Room code:', joinedRoomCode)

    showToast(`Joined room ${joinedRoomCode}!`)
  } catch (error) {
    console.error('Room joining failed:', error)
    showToast(error.message || 'Could not join room.')
  } finally {
    joinRoomButton.disabled = false
    joinRoomButton.innerHTML = 'Join Room <span>↗</span>'
  }
})

let toastTimeout

function openPractice() {
  document.querySelector('.app-shell').classList.add('practice-active', 'practice-screen-active')
  document.querySelector('#brand-home').classList.add('is-compact')
  homeScreen.hidden = true
  practiceScreen.hidden = false
  window.scrollTo({ top: 0, behavior: 'smooth' })
  newTest()
}

function returnHome() {
  raceFinishPanel.hidden = true
  clearInterval(timer)
  clearInterval(raceTimer)
  clearInterval(raceSyncInterval)
  document.body.classList.remove('keydot-match-active')
  resultsOverlay.hidden = true
  roomSetupScreen.hidden = true
  multiplayerScreen.hidden = true
  joinRoomScreen.hidden = true
  roomLobbyScreen.hidden = true
  document.querySelector('#brand-home').classList.remove('is-compact')
  document.querySelector('.app-shell').classList.remove('practice-active', 'practice-screen-active')
  practiceScreen.hidden = true
  homeScreen.hidden = false
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

document.querySelector('#back-home').addEventListener('click', returnHome)

// Practice mode uses the same historical typing engine as multiplayer.
const typingInput = document.querySelector('#typing-input');
const typingText = document.querySelector('#typing-text');
const typingArea = document.querySelector('#typing-area');
const typingStartOverlay = document.querySelector('#typing-start-overlay');
const timeValue = document.querySelector('#time-value');
const wpmValue = document.querySelector('#wpm-value');
const accuracyValue = document.querySelector('#accuracy-value');
const charactersValue = document.querySelector('#characters-value');
const testState = document.querySelector('#test-state');
const resultsTitle = document.querySelector('#results-title');
const resultsSubtitle = document.querySelector('#results-subtitle');

let duration = 30;
let targetText = '';
let timer = null;
let timeLeft = duration;
let practiceStartTime = null;
let started = false;
let finished = false;
let invalidSession = false;
const practiceTypingSession = new TypingSession();
const practiceTextGenerator = createTextGenerator();

function generateText() {
  return practiceTextGenerator.next(100);
}

function getStats() {
  const elapsed = practiceStartTime ? (Date.now() - practiceStartTime) / 1000 : 0;
  return practiceTypingSession.getStats(elapsed);
}

function updateDashboard() {
  const stats = getStats();
  wpmValue.textContent = stats.netWpm;
  accuracyValue.innerHTML = `${Math.round(stats.accuracy)}<span>%</span>`;
  charactersValue.textContent = stats.characters;
}

function renderTypingText() {
  const typed = typingInput.value;
  updateTypingCharacters(typingText, targetText, typed)

  advanceTypingViewport(typingArea, typingText)
}

function extendPracticePassageIfNeeded() {
  while (targetText.length - typingInput.value.length < 700) {
    targetText += ' ' + generateText();
  }
}

function startTimer() {
  if (started || finished) return;
  started = true;
  practiceStartTime = Date.now();
  testState.textContent = 'IN PROGRESS';
  typingArea.classList.remove('is-awaiting-start');
  typingStartOverlay.classList.add('overlay-hidden');

  timer = window.setInterval(() => {
    timeLeft--;
    timeValue.textContent = timeLeft;
    updateDashboard();
    if (timeLeft <= 0) finishTest(false);
  }, 1000);
}

function finishTest(isInvalid = false) {
  if (finished) return;
  clearInterval(timer);
  finished = true;
  invalidSession = isInvalid;
  typingInput.disabled = true;
  typingStartOverlay.classList.add('overlay-hidden');
  testState.textContent = isInvalid ? 'INVALID SESSION' : 'COMPLETED';

  const stats = getStats();
  if (!isInvalid) {
    document.querySelector('#result-wpm').textContent = stats.netWpm;
    document.querySelector('#result-duration').textContent = `${duration}s`;
    document.querySelector('#result-accuracy').textContent = `${Math.round(stats.accuracy)}%`;
    document.querySelector('#result-characters').textContent = stats.characters;
    document.querySelector('#result-correct').textContent = stats.correct;
  }

  document.querySelector('#results-eyebrow').textContent = isInvalid ? 'SESSION INVALID' : 'SESSION COMPLETE';
  resultsTitle.innerHTML = isInvalid
    ? 'Invalid session<span>.</span>'
    : 'Your results<span>.</span>';
  resultsSubtitle.textContent = isInvalid
    ? 'Accuracy reached 40% or below after at least 20 typed characters. This session will not count as a valid result.'
    : "Here's how you did this round.";

  resultsOverlay.classList.toggle('is-invalid', isInvalid);
  practiceScreen.classList.toggle('practice-session-invalid', isInvalid);
  resultsOverlay.hidden = false;
  document.querySelector('#results-close').focus();
}

function handleInput() {
  if (finished) return;

  if (typingInput.value.length > 0) startTimer();

  extendPracticePassageIfNeeded();
  const stats = practiceTypingSession.update(typingInput.value, targetText);
  renderTypingText();
  updateDashboard();

  // Ignore the tiny sample at the beginning. Once 20 characters have been
  // attempted, 40% accuracy or below invalidates the Practice session.
  if (stats.typed >= 20 && stats.accuracy <= 40) {
    finishTest(true);
  }
}

typingInput.addEventListener('input', handleInput);
typingInput.addEventListener('focus', () => {
  typingArea.classList.remove('is-awaiting-start');
  typingStartOverlay.classList.add('overlay-hidden');
});
typingInput.addEventListener('blur', () => {
  if (!started && !finished) {
    typingArea.classList.add('is-awaiting-start');
    typingStartOverlay.classList.remove('overlay-hidden');
  }
});
typingStartOverlay.addEventListener('click', () => typingInput.focus());
typingArea.addEventListener('click', () => {
  if (!finished) typingInput.focus();
});

function restartTest() {
  clearInterval(timer);
  timeLeft = duration;
  started = false;
  practiceStartTime = null;
  finished = false;
  invalidSession = false;
  practiceTypingSession.reset();
  typingInput.disabled = false;
  typingInput.value = '';
  typingArea.scrollTop = 0;
  typingText.style.paddingTop = '';
  typingText.style.paddingBottom = '';
  typingText.style.transform = 'none';
  typingArea.classList.add('is-awaiting-start');
  resultsOverlay.hidden = true;
  resultsOverlay.classList.remove('is-invalid');
  practiceScreen.classList.remove('practice-session-invalid');
  typingStartOverlay.classList.remove('overlay-hidden');
  testState.textContent = 'READY';
  timeValue.textContent = timeLeft;
  wpmValue.textContent = '0';
  accuracyValue.innerHTML = '100<span>%</span>';
  charactersValue.textContent = '0';
  if (!targetText) targetText = generateText();
  renderTypingText();
}

function newTest() {
  targetText = generateText();
  restartTest();
}

document.querySelector('#restart-button').addEventListener('click', restartTest);
document.querySelector('#new-test-button').addEventListener('click', newTest);
document.querySelector('#result-restart').addEventListener('click', newTest);
document.querySelector('#footer-new-test').addEventListener('click', newTest);
document.querySelector('#footer-restart-test').addEventListener('click', restartTest);

// Practice-only shortcuts: Alt+N creates a fresh passage; Alt+R restarts
// the current passage. They are deliberately inactive in multiplayer/results.
document.addEventListener('keydown', event => {
  const practiceScreenElement = document.querySelector('#practice-screen');
  if (practiceScreenElement.hidden || !resultsOverlay.hidden || event.repeat ||
      !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

  const key = event.key.toLowerCase();
  if (key === 'n') {
    event.preventDefault();
    newTest();
  } else if (key === 'r') {
    event.preventDefault();
    restartTest();
  }
});

async function createResultsImage() {
  const stats = getStats()
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 675
  const ctx = canvas.getContext('2d')
  const root = document.documentElement
  const theme = root.dataset.theme || 'retro-arcade'
  const css = getComputedStyle(root)
  const background = css.getPropertyValue('--background').trim() || '#09090B'
  const surface = css.getPropertyValue('--surface').trim() || '#18181B'
  const textColor = css.getPropertyValue('--text').trim() || '#FFFFFF'
  const muted = css.getPropertyValue('--muted').trim() || '#A1A1AA'
  const accent = css.getPropertyValue('--accent').trim() || '#FFFFFF'
  const secondary = css.getPropertyValue('--accent-secondary').trim() || accent
  const border = css.getPropertyValue('--border').trim() || 'rgba(255,255,255,.14)'

  const displayedWpm = document.querySelector('#result-wpm')?.textContent?.trim() || String(stats.netWpm)
  const displayedAccuracy = document.querySelector('#result-accuracy')?.textContent?.trim() || `${Math.round(stats.accuracy)}%`
  const displayedDuration = document.querySelector('#result-duration')?.textContent?.trim() || `${duration}s`
  const displayedCharacters = document.querySelector('#result-characters')?.textContent?.trim() || String(stats.characters)
  const displayedCorrect = document.querySelector('#result-correct')?.textContent?.trim() || String(stats.correct)

  // Theme-specific atmospheric backgrounds keep the shared card integrated
  // with the selected in-game theme rather than applying one generic skin.
  ctx.fillStyle = background
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Keep shared results artwork matte too: no theme gradients or glow layers.
  // Theme identity comes from the solid background, surface, accent and border colours.

  // Main panel with a subtle theme-coloured edge and top accent.
  ctx.fillStyle = surface
  ctx.beginPath()
  ctx.roundRect(32, 24, 1136, 627, 34)
  ctx.fill()
  ctx.strokeStyle = border
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(32, 24, 1136, 627, 34)
  ctx.stroke()
  ctx.fillStyle = accent
  ctx.fillRect(88, 24, 250, 4)

  // Branding: compact K. mark in the upper-right corner.
  ctx.textAlign = 'right'
  ctx.fillStyle = accent
  ctx.font = '800 38px Arial'
  ctx.fillText('K.', 1108, 91)
  ctx.textAlign = 'left'

  ctx.fillStyle = muted
  ctx.font = '600 18px Arial'
  ctx.fillText('SESSION COMPLETE', 88, 91)
  ctx.fillStyle = textColor
  ctx.font = '700 54px Arial'
  ctx.fillText('Your results.', 88, 153)
  ctx.fillStyle = muted
  ctx.font = '400 22px Arial'
  ctx.fillText("Here's how you did this round.", 88, 190)

  // Large score with the smaller WPM unit beside it, matching the modal.
  ctx.fillStyle = textColor
  ctx.font = '700 142px Arial'
  ctx.fillText(displayedWpm, 88, 365)
  const scoreWidth = ctx.measureText(displayedWpm).width
  ctx.fillStyle = muted
  ctx.font = '600 22px Arial'
  ctx.fillText('WPM', 88 + scoreWidth + 18, 355)

  ctx.strokeStyle = theme === 'chrome-static' ? 'rgba(255,255,255,0.18)' : accent + '55'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(88, 438)
  ctx.lineTo(1112, 438)
  ctx.stroke()

  const metrics = [
    ['DURATION', displayedDuration],
    ['ACCURACY', displayedAccuracy],
    ['CHARACTERS', displayedCharacters],
    ['CORRECT', displayedCorrect]
  ]
  const left = 88
  const gap = 16
  const cardWidth = (1024 - gap * 3) / 4
  const cardY = 466
  const cardHeight = 112
  metrics.forEach(([label, value], index) => {
    const x = left + index * (cardWidth + gap)
    ctx.fillStyle = theme === 'chrome-static' ? 'rgba(0,0,0,0.24)' : 'rgba(0,0,0,0.18)'
    ctx.beginPath()
    ctx.roundRect(x, cardY, cardWidth, cardHeight, 18)
    ctx.fill()
    ctx.strokeStyle = theme === 'chrome-static' ? 'rgba(255,255,255,0.15)' : accent + '44'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = muted
    ctx.font = '600 14px Arial'
    ctx.fillText(label, x + 20, cardY + 31)
    ctx.fillStyle = textColor
    let valueFontSize = 34
    ctx.font = `700 ${valueFontSize}px Arial`
    while (ctx.measureText(value).width > cardWidth - 40 && valueFontSize > 20) {
      valueFontSize -= 2
      ctx.font = `700 ${valueFontSize}px Arial`
    }
    ctx.fillText(value, x + 20, cardY + 79)
  })

  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
}
async function shareResults() {
  try {
    const blob = await createResultsImage()
    if (!blob) throw new Error('Could not create the results image.')

    if (navigator.clipboard?.write && window.ClipboardItem && window.isSecureContext) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      showToast('Copied to clipboard!')
      return
    }

    showToast('Image clipboard is not supported in this browser.')
  } catch (error) {
    console.error('Could not copy results image:', error)
    showToast('Could not copy the results image.')
  }
}

document.querySelector('#results-share').addEventListener('click', shareResults)

function showToast(message) {
  toast.textContent = message
  toast.classList.add('toast-visible')
  window.clearTimeout(toastTimeout)
  toastTimeout = window.setTimeout(() => toast.classList.remove('toast-visible'), 2200)
}

function closeResults() {
  if (resultsOverlay.hidden) return;
  resultsOverlay.hidden = true;
  resultsOverlay.classList.remove('is-invalid');
}

document.querySelector('#results-close').addEventListener('click', closeResults);
document.querySelector('#results-close-text').addEventListener('click', closeResults);

// The results card closes only through Escape, its close controls, or the backdrop.
// Space is suppressed so a focused button cannot be activated from the keyboard.
resultsOverlay.addEventListener('click', event => {
  if (event.target === resultsOverlay) closeResults();
});

document.addEventListener('keydown', event => {
  if (resultsOverlay.hidden) return;

  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    closeResults();
    return;
  }

  if (event.code === 'Space' || event.key === ' ' || event.key === 'Spacebar') {
    event.preventDefault();
    event.stopPropagation();
  }
}, true);

const paragraphFontInput = document.querySelector('#paragraph-font-size')
const paragraphFontValue = document.querySelector('#paragraph-font-value')
const settingsTrigger = document.querySelector('#practice-settings-trigger')
const settingsPopover = document.querySelector('#practice-settings-popover')
let paragraphFontSize = window.matchMedia('(max-width: 700px)').matches ? 22 : 28
paragraphFontInput.value = String(paragraphFontSize)

const raceFontInput = document.querySelector('#race-font-size')
const raceFontValue = document.querySelector('#race-font-value')
const raceSettingsTrigger = document.querySelector('#race-settings-trigger')
const raceSettingsPopover = document.querySelector('#race-settings-popover')
raceFontInput.value = String(paragraphFontSize)

function updateParagraphFontSize() {
  document.documentElement.style.setProperty('--practice-font-size', `${paragraphFontSize}px`)
  paragraphFontValue.textContent = `${paragraphFontSize}px`
  raceFontValue.textContent = `${paragraphFontSize}px`
  renderTypingText()
  renderRaceText()
}

paragraphFontInput.addEventListener('input', () => {
  paragraphFontSize = Number(paragraphFontInput.value)
  raceFontInput.value = String(paragraphFontSize)
  updateParagraphFontSize()
})
raceFontInput.addEventListener('input', () => {
  paragraphFontSize = Number(raceFontInput.value)
  paragraphFontInput.value = String(paragraphFontSize)
  updateParagraphFontSize()
})
settingsTrigger.addEventListener('click', event => {
  event.stopPropagation()
  settingsPopover.hidden = !settingsPopover.hidden
  settingsTrigger.setAttribute('aria-expanded', String(!settingsPopover.hidden))
})
raceSettingsTrigger.addEventListener('click', event => {
  event.stopPropagation()
  raceSettingsPopover.hidden = !raceSettingsPopover.hidden
  raceSettingsTrigger.setAttribute('aria-expanded', String(!raceSettingsPopover.hidden))
})
document.addEventListener('click', event => {
  if (!settingsPopover.hidden && !event.target.closest('#practice-settings-trigger') &&
      !event.target.closest('#practice-settings-popover')) {
    settingsPopover.hidden = true
    settingsTrigger.setAttribute('aria-expanded', 'false')
  }
  if (!raceSettingsPopover.hidden && !event.target.closest('#race-settings-trigger') &&
      !event.target.closest('#race-settings-popover')) {
    raceSettingsPopover.hidden = true
    raceSettingsTrigger.setAttribute('aria-expanded', 'false')
  }
})
updateParagraphFontSize()


document.querySelectorAll('.duration-option').forEach(button => {
  button.addEventListener('click', () => {
    duration = Number(button.dataset.duration)
    document.querySelectorAll('.duration-option').forEach(option => {
      option.classList.toggle('active', option === button)
    })
    restartTest()
  })
})



restartTest()
