/**
 * Diagnose why admin login fails.
 * Usage: cd "Back End" && node scripts/check-admin-login.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const backEndRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(backEndRoot, ".env");

function loadEnv(filePath) {
  if (!existsSync(filePath)) return {};
  const env = {};
  for (const line of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
  }
  return env;
}

const env = loadEnv(envPath);
const url = (env.SUPABASE_URL || "").replace(/\/$/, "");
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = env.SUPABASE_ANON_KEY || serviceKey;

if (!url || !serviceKey) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env");
  process.exit(1);
}

const ADMIN_EMAIL = "matiheritage.admin@cityofmati.gov.ph";
const ADMIN_USERNAME = "matiadmin";
const ADMIN_PASSWORD = "MatiHeritage2026!";

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const anon = createClient(url, anonKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// 1. Auth user
console.log("== Auth user ==");
const { data: usersData, error: listError } = await admin.auth.admin.listUsers({
  page: 1,
  perPage: 1000,
});
if (listError) {
  console.error("listUsers failed:", listError.message);
} else {
  const user = (usersData?.users || []).find(
    (u) => String(u.email || "").toLowerCase() === ADMIN_EMAIL,
  );
  if (!user) {
    console.log(`No auth user with email ${ADMIN_EMAIL}`);
  } else {
    console.log("id:", user.id);
    console.log("email:", user.email);
    console.log("email_confirmed_at:", user.email_confirmed_at || "(NOT CONFIRMED)");
    console.log("username metadata:", user.user_metadata?.username);
    console.log("providers:", user.app_metadata?.providers);
  }
}

// 2. Profile row
console.log("\n== Profile row ==");
const { data: profile, error: profileError } = await admin
  .from("profiles")
  .select("id, username, email, role, heritage_points, display_name")
  .ilike("username", ADMIN_USERNAME)
  .maybeSingle();
if (profileError) {
  console.error("profiles query failed:", profileError.message);
} else if (!profile) {
  console.log(`No profile with username '${ADMIN_USERNAME}'`);
  const { data: byEmail } = await admin
    .from("profiles")
    .select("id, username, email, role, heritage_points")
    .eq("email", ADMIN_EMAIL)
    .maybeSingle();
  console.log("Profile by admin email:", byEmail || "(none)");
} else {
  console.log(profile);
}

// 3. Actual password sign-in (same call the browser makes)
console.log("\n== signInWithPassword ==");
const { data: signIn, error: signInError } = await anon.auth.signInWithPassword({
  email: ADMIN_EMAIL,
  password: ADMIN_PASSWORD,
});
if (signInError) {
  console.error("LOGIN FAILED:", signInError.message, `(${signInError.status || "?"})`);
} else {
  console.log("LOGIN OK — user id:", signIn.user?.id);
}
