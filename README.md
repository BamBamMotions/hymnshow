# HymnShow

Hymn and lyric projection for church. Desktop app (Electron) wrapping the single-file HymnShow web app (`app.html`).

## Install (Windows)
Download `HymnShow-<version>-x64.exe` (installer) or `HymnShow-Portable-<version>.exe` from the latest build
(Actions -> latest run -> Artifacts, or Releases for tagged versions).

## Moving from the old HymnShow.exe / Chrome version
Settings are stored per app, so they do not carry over by themselves. In the old app use **Options -> Backup**,
then in the new app choose your hymn/lyrics folders and use **Restore**.

## Develop
    npm install
    npm start                 # run the app
    xvfb-run -a node test-e2e.js   # headless smoke test (Linux)
    npm run dist              # build the Windows installer (needs Windows, or Linux with wine)

The app listens only on `127.0.0.1:47616`. Do not change the port: saved settings belong to that address.
No API keys are stored in this repository; the optional Gemini key lives only in the user's local app storage.
