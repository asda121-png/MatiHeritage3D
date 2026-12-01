# Mati Heritage 3D — Capstone Repository Analysis

Evidence-based analysis of the actual codebase. Every claim cites a file path plus the function, route, or SQL statement that implements it. Items that could not be confirmed are marked **NOT FOUND** or **UNSURE**.

Repository root: `MatiHeritage3D/`
- Frontend (static site): `Front End/`
- Supabase migrations/seeds/scripts: `Back End/supabase/`, `Back End/scripts/`
- Deploy config: `netlify.toml`, `vercel.json`, `build-netlify.mjs`

---

## 1. Actors and Roles

### 1.1 How the role is decided

Roles are stored in the `public.profiles` table, column `role`, allowed values `'user'` and `'admin'` (originally `'player'`, renamed by migration `20261122000000_profiles_role_user.sql`).

- Column definition: `Back End/supabase/migrations/20250628120000_initial_schema.sql` lines 7–17 (`role text not null default 'player' check (role in ('player', 'admin'))`), updated by `20261122000000_profiles_role_user.sql` lines 12–13 to `check (role in ('user', 'admin'))`.
- A profile row is auto-created on signup by trigger `on_auth_user_created` → `public.handle_new_user()` (`20250628120000_initial_schema.sql` lines 89–122; later revisions in `20260709130000_update_player_profile.sql` and `20261008200000_fix_profiles_display_name.sql`).
- Admin assignment is **manual**: `Back End/scripts/create-admin.mjs` updates `profiles.role = 'admin'`. There is no automatic assignment based on email domain or metadata.
- "City Tourism Personnel" is only a UI label (`Front End/admin.html` ~line 98, and the export guard message "Only authorized City Tourism Office personnel can export reports." in `admin-app.js` `exportCurrentReport()`). It is not a role value.

Role is checked at three levels:

1. **Client session** — `Front End/js/utils/auth.js` `setSession()` stores `role` in the session object (`matiHeritageSession` in localStorage/sessionStorage). `Front End/_backend/supabase-auth.js` `getSession()` reads `profiles.role` via `sb.from("profiles").select("username, email, avatar_url, role")`.
2. **Client guard** — `Front End/js/utils/admin-auth.js`: `isAdmin()` compares `session.role === "admin"` or falls back to `fetchRole()` which queries the `profiles` table; `requireAdmin()` redirects non-admins to `login.html?redirect=admin.html&error=not_admin`.
3. **Database (authoritative)** — `public.is_admin()` (`20250628120000_initial_schema.sql` lines 125–137) and `public.mati_heritage_write_allowed()` (`20260708120000_deployment_heritage_writes.sql` lines 22–37) are used inside RLS policies, so the DB enforces admin-only writes regardless of client claims.

### 1.2 Capabilities per access level

**Unauthenticated visitor**
- Can browse: `index.html`, `map.html`, `gallery.html`, `gallerynaturalheritage.html`, `galleryintangibleculturalheritage.html`, `3dexplore.html`, `leaderboard.html`, `about.html`, `contact.html`, `partner.html`, `terms.html`, `privacy.html`.
- Can view the leaderboard: `leaderboard_entries` has policy `leaderboard_entries_public_read ... using (true)` (`20260708140000_live_leaderboard.sql` lines 23–25); `leaderboard.html` has no auth guard and calls `MatiSupabaseApi.getLeaderboard()` (`_backend/supabase-api.js` ~line 295).
- Page visits are recorded anonymously via RPC `record_page_visit` (granted to `anon`, `20260709140000_visitor_analytics.sql` lines 100–101).
- Cannot play games: `Front End/js/games/game-auth-gate.js` `GAME_PATHS` (lines 8–14) covers `game.html`, `trivia.html`, `memorypairs.html`, `slidepuzzle.html`, `truefalsesprint.html`; `guardPage()` (lines 375–389) shows a login/register modal. `wordscramble.html` loads the same script (line 1876) but is **not** in `GAME_PATHS` — however `bindNavigation()` intercepts clicks on links to game pages; whether direct navigation to `wordscramble.html` is gated depends on path matching — **UNSURE** for direct load (see §7 claim notes).
- Cannot save scores: `Front End/js/utils/heritage/heritage-points.js` `currentPlayer()` returns `null` without a session (lines 9–17) and `add()`/`syncToCloud()` return early.
- Cannot access `account.html` or `admin.html` (guards redirect to login).

**Logged-in player (`role = 'user'`, or any authenticated non-admin)**
- Everything a visitor can do, plus:
- Play all five 2D games once the auth gate passes (`game-auth-gate.js` `guardPage()`).
- Earn and persist heritage points: `heritage-points.js` `add()` → `syncToCloud()` → `MatiSupabaseApi` → RPC `sync_heritage_points` (`supabase-api.js` ~line 362; function defined in `20260708140000_live_leaderboard.sql`, revised in `20260719130000_improve_sync_heritage_points.sql` and `20261120000000_sync_points_username_normalization.sql`).
- See personal rank/score on `leaderboard.html` and the points badge in the header.
- Manage profile on `account.html` (display name / username via profile update paths).
- Admins are explicitly excluded from earning points both client-side (`heritage-points.js` `currentPlayer()` rejects `role === "admin"`) and server-side (triggers `prevent_admin_heritage_points`, `prevent_admin_profile_points`, `leaderboard_no_admin_points` in `20261119000001_leaderboard_integrity.sql`).

