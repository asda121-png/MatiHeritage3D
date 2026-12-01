# Prompt for Windsurf (read-only analysis of the Mati Heritage 3D codebase)

You are analyzing the Mati Heritage 3D web application (HTML/CSS/JavaScript, Tailwind CSS, Leaflet, Google model-viewer, Supabase, Netlify) for a capstone manuscript. **Do not modify any code.** Read the repository (source files, `supabase/` folder, SQL migrations, generated types, `package.json`, CDN script tags, `netlify.toml`) and write everything to a new file `docs/capstone-analysis.md`.

**Rules:** Report only what the code actually implements. For every item, give evidence (file path + function, route, or SQL statement). If something is missing or uncertain, write "NOT FOUND" or "UNSURE". Do not invent features, tables, or columns.

## 1. Actors and roles
- How is the user role decided (auth user metadata, a `profiles`/`users` table, a `role` column, RLS policies, route guards)?
- What can each of these do: a visitor who is not logged in, a logged-in player, and City Tourism Personnel (admin)?
- Is the leaderboard viewable without login? Do games work without login? Is a score saved only when logged in?

## 2. Use case inventory
Table: Actor | Use case | Evidence (file/function/route) | Login required? | Notes.
Then list any relationships that the code really supports:
- «include» (a use case that always calls another, e.g. saving a score after a game, checking login before an admin action)
- «extend» (optional behavior, e.g. Add/Update Heritage under Manage Heritage, Google Sign-In as an alternative login)
- generalization between actors, if any

Then write the use case diagram as **PlantUML** following UML rules: actors outside the system boundary, all use cases inside one boundary box named "Mati Heritage 3D", «include»/«extend» labels, and arrows pointing from the including/extending use case to the base use case.

## 3. Database (for the ERD and data dictionary)
For EVERY table in the `public` schema (and the `auth.users` link):
- **Data dictionary** as Markdown tables with columns: Table | Field | Data type | Size/length | Description | Constraints (PK, FK, NOT NULL, UNIQUE, DEFAULT, CHECK).
- List enums, indexes, triggers, database functions, and RLS policies per table (who can select/insert/update/delete).
- List Supabase Storage buckets and what is stored in each.
- Write an **ERD in Mermaid `erDiagram`** syntax with all relationships and cardinalities (1:1, 1:N, M:N), marking PK/FK.

## 4. Pages and navigation (for the UX sitemap)
- Hierarchical outline of every page/route/file, the navigation menu, the footer links, and which pages link to which (for example Map -> View Details -> 3D Explore or Gallery).
- Which pages need login, and which are admin-only (name the real admin pages and their features).
- The five 2D games: exact names and file locations.

## 5. Tech stack and versions
Exact versions of every library (Tailwind, Leaflet, model-viewer, Supabase JS client, etc.), the build/deploy setup (Netlify settings, environment variables by name only, never their values), and the authentication providers enabled.

## 6. Testing and quality
Existing unit, integration, or end-to-end tests, test scripts, linters, and CI configuration. If none exist, write "NONE FOUND".

## 7. Check my manuscript claims
Say CONFIRMED / CONTRADICTED / NOT FOUND for each, with evidence:
1. There are two actors: Player and City Tourism Personnel.
2. A Player can register, log in, view locations, view heritage information, view the leaderboard, play 2D games, view the gallery, view 3D models, and log out.
3. City Tourism Personnel can log in, add and update heritage records, generate reports, and log out.
4. Reports can be exported as CSV and cover heritage records, registered users, and leaderboard records.
5. Passwords are handled by Supabase Authentication, and RLS is enabled on the tables.
6. Realtime is used somewhere in the app (where?).
7. Admin features exist for deleting heritage records or managing users (if yes, list them; they are missing from my diagram).

Do not paste secrets, keys, or `.env` values anywhere in the output.
