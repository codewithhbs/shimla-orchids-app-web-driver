# OTA updates (expo-updates, self-hosted)

The app uses `expo-updates` against our own server: `GET {API}/ota/manifest?app=driver` (backend `controllers/ota.controller.js`).
Only JS + assets are updated over the air. Anything native (new package with native code, permissions,
app.json native config) needs a store build **with a bumped `version` in app.json** — that's the runtime version.

## One-time setup
1. Backend `.env`: `OTA_DEPLOY_TOKEN` (long random), `OTA_PUBLIC_URL`, optional `OTA_DIR`.
2. Code signing (recommended): `npm run ota:keys` → commit `certs/certificate.pem`, upload `keys/private-key.pem`
   to the server and set `OTA_PRIVATE_KEY_PATH`. Never commit `keys/`.
3. Build the store binaries (`EXPO_PUBLIC_API_URL`, `GOOGLE_MAPS_*`, `OTA_CHANNEL` set) — `npx expo prebuild --clean` then build.
   Staging builds: `OTA_CHANNEL=staging`.

## Publish
```
OTA_URL=https://api.example.com/api/v1 OTA_DEPLOY_TOKEN=... \
npm run ota:publish -- --channel production --message "Fix cart badge" --notes "Bug fixes" [--rollout 25] [--mandatory]
```
Admin → **App Updates (OTA)**: change rollout %, mark mandatory, or **pull** a release (rolls devices back to the
previous release, or to the store bundle if none). A crashing update is also rolled back automatically on-device.