**Admin (`profiles.role = 'admin'`)**
- Everything a player can do (minus point earning), plus `admin.html`, protected by `MatiAdminAuth.requireAdmin()` called at boot in `js/pages/admin/admin-app.js` (~line 8946).
- Admin features (details in §4): heritage record CRUD for all three categories, media upload to Supabase Storage, media reorder (RPC `set_heritage_media_sort_order`), soft-delete of sites/media, report generation with CSV/XLSX export, visitor analytics dashboard, game play counts, LCI inventory export.

### 1.3 Leaderboard / games / scores summary

| Question | Answer | Evidence |
|---|---|---|
| Leaderboard public? | Yes | `leaderboard_entries_public_read using (true)`; no guard in `leaderboard.html` |
| Games work without login? | No — auth-gate modal | `game-auth-gate.js` `GAME_PATHS`, `guardPage()` |
| Scores saved only when logged in? | Yes | `heritage-points.js` `currentPlayer()` early-returns without session; `sync_heritage_points` writes `leaderboard_entries` + `profiles` |

---

## 2. Use-Case Inventory

### 2.1 Use-case table

| Actor | Use case | Evidence (file/function/route) | Login required? | Notes |
|---|---|---|---|---|
| Visitor | Browse heritage sites landing page | `Front End/index.html` | No | Static + Supabase-hydrated catalog |
| Visitor | View interactive heritage map | `map.html` → `js/pages/map-page.js` | No | Leaflet 1.9.4; markers from `heritage-map-sites.js` |
| Visitor | View site details (built → 3D, natural → gallery) | `map-page.js` `siteDetailsHref()` lines ~38–42 | No | Routes to `3dexplore.html?site=` or `gallerynaturalheritage.html?site=` |
| Visitor | View photo/video/audio galleries | `gallery.html`, `gallerynaturalheritage.html`, `galleryintangibleculturalheritage.html` → `js/pages/gallery-app.js` | No | Hydrates from Supabase via `heritage-data.js` |
| Visitor | View 3D heritage models | `3dexplore.html` (Google model-viewer 3.5.0, Sketchfab API 1.12.0) | No | GLB from `heritage-models` bucket / `model_src` |
| Visitor | View leaderboard | `leaderboard.html` → `supabase-api.js` `getLeaderboard()` | No | Public RLS read |
| Visitor | Register account | `userregistration.html` → `supabase-auth.js` `register()` | No | Creates `auth.users` + `profiles` via trigger |
| Visitor | Log in / log out | `login.html` → `auth.js`, `supabase-auth.js`; logout in header | No (to attempt) | Session in localStorage/sessionStorage |
| Visitor | Password recovery | `forgot-password.html`, `reset-password.html`, `create-password.html` | No | Supabase Auth reset flow |
| Visitor | View About/Contact/Partner/Terms/Privacy | `about.html`, `contact.html`, `partner.html`, `terms.html`, `privacy.html` | No | Static content pages |
| Visitor | (system) Page-view analytics recorded | RPC `record_page_visit` | No | Granted to `anon` role |
| Player | Play Trivia Challenge | `trivia.html` | Yes | `game-auth-gate.js` |
| Player | Play Memory Matching Pairs | `memorypairs.html` | Yes | `game-auth-gate.js` |
| Player | Play Slide Puzzle | `slidepuzzle.html` | Yes | `game-auth-gate.js` |
| Player | Play True or False Sprint | `truefalsesprint.html` | Yes | `game-auth-gate.js` |
| Player | Play Word Scramble | `wordscramble.html` | Yes (loads gate; see §7 note) | Loads `game-auth-gate.js` |
| Player | Earn & save heritage points | `heritage-points.js` `add()`/`syncToCloud()` → RPC `sync_heritage_points` | Yes | Updates `profiles.heritage_points` + `leaderboard_entries` |
| Player | View own rank/points | `leaderboard.html`, header score badge | Yes for personal data | Public board; personal section only when logged in |
| Player | Manage account/profile | `account.html` → `js/utils/auth.js`, `visitor-auth.js` | Yes | Profile fields via `profiles` update policy `profiles_update_own` |
| Admin | Log in as admin | `login.html` → redirect to `admin.html` (`login.html` ~lines 503–518) | Yes + role | `admin-auth.js` `isAdmin()` |
| Admin | Add heritage record (site) | `admin.html` → `admin-store.js` → `supabase-api.js` `upsertSite()` | Yes + admin | Insert/update `heritage_sites`; RLS `mati_heritage_write_allowed()` |
| Admin | Update heritage record | same path (`upsert` onConflict `id`) | Yes + admin | Same |
| Admin | Delete heritage record (soft) | `supabase-api.js` `softDeleteSite()` → `is_deleted = true` / `delete()` | Yes + admin | RLS delete policy also exists |
| Admin | Manage site media (add/edit/delete/reorder) | `admin-uploads.js`, `supabase-api.js` `upsertMedia()`, `softDeleteMedia()`, `setMediaSortOrder()` → RPC `set_heritage_media_sort_order` | Yes + admin | Storage upload via `uploadSiteMedia()` |
| Admin | Upload media files to Storage | `supabase-api.js` `uploadSiteMedia()` → buckets `heritage-photos/-maps/-models/-videos/-audio` | Yes + admin | Storage RLS admin-write policies |
| Admin | Generate tourism report | `admin-app.js` report generation (~line 8592) | Yes + admin | Counts per category, users, leaderboard, charts |
| Admin | Export report as CSV | `admin-app.js` `exportCurrentReport()` (~line 7467) → `tourism_report_YYYY-MM-DD.csv` | Yes + admin | Sections: report summary, registration trend, leaderboard records, registered users |
| Admin | Export Local Cultural Inventory (CSV/XLSX) | `admin-lci-export.js` `exportInventory()`; `admin-store.js` `exportLciInventoryCsv()` | Yes + admin | XLSX via ExcelJS, CSV fallback |
| Admin | Print / per-site LCI report | `admin-app.js` `buildSiteReportPrintHtml()`, `buildLciLetterheadHtml()` | Yes + admin | Print-optimized HTML report |
| Admin | View visitor analytics dashboard | `admin-analytics.js`, RPC `get_visitor_analytics` | Yes + admin | KPIs: page views, sessions, active users |
| Admin | Seed built heritage catalog | `supabase-api.js` `seedBuiltHeritageCatalog()` → RPC `seed_built_heritage_catalog` | Yes + admin (grant: anon+authenticated — see §3 note) | Seed helper |
| Admin | Manage user accounts | — | — | **NOT FOUND** — users are listed read-only in reports; no edit/delete-user UI or RPC found |

