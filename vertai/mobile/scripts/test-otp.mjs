#!/usr/bin/env node
// Tests the Supabase OTP flow with direct API calls (no React Native).
// Bypasses our app code entirely to isolate whether the bug is project-side or app-side.
//
// Usage:
//   1) node scripts/test-otp.mjs send your@email.com
//   2) Check inbox, copy the 6-digit code
//   3) node scripts/test-otp.mjs verify your@email.com 123456

const SUPABASE_URL = "https://tqrrkjwsyozzrdnqvgqu.supabase.co";
const ANON_KEY = "sb_publishable_Q7O1WSoqYj8jUd-jz6YqKw_xaudQE_n";

const [, , action, email, code] = process.argv;

if (action === "send" && email) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
    method: "POST",
    headers: {
      "apikey": ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email: email.toLowerCase().trim() }),
  });
  const body = await res.text();
  console.log("Status:", res.status);
  console.log("Body:", body);
  if (res.status === 200) {
    console.log("\n✓ OTP sent. Check inbox, then run:");
    console.log(`  node scripts/test-otp.mjs verify ${email} <6-digit code>`);
  }
} else if (action === "verify" && email && code) {
  for (const type of ["email", "magiclink", "signup"]) {
    console.log(`\n--- Trying type: '${type}' ---`);
    const res = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
      method: "POST",
      headers: {
        "apikey": ANON_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: email.toLowerCase().trim(),
        token: code.trim(),
        type,
      }),
    });
    const body = await res.text();
    console.log("Status:", res.status);
    console.log("Body:", body.substring(0, 300));
    if (res.status === 200) {
      console.log(`\n✓✓✓ SUCCESS with type: '${type}'`);
      break;
    }
  }
} else {
  console.error("Usage:");
  console.error("  node scripts/test-otp.mjs send your@email.com");
  console.error("  node scripts/test-otp.mjs verify your@email.com 123456");
  process.exit(1);
}
