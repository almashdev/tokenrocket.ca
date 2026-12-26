# 0110: the app with no signal, by voice, and its guides (REQ-112)

- In the store app the site's pages and a client's projects, results and updates open again with no signal, with the time they were loaded. They are kept sealed on that phone for seven days, for that sign-in only, and go at sign-out. The server marks money, papers, messages and links with a key `live_only`, and the app leaves those out of the copy (`apps/tokenrocket-native/src/kept.ts`).
- "Speak instead of typing" under a long box and "Fill by voice" on a long form, for clients (20 clips a day) and the team (60). `GET` and `POST /api/m/v1/voice`: the clip goes through the site's server to Cloudflare's speech service, becomes words, and is not kept. The privacy policy says so in a new version.
- A tick says that a save is done. The client and staff guides cover all of it. Kit 0.88.0. A new store build is needed: the app now asks for the microphone.

Test: `apps/tokenrocket-native/src/kept.test.ts`, `npm run learn:check`.