### 2.2 «include» / «extend» relationships (only what the code supports)

**«include»:**
- **Save Heritage Points** «include» **Verify Player Session** — `heritage-points.js` `currentPlayer()` must return a non-admin session before `add()`/`syncToCloud()` proceed.
- **Play Game** «include» **Authenticate Player** — `game-auth-gate.js` `guardPage()` runs on every protected game page and intercepts navigation via `bindNavigation()`.
- **Manage Heritage / Upload Media / Export Report** «include» **Verify Admin Role** — `admin-auth.js` `requireAdmin()`/`isAdmin()` gates `admin.html` boot and `exportCurrentReport()` re-checks `MatiAdminAuth.isAdmin()` before download; DB RLS independently enforces via `is_admin()`/`mati_heritage_write_allowed()`.
- **Register Account** «include» **Create Profile** — DB trigger `on_auth_user_created` → `handle_new_user()` inserts the `profiles` row automatically.

**«extend»:**
- **Log In** is extended by **Sign in with Google** — `supabase-auth.js` `signInWithGoogle()` (OAuth, `provider: "google"`), enabled by `googleSignInEnabled: true` in `_backend/supabase-config.js`; alternative to email/password `login()`.
- **Register** is extended by **Sign up with Google** — same OAuth path creates the auth user; `handle_new_user()` still creates the profile.
- **Add/Update Heritage Record** «extend» relationship via a single `upsertSite()` (`supabase-api.js` ~line 140) handling both insert and update (`onConflict: "id"`).
- **Export Inventory** «extend» **Export Report** — `admin-lci-export.js` `exportInventory()` produces XLSX when ExcelJS is present, else falls back to CSV (`admin-store.js` `exportLciInventoryCsv()`).

### 2.3 PlantUML use-case diagram

```plantuml
@startuml MatiHeritage3D_UseCases
left to right direction

actor "Visitor" as Visitor
actor "Player" as Player
actor "City Tourism\nPersonnel (Admin)" as Admin

rectangle "Mati Heritage 3D" {
  usecase "Browse Heritage Sites" as UC1
  usecase "View Interactive Map" as UC2
  usecase "View Site Details / 3D Model" as UC3
  usecase "View Gallery" as UC4
  usecase "View Leaderboard" as UC5
  usecase "Register Account" as UC6
  usecase "Log In" as UC7
  usecase "Log Out" as UC8
  usecase "Recover Password" as UC9
  usecase "Play 2D Games\n(Trivia, Memory, Puzzle,\nTrue/False, Word Scramble)" as UC10
  usecase "Earn & Save Heritage Points" as UC11
  usecase "Manage Profile" as UC12
  usecase "Manage Heritage Records\n(Add / Update / Delete)" as UC13
  usecase "Manage Media\n(Upload / Edit / Delete / Sort)" as UC14
  usecase "Generate & Export Reports\n(CSV / XLSX / Print)" as UC15
  usecase "View Visitor Analytics" as UC16

  UC10 .> UC7 : «include»
  UC11 .> UC7 : «include»
  UC13 .> UC7 : «include»
  UC14 .> UC7 : «include»
  UC15 .> UC7 : «include»
  UC16 .> UC7 : «include»
  UC7 <.. UC7x : «extend» Google Sign-In
  UC6 <.. UC6x : «extend» Google Sign-Up
}

Visitor --> UC1
Visitor --> UC2
Visitor --> UC3
Visitor --> UC4
Visitor --> UC5
Visitor --> UC6
Visitor --> UC7
Visitor --> UC8
Visitor --> UC9

Player --> UC10
Player --> UC11
Player --> UC12
Player --> UC7
Player --> UC8
Player --> UC5

Admin --> UC13
Admin --> UC14
Admin --> UC15
Admin --> UC16
Admin --> UC7
Admin --> UC8

UC7x : "Sign in with Google"
UC6x : "Sign up with Google"
@enduml
```

