# The Last LAN Party

A nostalgic, beginner-friendly networking puzzle about getting the old crew back online. This repository currently contains the infrastructure starter, not the game.

## Supabase setup

Use a dedicated Supabase project. Run the SQL migration in `supabase/migrations/` in that project's SQL Editor. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key when wiring up the frontend. Do not use a secret or service-role key in the client.

The `leaderboard` table is for demo scores only. Visitors can read scores and submit a nickname (1–20 ASCII letters, digits, underscores or hyphens) and an integer score (0–100). They cannot update or delete rows, or set the ID or timestamp. Scores are unverified and the endpoint is not spam-proof. Do not submit personal information.

### Test the database policies

From the repository root, run `bash scripts/test-leaderboard.sh`. This requires local PostgreSQL server binaries (`initdb`, `pg_ctl`) and the `psql` client. It starts an isolated temporary instance with no TCP listener and never connects to a hosted database.
