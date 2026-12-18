<p align="center">
  <img src="docs/github/logo.png" width="96" alt="JumpKit: a jumper framed in a camera viewfinder">
</p>

<h1 align="center">JumpKit</h1>

<p align="center">
  <strong>Film a jump. Get a grade. Train the inches that are actually missing.</strong><br>
  iOS and Android. Pose estimation on the server, coaching from Claude, an 8-week program that moves when your form does.
</p>

<p align="center">
  <a href="https://apps.apple.com/pl/app/vertical-jump-trainer-jumpkit/id6772970261?l=pl">App Store</a> ·
  <a href="#run-it">Run locally</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Expo-55-000020?logo=expo&logoColor=white" alt="Expo 55">
  <img src="https://img.shields.io/badge/React_Native-0.81-61DAFB?logo=react&logoColor=black" alt="React Native">
  <img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3FCF8E?logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
</p>

<p align="center">
  <img src="docs/github/home.png" alt="JumpKit home: current vertical, weekly program, AI coach tip" width="280">
  &nbsp;
  <img src="docs/github/program.png" alt="JumpKit training: week 3 of an 8-week vertical program" width="280">
</p>

User recordings and production databases are **not** in this repository.

## What it does

| | |
| --- | --- |
| **AI Coach** | Record 3–15 seconds of a jump (or pick a clip). The server estimates pose; Claude grades knees, hips, ankles, and arm swing — A–F plus what to change. |
| **Program** | An 8-week block built from sport, equipment, and goal. Volume and exercises shift when the last session says they should. |
| **Progress** | Sessions, form scores, and PRs in one place — not a spreadsheet of sets. |
| **Paywall** | StoreKit 2 / RevenueCat. Annual trial with a reminder before it ends; monthly with none. |

Sign-in is passwordless: Apple, Google, or a one-time email code.

## How it is built

```mermaid
flowchart LR
  App[Expo app] --> Auth[Supabase Auth]
  App --> API[JumpKit API]
  API --> Pose[Pose estimation]
  API --> Claude[Claude coaching]
  API --> DB[(Postgres + RLS)]
  App --> Store[App Store]
```

The phone never talks to Anthropic with the raw video. Measurements go to the model; the clip stays on the API side.

| Path | What it is |
| --- | --- |
| [`vertai/mobile`](vertai/mobile) | Expo Router app: tabs, camera, paywall, settings. |
| [`vertai/backend`](vertai/backend) | FastAPI: uploads, pose, coaching, programs. |
| [`vertai/backend/schema.sql`](vertai/backend/schema.sql) | Tables and RLS. |

## Run it

```bash
cd vertai/mobile
npm install
npx expo start
```

Point `extra.apiBaseUrl` in `app.json` at a backend you control. The backend needs its own `.env` (`vertai/backend/.env.example`) — never commit real keys.

```bash
cd vertai/backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
# fill .env, apply schema.sql, then:
# follow the Dockerfile / Procfile for a hosted run
```

Do not put jump clips in `vertai/backend/uploads/`. That path is gitignored; recordings that used to live here were removed from history.

## This repository

Source is public so the product can be read and forked. Athletes' videos are not. The mobile client ships a Supabase **anon** key (the same class of key already inside the App Store binary). Row-level security is what keeps one user out of another user's sessions.

JumpKit is a [Kitforge](https://github.com/Kitforge-limited) app.