---

## 3. Database Documentation

Backend = Supabase (managed PostgreSQL + Auth + Storage + Realtime). No custom server. Migrations: `Back End/supabase/migrations/` (22 files); seeds: `Back End/supabase/seed/`.

### 3.1 Table: `public.profiles`

Linked to `auth.users` via `id`. Auto-created by `handle_new_user()` trigger.

| Table | Field | Data type | Size/length | Description | Constraints |
|---|---|---|---|---|---|
| profiles | id | uuid | — | Auth user id | **PK**, **FK → auth.users(id) ON DELETE CASCADE**, NOT NULL |
| profiles | username | text | — | Unique login username | NOT NULL, UNIQUE, normalized lowercase by trigger |
| profiles | display_name | text | — | Display name (≤48 chars enforced in RPC) | NOT NULL |
| profiles | email | text | — | Account email | NOT NULL, UNIQUE, CHECK `email = lower(email)` |
| profiles | avatar_url | text | — | Avatar image URL | NULL |
| profiles | heritage_points | integer | — | Game points total | NOT NULL, DEFAULT 0, CHECK ≥ 0; forced 0 for admins by trigger |
| profiles | role | text | — | `'user'` or `'admin'` | NOT NULL, DEFAULT `'user'`, CHECK `in ('user','admin')` |
| profiles | password_salt | text | — | SHA-256 salt (password accounts) | NULL — added `20260709120000` |
| profiles | password_hash_sha256 | text | — | SHA-256(salt+password) hex | NULL — added `20260709120000` |
| profiles | created_at | timestamptz | — | Row creation | NOT NULL, DEFAULT now() |
| profiles | updated_at | timestamptz | — | Last update | NOT NULL, DEFAULT now() |

Indexes: `profiles_username_idx (username)`, `profiles_points_idx (heritage_points DESC)`.
Triggers: `profiles_set_updated_at` (BEFORE UPDATE → `set_updated_at()`); `profiles_normalize_identity` (BEFORE INSERT/UPDATE → `normalize_profile_email()`); `profiles_no_admin_points` (BEFORE INSERT/UPDATE → `prevent_admin_profile_points()`); `profiles_cleanup_leaderboard` (AFTER DELETE → `cleanup_leaderboard_on_profile_delete()`).
DB functions used: `is_admin()`, `handle_new_user()`.
RLS: enabled. Policies — `profiles_public_read` SELECT `using (true)`; `profiles_update_own` UPDATE `using/with check (auth.uid() = id)`. **No INSERT/DELETE policies** (insert handled by security-definer trigger; delete NOT FOUND).
Access: SELECT — anyone (public); UPDATE — owner only; INSERT/DELETE — NOT FOUND via RLS (service role bypasses).

### 3.2 Table: `public.heritage_sites`

| Table | Field | Data type | Size/length | Description | Constraints |
|---|---|---|---|---|---|
| heritage_sites | id | text | — | Human-readable site id (e.g. `pylon`) | **PK**, NOT NULL |
| heritage_sites | name | text | — | Site name | NOT NULL |
| heritage_sites | category | text | — | `'built'`, `'natural'`, `'intangible'` | NOT NULL, CHECK |
| heritage_sites | category_label | text | — | Display label | NULL |
| heritage_sites | heritage_category | text | — | Sub-category | NULL |
| heritage_sites | ownership | text | — | Ownership info | NULL |
| heritage_sites | location | text | — | Location text | NULL |
| heritage_sites | description | text | — | Full description | NULL |
| heritage_sites | lat | double precision | — | Latitude | NULL |
| heritage_sites | lng | double precision | — | Longitude | NULL |
| heritage_sites | cover | text | — | Cover image path/URL | NULL |
| heritage_sites | model_src | text | — | 3D model URL (GLB) | NULL |
| heritage_sites | is_base | boolean | — | Featured/base flag | NOT NULL, DEFAULT false |
| heritage_sites | is_deleted | boolean | — | Soft-delete flag | NOT NULL, DEFAULT false |
| heritage_sites | created_at | timestamptz | — | Creation | NOT NULL, DEFAULT now() |
| heritage_sites | updated_at | timestamptz | — | Last update | NOT NULL, DEFAULT now() |

Indexes: `heritage_sites_category_idx`, `heritage_sites_deleted_idx`.
Trigger: `heritage_sites_set_updated_at`.
RLS: enabled. Policies — `heritage_sites_public_read` SELECT `using (is_deleted = false)`; `heritage_sites_admin_insert/update/delete` gated by `mati_heritage_write_allowed()` (`20260708120000_deployment_heritage_writes.sql` lines 41–54; originally `is_admin()` in initial schema).
Realtime: added to `supabase_realtime` publication (`20260708150000_realtime_heritage_catalog.sql`).
Access: SELECT — public (non-deleted); INSERT/UPDATE/DELETE — admin (or `app_settings.allow_heritage_writes='true'`).

### 3.3 Table: `public.heritage_media`

