# The Last LAN Party

A one-screen networking puzzle about finding an old Minecraft world and getting your cousin back online. The IP addresses are fictional and the artwork is original. No Minecraft installation is required.

## Play locally

Use Node 22.12+ (or Node 24), then run `npm ci` and `npm run dev`. `npm test` checks the puzzle, `npm run build` produces the static site in `dist/`, and `npm run preview` serves that build locally.

## Optional Supabase guest book

Use a dedicated personal Supabase project. Run the SQL migration in `supabase/migrations/` in that project's SQL Editor. Copy `.env.example` to `.env.local` and set the project URL and publishable key, then restart dev or rebuild. Do not use a secret or service-role key in the client. Without configuration, the game hides the guest book and remains playable.

The `leaderboard` table is for demo scores only. Visitors can read scores and submit a nickname (1–20 ASCII letters, digits, underscores or hyphens) and an integer score (0–100). They cannot update or delete rows, or set the ID or timestamp. Scores are unverified and the endpoint is not spam-proof. Do not submit personal information.

### Test the database policies

From the repository root, run `bash scripts/test-leaderboard.sh`. This requires local PostgreSQL server binaries (`initdb`, `pg_ctl`) and the `psql` client. It starts an isolated temporary instance with no TCP listener and never connects to a hosted database.
