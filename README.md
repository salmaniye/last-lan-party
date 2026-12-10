# The Last LAN Party

A browser campaign about getting the old Minecraft crew back online. Repair a laptop’s IPv4 subnet, match OSPF area IDs, and choose the route with the lowest total cost. Then open a Hamachi-inspired buddy list: ping the host, join by virtual IP, and reroute around a failed attic link. The 15-second boss rush is optional; timing out costs a fuse and, if you have another fuse left, you can retry untimed. The network is simulated and neither Minecraft nor Hamachi is required.

Each run generates new addresses, OSPF area IDs, and route costs. You have three fuses shared across the campaign; an incorrect choice burns one, and the third ends the run. Hints cost 25 chapter points once per chapter but do not burn a fuse. Your final score is the rounded average (out of 100). Roll a new run after winning or losing; share the URL with its `seed` to let someone try the same network from the start.

## Play locally

Use Node 22.12+ (or Node 24), then run `npm ci` and `npm run dev`. `npm test` checks the puzzle, `npm run build` produces the static site in `dist/`, and `npm run preview` serves that build locally.

## Optional Supabase guest book

Use a dedicated personal Supabase project. Run the SQL migration in `supabase/migrations/` in that project's SQL Editor. Copy `.env.example` to `.env.local` and set the project URL and publishable key, then restart dev or rebuild. Do not use a secret or service-role key in the client. Without configuration, the game hides the guest book and remains playable.

The `leaderboard` table is for demo scores only. Visitors can read scores and submit a nickname (1–20 ASCII letters, digits, underscores or hyphens) and an integer score (0–100). They cannot update or delete rows, or set the ID or timestamp. Scores are unverified and the endpoint is not spam-proof. Do not submit personal information.

### Test the database policies

From the repository root, run `bash scripts/test-leaderboard.sh`. This requires local PostgreSQL server binaries (`initdb`, `pg_ctl`) and the `psql` client. It starts an isolated temporary instance with no TCP listener and never connects to a hosted database.