| Table | Field | Data type | Size/length | Description | Constraints |
|---|---|---|---|---|---|
| heritage_media | id | text | — | Composite media id | **PK**, NOT NULL |
| heritage_media | site_id | text | — | Parent site | **FK → heritage_sites(id) ON DELETE CASCADE**, NOT NULL |
| heritage_media | type | text | — | `'photo','video','audio','link','model3d','map'` | NOT NULL, CHECK |
| heritage_media | title | text | — | Media title | NOT NULL |
| heritage_media | src | text | — | File path/URL | NOT NULL |
| heritage_media | caption | text | — | Caption | NULL |
| heritage_media | credit | text | — | Author/credit | NULL |
| heritage_media | year | text | — | Year | NULL |
| heritage_media | sort_order | integer | — | Display order | NOT NULL, DEFAULT 0 — added `20260708170000` |
| heritage_media | source_url | text | — | External source | NULL — added `20261119000000` |
| heritage_media | file_size | bigint | — | Size in bytes | NULL — added `20261119000000` |
| heritage_media | lyrics | jsonb | — | Audio lyrics metadata | NULL — added `20261121000000` |
| heritage_media | is_deleted | boolean | — | Soft-delete flag | NOT NULL, DEFAULT false |
| heritage_media | created_at | timestamptz | — | Creation | NOT NULL, DEFAULT now() |
| heritage_media | updated_at | timestamptz | — | Last update | NOT NULL, DEFAULT now() |

Indexes: `heritage_media_site_idx (site_id)`; `heritage_media_site_type_sort_idx (site_id, type, sort_order)`.
Trigger: `heritage_media_set_updated_at`.
RLS: enabled. `heritage_media_public_read` SELECT `using (is_deleted = false)`; admin INSERT/UPDATE/DELETE via `mati_heritage_write_allowed()` (`20260708120000` lines 58–71).
Realtime: in publication (`20260708150000`).
Access: same pattern as `heritage_sites`.

### 3.4 Table: `public.leaderboard_entries`

| Table | Field | Data type | Size/length | Description | Constraints |
|---|---|---|---|---|---|
| leaderboard_entries | username | text | — | Normalized lowercase username | **PK**, NOT NULL |
| leaderboard_entries | display_name | text | — | Display name | NOT NULL |
| leaderboard_entries | heritage_points | integer | — | Points | NOT NULL, DEFAULT 0, CHECK ≥ 0; forced 0 for admin usernames by trigger |
| leaderboard_entries | avatar_url | text | — | Avatar | NULL |
| leaderboard_entries | updated_at | timestamptz | — | Last sync | NOT NULL, DEFAULT now() |

Index: `leaderboard_entries_points_idx (heritage_points DESC)`.
Triggers: `leaderboard_entries_set_updated_at`; `leaderboard_no_admin_points` (BEFORE INSERT/UPDATE → `prevent_admin_heritage_points()`).
RLS: enabled. `leaderboard_entries_public_read` SELECT `using (true)` — **public leaderboard**.
Writes: only via security-definer RPC `sync_heritage_points` (no direct INSERT/UPDATE/DELETE policies found — effectively RPC-only).
Realtime: in publication.
Note: no FK to `profiles` — linked logically by normalized `username`.

### 3.5 Table: `public.app_settings`

| Field | Data type | Constraints |
|---|---|---|
| key | text | **PK**, NOT NULL |
| value | text | NOT NULL |
| updated_at | timestamptz | NOT NULL, DEFAULT now() |

Seed row: `('allow_heritage_writes','true')`. RLS: `app_settings_public_read` SELECT `using (true)`. No write policies found (writes via service role / dashboard). Used by `mati_heritage_write_allowed()`.

### 3.6 Table: `public.site_analytics`

Singleton row (`id = 1` CHECK).

| Field | Data type | Constraints |
|---|---|---|
| id | smallint | **PK**, CHECK `id = 1`, DEFAULT 1 |
| total_page_views | bigint | NOT NULL, DEFAULT 0 |
| unique_sessions | bigint | NOT NULL, DEFAULT 0 |
| updated_at | timestamptz | NOT NULL, DEFAULT now() |

RLS: `site_analytics_public_read` SELECT `using (true)`. Writes only via `record_page_visit()` RPC. Realtime: in publication.

### 3.7 Table: `public.visitor_sessions`

| Field | Data type | Constraints |
|---|---|---|
| session_id | uuid | **PK**, NOT NULL |
| first_seen | timestamptz | NOT NULL, DEFAULT now() |
| last_seen | timestamptz | NOT NULL, DEFAULT now() |
| page_views | integer | NOT NULL, DEFAULT 0, CHECK ≥ 0 |
| last_path | text | NULL (truncated to 500 chars by RPC) |
| user_agent | text | NULL |

Index: `visitor_sessions_last_seen_idx (last_seen DESC)`.
RLS: **enabled but NO policies defined** (`20260709140000_visitor_analytics.sql` lines 29–30 enable RLS; no `create policy` for this table) → no direct client access; access only through security-definer RPCs `record_page_visit` / `get_visitor_analytics`.

### 3.8 Table: `public.game_play_counts`

| Field | Data type | Constraints |
|---|---|---|
| game_id | text | **PK**, NOT NULL |
| game_name | text | NOT NULL |
| play_count | integer | NOT NULL, DEFAULT 0, CHECK ≥ 0 |
| updated_at | timestamptz | NOT NULL, DEFAULT now() |

