# Architecture

The Next.js App Router serves a Bengali-first sample lobby and a prototype JSON API. Public catalogue and jackpot data are static samples in `src/lib/data.ts`; they do not read Supabase. The game page is a placeholder, not a provider integration. No money movement, wagering or RNG exists.

Development auth uses a single-process in-memory store with sample credentials; it is disabled outside development. The optional Supabase Auth branch is experimental: it uses synthetic email addresses, returns placeholder wallet values, does not implement favorites, and has not been tested against a real project. It is not ready for real credentials. `supabase/schema.sql` is a draft and is not automatically applied.

Vercel and Drive are potential deployment and asset sources, not configured integrations. The original service's API contract was unavailable and the endpoints are illustrative only. See the README for production prerequisites.
