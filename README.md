# Keydot

Keydot is a browser typing game with solo practice and private multiplayer races. It uses Vite for the app and Firebase Authentication plus Realtime Database for rooms and live race state.

## Run it locally

Requirements: Node.js and npm.

```sh
npm install
npm run dev
```

Create a production bundle with `npm run build`, or serve that bundle locally with `npm run preview`.

## Firebase setup

The app is configured for the Firebase project in `src/firebase.js`. Anonymous Authentication and Realtime Database need to be enabled in that project. The database rules live in `database.rules.json` and are connected from `firebase.json`.

Deploy the rules with:

```sh
firebase deploy --only database
```

Deploy the hosting build with:

```sh
npm run build
firebase deploy --only hosting
```

This project is intended to stay on Firebase's Spark plan. It does not use Cloud Functions or another paid server. Keep the Firebase project on Spark to prevent usage from turning into a bill; free-plan usage can stop working when its limits are reached.

## Modes and features

- Practice tests at 15, 30, 60, or 120 seconds.
- WPM, accuracy, character counts, and a shareable results image.
- Eight themes, adjustable text size, restart controls, and keyboard shortcuts.
- Multiplayer rooms with six-character invite codes, display names, ready checks, a shared countdown, live race updates, results, and rematches.
- Reconnection and room-presence tracking through Firebase.

## Project layout

- `src/main.js` wires together screens, typing sessions, and room flows.
- `src/ui/appTemplate.js` contains the static app markup.
- `src/styles/` contains the stylesheet sections. `src/style.css` imports them in their original cascade order.
- `src/typing/` contains typing statistics and passage generation.
- `src/multiplayer/` contains room operations and display-name generation.
- `database.rules.json` contains the Realtime Database access rules.

## Multiplayer score limits on Spark

The rules limit score writes to the player's own room record, require typing progress to move forward, cap reported WPM, and restrict result submission to the room host. These checks reduce accidental or extreme values, but they do **not** prove that a reported score is genuine. The browser still calculates and submits scores, and a player can modify their own browser or send crafted database requests within the rules. Realtime Database rules cannot independently replay typing and calculate an authoritative score. A true server-verified race would require server code; this project deliberately avoids that so it can remain on Spark without billable services.

## Current limitations

- No player accounts, saved personal records, or global leaderboard.
- Passages use a small built-in word list and do not include punctuation or number modes.
- Multiplayer scores are suitable for friendly races, not trusted competition.
- There is no automated test suite yet.