Indexes on `game_id`, `play_count DESC`. Seed rows for trivia, memory, observation, puzzle, sprint (`20260726120000_game_play_counts.sql` lines 60–66). RLS: `game_play_counts_public_read` SELECT `using (true)`. Writes via RPC `increment_game_play_count` (granted anon+authenticated).

### 3.9 Enums, functions, triggers summary

- **Enums:** none — all value constraints are CHECK constraints.
- **Functions (public schema):** `set_updated_at()`, `handle_new_user()`, `is_admin()`, `mati_heritage_write_allowed()`, `normalize_profile_email()`, `prevent_admin_heritage_points()`, `prevent_admin_profile_points()`, `cleanup_leaderboard_on_profile_delete()`, `sync_heritage_points(p_username,p_points,p_display_name)`, `set_heritage_media_sort_order(p_site_id,p_type,p_ordered_ids)`, `update_player_profile(p_username,p_display_name)` (defined + granted to authenticated; **no `.rpc('update_player_profile')` call found in `Front End/`** — UNSURE whether invoked elsewhere), `get_visitor_analytics()`, `record_page_visit(p_session_id,p_page_path)`, `set_password_digest(p_salt,p_hash)`, `seed_built_heritage_catalog()`, `increment_game_play_count(p_game_id,p_game_name)`.
- **RPCs actually called by frontend** (`Front End/_backend/supabase-api.js`, `js/utils/auth-password-hash.js`, `index.html`): `set_heritage_media_sort_order`, `sync_heritage_points`, `get_visitor_analytics`, `record_page_visit`, `seed_built_heritage_catalog`, `set_password_digest`, `increment_game_play_count`.
- **auth.users link:** `profiles.id → auth.users.id` (PK/FK, cascade). Trigger `on_auth_user_created` on `auth.users` auto-provisions the profile.

### 3.10 Supabase Storage buckets

All public, created in `20250628120000_initial_schema.sql` lines 201–209; RLS policies on `storage.objects` in same file + `20260708120000` lines 75–117.

| Bucket | Stores | Write access |
|---|---|---|
| `heritage-photos` | Site photos | Public read; admin write (`heritage_assets_admin_*`) |
| `heritage-maps` | Map images | same |
| `heritage-models` | 3D GLB models (e.g. Pylon) | same |
| `heritage-videos` | Videos | same |
| `heritage-audio` | Audio | same |
| `avatars` | User avatars | same |

Frontend mapping in `supabase-api.js` `bucketForMediaType()`: photo→heritage-photos, map→heritage-maps, model3d→heritage-models, video→heritage-videos, audio→heritage-audio. Upload path pattern `{siteId}/{folder}/{timestamp}-{filename}` in `uploadSiteMedia()`.

