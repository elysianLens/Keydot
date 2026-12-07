# Keydot

**Practice solo. Race your friends.**

🌐 **Live Website:** [https://keydot.web.app](https://keydot.web.app)

Keydot is a browser-based typing game with timed solo practice and private multiplayer races. It tracks typing speed and accuracy, supports multiple themes, and uses Firebase for real-time room synchronisation.

## Features

- Timed practice sessions: 15, 30, 60, or 120 seconds
- Live WPM, accuracy, and character counts
- Shareable results images
- Eight color themes, adjustable text size, and keyboard shortcuts
- Multiplayer rooms with six-character invite codes, ready checks, countdowns, live progress, results, and rematches
- Presence tracking, reconnect handling, and race termination when only one active racer remains

## Run Locally

You'll need Node.js and npm.

After cloning the repository, run these commands from the project folder:

```sh
npm install
npm run dev
```

Vite prints the local address when the development server starts.

To create and preview a production build:

```sh
npm run build
npm run preview
```

## Firebase Setup

Multiplayer uses Firebase Anonymous Authentication and Realtime Database.

Enable both in your Firebase project, then deploy the database rules included in this repository:

```sh
firebase deploy --only database
```

The Firebase web app configuration is in `src/firebase.js`, and the Firebase CLI project alias is in `.firebaserc`.

This checkout currently points to the `keydot` Firebase project. If you're setting up your own copy, replace the web app configuration with your project's config, then run `firebase use --add` and select your Firebase project before deploying.

To deploy the website to Firebase Hosting:

```sh
npm run build
firebase deploy --only hosting
```

The browser Firebase config is public client configuration. **Never put service-account credentials or other private server keys in frontend code.**

Database access is controlled by `database.rules.json`.

## Cost and Firebase Plan

Keydot is designed to use Firebase Authentication, Realtime Database, and Hosting on the no-cost Spark plan. It does not use Cloud Functions or a custom paid server.

Keep the project on Spark and don't link a Cloud Billing account if you want to avoid billable usage. On Spark, exceeding a product's no-cost quota can make that product unavailable until its quota resets.

For current plan details, see:

- [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)
- [Realtime Database usage and billing](https://firebase.google.com/docs/database/usage/billing)

## How Multiplayer Scores Work

The database rules limit players to updating their own room record, constrain score values, and restrict result submission to the host.

The browser calculates the scores, so players can modify their own client or send requests that follow the rules. Scores are intended for friendly races, not trusted competition.

Server-verified scoring would require backend code, which this project avoids to keep its setup on Spark.

## Project Structure

```text
src/
  multiplayer/   Room operations and display-name generation
  styles/        App styles, split into focused files
  typing/        Typing statistics and passage generation
  ui/            App markup
  main.js        Screen flow and app wiring
  firebase.js    Firebase client configuration

public/           Static assets, including the favicon
database.rules.json
firebase.json
```

## Current Limitations

- No player accounts, saved personal records, or global leaderboard
- Passages use a small built-in word list and don't include punctuation or number modes
- Multiplayer scores aren't independently verified by a server
- No automated test suite is included yet

---

## Acknowledgements

Keydot was inspired by [Monkeytype](https://monkeytype.com/), which served as a reference for the typing practice experience. Keydot is an independently developed project and does not use Monkeytype's source code.

---

**Built with curiosity, code, and a lot of keystrokes.**

[Visit Keydot](https://keydot.web.app)
