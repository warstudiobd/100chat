# F111-inspired lobby prototype

An internal Next.js prototype based on the observable Bengali lobby at the provided CloudFront URL. The real backend was not accessible: the API paths and response shapes here are **invented for this prototype, not a verified clone or compatible API**. Game names, providers, RTP values, jackpot records and balances are sample data, not verified facts. No actual games, deposits, withdrawals, payments or wagering are implemented.

## Run locally

Node 20.9+ is required.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. In development, sign in with `demo` / `demo1234`. Demo accounts and favorites are stored in memory, disappear on restart and only work in a single process. Never use real credentials or personal data. Demo auth is disabled outside development. `npm run build` and `npm run typecheck` verify the application.

## Integrations and limitations

- The lobby and catalogue endpoints always use bundled samples (`src/lib/data.ts`), even if Supabase is configured. The SQL in `supabase/` is a starting schema, not applied to any project. It is not a financial ledger.
- Supabase authentication is experimental and unverified. The username is mapped to a synthetic `@f111.local` email; normal email confirmation will not work with this approach. Wallet values are placeholders and Supabase favorites are not implemented. This is not a production authentication setup.
- Google Drive is not wired to the UI; no suitable F111-named assets were found in the connected Drive. URLs and assets must be supplied and licensed by the operator.
- The connected Vercel and Supabase accounts contain existing projects, but no destination was designated. No deployment, migration, or changes to those projects were made.
- Optional branding/social/download environment values are in `.env.example`; no default outbound links are enabled.
- The sample API is documented in `docs/API.md`. It must not be assumed to represent the original service.

## Before any production use

This is **not production-ready** and must not handle real users or money. Integrate and independently audit licensed game providers/RNG, secure authentication and session management, transactional ledger, payments and webhooks, KYC/age verification, jurisdiction and responsible-gambling controls, audit logging, rate limits, and security. Review all assets, game/provider data and legal requirements with the operator.