### 3.11 Entity-relationship diagram (Mermaid)

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : "1:1 (profiles.id FK)"
    HERITAGE_SITES ||--o{ HERITAGE_MEDIA : "1:N (site_id FK, cascade)"

    PROFILES {
        uuid id PK,FK
        text username UK
        text display_name
        text email UK
        text avatar_url
        int heritage_points
        text role
        text password_salt
        text password_hash_sha256
        timestamptz created_at
        timestamptz updated_at
    }
    HERITAGE_SITES {
        text id PK
        text name
        text category
        text category_label
        text heritage_category
        text ownership
        text location
        text description
        float8 lat
        float8 lng
        text cover
        text model_src
        bool is_base
        bool is_deleted
        timestamptz created_at
        timestamptz updated_at
    }
    HERITAGE_MEDIA {
        text id PK
        text site_id FK
        text type
        text title
        text src
        text caption
        text credit
        text year
        int sort_order
        text source_url
        bigint file_size
        jsonb lyrics
        bool is_deleted
        timestamptz created_at
        timestamptz updated_at
    }
    LEADERBOARD_ENTRIES {
        text username PK
        text display_name
        int heritage_points
        text avatar_url
        timestamptz updated_at
    }
    APP_SETTINGS {
        text key PK
        text value
        timestamptz updated_at
    }
    SITE_ANALYTICS {
        smallint id PK
        bigint total_page_views
        bigint unique_sessions
        timestamptz updated_at
    }
    VISITOR_SESSIONS {
        uuid session_id PK
        timestamptz first_seen
        timestamptz last_seen
        int page_views
        text last_path
        text user_agent
    }
    GAME_PLAY_COUNTS {
        text game_id PK
        text game_name
        int play_count
        timestamptz updated_at
    }
```

Cardinality notes:
- `auth.users` 1:1 `profiles` (shared PK).
- `heritage_sites` 1:N `heritage_media`.
- `profiles` ↔ `leaderboard_entries`: **logical M:1-ish link by `username`** — no FK; `sync_heritage_points` keeps them in sync; `profiles_cleanup_leaderboard` deletes the board row when a profile is deleted.
- `app_settings`, `site_analytics`, `visitor_sessions`, `game_play_counts` are standalone (no FKs).

---

## 4. Pages and Navigation

### 4.1 Page inventory (`Front End/*.html`)

| File | Purpose | Login? |
|---|---|---|
| `index.html` | Landing — heritage sites showcase | No |
| `map.html` | Interactive Leaflet map of sites | No |
| `game.html` | Game hall / arcade hub | Yes (gate) |
| `trivia.html` | Trivia Challenge | Yes (gate) |
| `memorypairs.html` | Memory Matching Pairs | Yes (gate) |
| `slidepuzzle.html` | Slide Puzzle | Yes (gate) |
| `truefalsesprint.html` | True or False Sprint | Yes (gate) |
| `wordscramble.html` | Word Scramble | Loads gate (see §7 note) |
| `leaderboard.html` | Public rankings | No |
| `3dexplore.html` | 3D model viewer (built heritage) | No |
| `gallery.html` | Main gallery hub | No |
| `gallerynaturalheritage.html` | Natural heritage gallery | No |
| `galleryintangibleculturalheritage.html` | Intangible heritage gallery | No |
| `login.html` | Login (email/password + Google) | — |
| `userregistration.html` | Registration | — |
| `forgot-password.html` / `reset-password.html` / `create-password.html` | Password reset flows | — |
| `account.html` | User profile/settings | Yes |
| `admin.html` | Admin dashboard | Admin only |
| `about.html`, `contact.html`, `partner.html`, `terms.html`, `privacy.html` | Static content | No |

### 4.2 Navigation

Shared shell injected by `js/visitor-shell.js` from `components/header.html` + `components/footer.html`.

Header main nav: **Heritage Sites** (`index.html`), **Map** (`map.html`), **Games** (`game.html`), **3D Explore** (`3dexplore.html`), **Gallery** (`gallery.html`). "More" dropdown: **Leaderboard** (`leaderboard.html`), **About Us** (`about.html`). Logged-in utilities: score badge, profile dropdown (Account → `account.html`, Settings modal, Logout). Logged-out: Login / Register buttons.

Footer columns mirror the same links plus Terms, Privacy, Contact, Partner.

### 4.3 Key flows

- **Map → details:** `map.html` marker click → `map-page.js` `selectSite()` → "View details" → `siteDetailsHref()`: natural → `gallerynaturalheritage.html?site={id}`; otherwise → `3dexplore.html?site={id}`.
- **Game flow:** `game.html` (gated) → individual game pages (gated) → scores sync to `leaderboard.html`.
- **Admin flow:** `login.html` detects `role === 'admin'` → `admin.html` → tabs: Dashboard, Built Heritage, Intangible Cultural Heritage, Natural Heritage, Gallery, Leaderboard, Reports, Settings (per `admin.html` ~lines 101–217).

### 4.4 Admin-only features (real files)

`admin.html` + `js/pages/admin/`: `admin-app.js` (shell/tabs/reports), `admin-store.js` (state, CSV export, LCI rows), `admin-auth.js` (role guard — in `js/utils/`), `admin-map.js`, `admin-analytics.js` (Chart.js), `admin-uploads.js` (media upload w/ IndexedDB fallback), `admin-lci-export.js` (ExcelJS XLSX / CSV), plus heritage editor modules. Includes: site/media CRUD, soft-delete, media drag-sort, storage upload, reports + CSV/XLSX/print export, analytics KPIs, game play counts.

---

## 5. Tech Stack and Versions

| Library | Version | Source |
|---|---|---|
| Tailwind CSS | CDN `cdn.tailwindcss.com` (runtime) + local build **v4.3.3** (`Front End/css/tailwind.css` header; `package.json` devDep `^4.3.3`) | HTML `<script>`/`<link>` tags; root `package.json` |
| Leaflet | **1.9.4** (unpkg CDN with SRI hashes) | `map.html`, `3dexplore.html`, `admin.html`, gallery pages |
| Google model-viewer | **3.5.0** | `3dexplore.html`, `admin.html` |
| Sketchfab Viewer API | **1.12.0** | `3dexplore.html` |
| GSAP | **3.12.2** | `index.html` |
| @supabase/supabase-js | **^2.112.4** (`Back End/package.json`); frontend loads UMD `@supabase/supabase-js@2` from jsDelivr | `Back End/package.json`; 25 HTML files |
| ExcelJS | loaded for XLSX export (version pinned wherever included — check `admin.html` CDN tag; fallback to CSV if absent) | `admin-lci-export.js` |
| Chart.js | admin analytics charts | `admin-analytics.js` |

Plain HTML/CSS/JS — no frontend framework. Build = PostCSS/Tailwind compile via `build-netlify.mjs` + `styles.css` → `Front End/css/tailwind.css`.

**Deployment:** `netlify.toml` — build `node build-netlify.mjs`, publish `Front End`, pretty URLs, redirects for `/register` and `/Front End/*`. `vercel.json` — alternate config redirecting `/`, `/admin`, `/login`.

**Environment variables (names only):**
- Browser config is a committed JS object in `Front End/_backend/supabase-config.js` (`MatiSupabaseConfig` with `url`, `anonKey`/publishable key, `googleSignInEnabled`, `pylonModelUrl`, `emailConfirmationRedirect`). The anon/publishable key value is intentionally public-facing; **value not reproduced here**.
- Node scripts (`Back End/.env`, gitignored): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_USERNAME`, `ADMIN_DISPLAY_NAME`.

**Auth providers enabled:** Google OAuth (`signInWithOAuth({provider:"google"})`, `googleSignInEnabled: true`) and email/password (register/login/username-login, password reset, plus supplementary SHA-256 digest stored via `set_password_digest` RPC — see `Back End/lib/password-hash.mjs`).

---

## 6. Testing and Quality

- **Unit tests:** NONE FOUND (no `*.test.*`/`*.spec.*`, no test dirs).
- **Integration/E2E tests:** NONE FOUND (no Cypress/Playwright/Jest configs).
- **Linters:** NONE FOUND (no ESLint/Prettier config).
- **CI/CD:** NONE FOUND (no `.github/workflows`, no Netlify plugins).
- **Manual utilities only:** `Back End/scripts/test-supabase.mjs` (connection check), `check-admin-login.mjs`, seed/migration scripts (`seed-built-heritage.mjs`, `seed-gallery-heritage.mjs`, `create-admin.mjs`, `generate-*-seed-sql.mjs`, `generate-bootstrap-rpc.mjs`), plus root check scripts `check-*.js`. npm scripts: root `build:css`, `netlify:prepare`; backend `supabase:test|seed|link|push|create-admin` etc.

---

## 7. Manuscript Claim Verification

| # | Claim | Verdict | Evidence |
|---|---|---|---|
| 1 | "There are two actors: Player and City Tourism Personnel." | **CONTRADICTED** | The code distinguishes **three** access levels: unauthenticated Visitor (public pages, public leaderboard, anonymous analytics), Player (`role='user'`), and Admin (`role='admin'`). "City Tourism Personnel" is UI text only, not a role. See §1. |
| 2 | Player can register, log in, view locations, heritage info, leaderboard, play 2D games, view gallery, view 3D models, log out. | **CONFIRMED** | `userregistration.html`/`supabase-auth.js register()`; `login.html`/`login()`; `map.html`, gallery pages, `3dexplore.html`, `leaderboard.html` all public; games gated but available to logged-in players (`game-auth-gate.js`); logout in header/`auth.js logout()`. |
| 3 | City Tourism Personnel can log in, add and update heritage records, generate reports, log out. | **CONFIRMED** | `admin-auth.js requireAdmin()`; `supabase-api.js upsertSite()` (insert+update); `admin-app.js` report generation + `exportCurrentReport()`; logout same as player. Bonus: delete/media/analytics also exist. |
| 4 | "Reports can be exported as CSV and cover heritage records, registered users, and leaderboard records." | **CONFIRMED** | `admin-app.js` `exportCurrentReport()` (~lines 7467–7539) builds `tourism_report_YYYY-MM-DD.csv` containing: report summary counts per heritage category (heritage records), USER REGISTRATION TREND, LEADERBOARD RECORDS (rank/username/points), REGISTERED USERS (username/email/date). Additionally `admin-lci-export.js`/`admin-store.js exportLciInventoryCsv()` export the Local Cultural Inventory as CSV (or XLSX via ExcelJS). |
| 5 | "Passwords are handled by Supabase Authentication, and RLS is enabled on the tables." | **CONFIRMED** (with nuance) | Auth = Supabase Auth (`supabase-auth.js` register/login/reset/OAuth). RLS enabled on all 8 public tables (`alter table ... enable row level security` in migrations). Nuance: `profiles` also stores `password_salt` + `password_hash_sha256` via `set_password_digest` RPC (`20260709120000`, `Back End/lib/password-hash.mjs`) as a supplementary digest — actual credential verification still goes through Supabase Auth. |
| 6 | "Realtime is used somewhere in the app (where?)." | **CONFIRMED** | `Front End/js/utils/heritage/heritage-realtime.js` opens Supabase Realtime channel `mati-heritage-live` subscribing to `postgres_changes` on `heritage_sites`, `heritage_media`, `leaderboard_entries`, `site_analytics` (lines 89–110); publications added in `20260708150000`, `20260708140000`, `20260709140000`. Also uses `BroadcastChannel("mati-heritage-catalog")` + localStorage bump for cross-tab sync (lines 144–210). Consumers refresh catalog/leaderboard/analytics on events. |
| 7 | "Admin features exist for deleting heritage records or managing users (if yes, list them; missing from my diagram)." | **PARTIAL — delete YES, user management NOT FOUND** | Delete heritage: `supabase-api.js softDeleteSite()` (site delete / `is_deleted`) and `softDeleteMedia()`; RLS delete policies exist. Media delete/reorder also present. **Managing users: NOT FOUND** — reports display registered users read-only; no user edit/delete/role-change UI or RPC was found in `Front End/`. Role changes require DB/script access (`create-admin.mjs`). |

### Additional notes for the manuscript

- `wordscramble.html` loads `game-auth-gate.js` but is absent from `GAME_PATHS` in `game-auth-gate.js` lines 8–14 — direct-URL gating for this one game is **UNSURE** (navigation-click interception may still cover it via `isGameHref`).
- `update_player_profile` RPC exists in DB but no frontend `.rpc()` caller was found — **UNSURE** how profile username/display-name updates are persisted (possibly direct `profiles` UPDATE under `profiles_update_own`, or an unlocated call path).
- `visitor_sessions` has RLS enabled with zero policies — intentional deny-all for direct access; all access flows through security-definer RPCs.
- Live Supabase data may still hold stale coordinates for Waniban/Oak/Pujada sites; the frontend applies `HERITAGE_COORDINATE_OVERRIDES` in `heritage-map-sites.js` / `heritage-data.js` client-side — overrides do not write back to the DB.
