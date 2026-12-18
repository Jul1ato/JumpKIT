# JumpKit

iOS/Android training app for vertical jump: record a jump, get form analysis, follow a program.

This repository is the app source. User videos and production databases are not included.

## Layout

- `vertai/mobile` — Expo / React Native app
- `vertai/backend` — API (pose + coaching)

## Privacy

Do not commit recordings under `vertai/backend/uploads/`. The client uses a Supabase anon key (the same class of key already shipped in the App Store binary); row-level security is what protects user data.
