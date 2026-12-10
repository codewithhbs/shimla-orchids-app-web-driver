#!/usr/bin/env node
// One-time: create the OTA code-signing key pair.
//   certs/certificate.pem  → committed, embedded in the app binary (app.config.js picks it up)
//   keys/private-key.pem   → copy to the backend server (OTA_PRIVATE_KEY_PATH) and NEVER commit
// After this, make a new store build so the binary contains the certificate.
import { execSync } from 'node:child_process';
import fs from 'node:fs';

if (fs.existsSync('certs/certificate.pem')) {
  console.log('certs/certificate.pem already exists — keep it (changing it requires a new store build).');
  process.exit(0);
}
execSync('npx expo-updates codesigning:generate --key-output-directory keys --certificate-output-directory certs --certificate-validity-duration-years 10 --certificate-common-name "Shimla Orchids OTA"', { stdio: 'inherit' });
console.log('\nDone. Upload keys/private-key.pem to the server and set OTA_PRIVATE_KEY_PATH in backend .env.');
