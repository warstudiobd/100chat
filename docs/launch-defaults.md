# Lol launch defaults

The user approved proceeding with sensible defaults for the first release.

- **Clients:** Android app plus responsive web/PWA. The current Vite site remains the clickable design prototype; the shippable Android client will be built with a native-capable stack (recommended Expo/React Native) and share backend contracts with the PWA/admin site.
- **Launch market:** Bangladesh first; add other countries after billing, translations, and moderation are verified.
- **Locales:** English default, Bangla (Bangladesh), Hindi (India), Urdu (Pakistan), Filipino (Philippines), Dari and Pashto (Afghanistan), and Arabic. Urdu, Dari, Pashto, and Arabic use RTL layout. The prototype has a locale selector and starter translations; copy still needs human review before launch.
- **Voice:** Agora RTC. Do not commit the App Certificate or tokens; mint short-lived RTC tokens on the trusted server.
- **Backend direction:** Supabase Postgres/Auth/Storage for durable accounts/catalog/files, with a trusted server/edge function for coin ledger mutations and provider webhooks. Redis or another realtime cache can be added when room traffic requires it.
- **Payments:** Test mode until Play Console products and server receipt validation are configured. Android coin packs use Play Billing by default. The web PayWise adapter stays disabled until the exact provider, merchant account, countries, and webhook requirements are confirmed. Do not add external checkout prompts to the Play-distributed Android app unless the app is enrolled in a permitted Google Play billing program.
- **Coin conversion:** 8,000 coins = **US$1.00** reference price.
- **Starter coin packs:** 8,000 coins / US$1.00; 40,000 / US$5.00; 80,000 / US$10.00; 200,000 / US$25.00; 400,000 / US$50.00. This is a straight proportional rate with no bulk bonus. Configure these as managed products in Play Console. Prices shown to customers must come from the store's localized product-price data; do not hard-code USD amounts into the Android or web purchase UI. Local market pricing and taxes may change the final customer-facing amount.
- **Cash-out:** Off for the first release. Add withdrawals only after business, identity verification, fraud, tax, and local payout requirements are settled.

## Before real purchases

1. Create Play Console managed products for the five coin SKUs.
2. Implement Play purchase verification on the server; only verified, idempotent purchase events may credit a wallet.
3. Decide PayWise after providing its exact company/product URL and merchant market. Process web callbacks server-side and reconcile them into the immutable ledger.
4. Configure Agora, Supabase, and Play credentials only in private server/environment settings. Never place certificates or service-role secrets in browser code or chat.
