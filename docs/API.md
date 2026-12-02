# Prototype API

These endpoints are illustrative; the original service's backend and contract were not identified. Responses normally use `{ "code": 0, "message": "success", "data": ... }`; failures use a nonzero code and an HTTP error status.

- `GET /api/web/home/config`: sample lobby configuration, categories and jackpot records.
- `GET /api/web/category`: sample categories.
- `GET /api/web/game/list?category=slots&search=&page=1&pageSize=20`: sample games, with pagination metadata at the top level. pageSize is 1–60. `recent` and `favorite` are not personalized by this public endpoint.
- `GET /api/web/game/jackpot`: sample jackpot records.
- `POST /api/user/register` and `POST /api/user/login`: JSON `{ "username": "demo", "password": "demo1234" }`. On success `data` is `{ user, token }` and `token` is also at the top level. Local demo mode works only under `npm run dev` and retains state only in one process.
- `GET /api/user/info` and `GET /api/user/wallet`: bearer token required. Wallets are samples only.
- `POST /api/user/favorite`: bearer token and JSON `{ "gameId": "flyx" }`; local demo mode only. Supabase returns 501.

Supabase Auth support is incomplete and untested; its synthetic email identities require a different signup/confirmation design. It does not hydrate wallet or favorite rows. No transaction or real-money endpoints exist.
