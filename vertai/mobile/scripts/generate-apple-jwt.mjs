#!/usr/bin/env node
// Generates the Apple Sign In client_secret JWT for Supabase.
// Run again every ~6 months (Apple's max JWT expiry).
//
// Usage (interactive — just run it):
//   node scripts/generate-apple-jwt.mjs

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createPrivateKey, sign } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const rl = createInterface({ input: stdin, output: stdout });
const ask = async (q, fallback) => {
  const hint = fallback ? ` [${fallback}]` : "";
  const answer = (await rl.question(`${q}${hint}: `)).trim();
  return answer || fallback || "";
};

// Try to auto-locate the .p8 file in common spots.
function findP8() {
  const dirs = [join(homedir(), "Downloads"), homedir()];
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    const match = readdirSync(dir).find((f) => /^AuthKey_[A-Z0-9]+\.p8$/.test(f));
    if (match) return join(dir, match);
  }
  return null;
}

console.log("\n→ Apple Sign In — generate Supabase client_secret JWT\n");

const TEAM_ID = await ask("Team ID (10 chars, top-right of developer.apple.com)");
if (!TEAM_ID) { console.error("Team ID is required"); process.exit(1); }

const detectedP8 = findP8();
const detectedKeyId = detectedP8 ? detectedP8.match(/AuthKey_([A-Z0-9]+)\.p8$/)?.[1] : null;

const KEY_ID = await ask("Key ID (10 chars, from the key you created)", detectedKeyId);
if (!KEY_ID) { console.error("Key ID is required"); process.exit(1); }

const CLIENT_ID = await ask("Client ID (bundle ID)", "com.jumpkit.app");

const P8_PATH = await ask("Path to .p8 file", detectedP8 || "");
if (!P8_PATH || !existsSync(P8_PATH)) {
  console.error(`File not found: ${P8_PATH}`);
  process.exit(1);
}

rl.close();

const b64url = (input) =>
  (Buffer.isBuffer(input) ? input : Buffer.from(JSON.stringify(input)))
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

const header = { alg: "ES256", kid: KEY_ID, typ: "JWT" };
const now = Math.floor(Date.now() / 1000);
const payload = {
  iss: TEAM_ID,
  iat: now,
  exp: now + 15777000, // ~6 months (Apple's max)
  aud: "https://appleid.apple.com",
  sub: CLIENT_ID,
};

const signingInput = `${b64url(header)}.${b64url(payload)}`;
const privateKey = createPrivateKey(readFileSync(P8_PATH));
const signature = sign("sha256", Buffer.from(signingInput), {
  key: privateKey,
  dsaEncoding: "ieee-p1363",
});

const jwt = `${signingInput}.${b64url(signature)}`;
const expiresAt = new Date((now + 15777000) * 1000).toISOString().split("T")[0];

console.log("\n─── COPY THE JWT BELOW ───\n");
console.log(jwt);
console.log("\n─── END JWT ───\n");
console.log(`Expires: ${expiresAt} (rotate before then)`);
console.log("Paste into Supabase → Auth → Providers → Apple → Secret Key, then Save.\n");
