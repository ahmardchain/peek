<p align="center"><img src="app/assets/images/icon.png" alt="Peek logo" width="120"></p>

# Peek

**Check and buy any Solana token without leaving the chat: swipe from the edge of your Seeker.**

**Get it:** [latest APK](https://github.com/ahmardchain/peek/releases/latest) for Android, Seeker or an emulator with the Fake Wallet.

**Watch it:** [2-minute demo (2:53)](https://x.com/Ahmardchain/status/2132652405707706812/video/1)

**Website:** [trypeek.site](https://trypeek.site)

**Judges:** start with the [2-minute tour](#judges-2-minute-tour)

> **Track:** [Long Tail: Seeker Mobile Apps with Coingecko Data](https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data) · CoinGecko × Superteam Long Tail hackathon

## The problem

On your phone, crypto happens inside other apps. A token address drops in a Telegram group, an X thread or a WhatsApp chat, and you have seconds to decide.

- **Every check means another app.** To see your portfolio you open your wallet. To see your watchlist you open a tracker. To find out whether a token is real you copy the address, open an explorer, paste, read, then switch back. By then the moment is gone.
- **Copycats look exactly like the real token.** Scammers launch tokens with the same name and the same ticker as the real one. In a chat, a fake $SKR and the real $SKR look identical. If you don't check, you can buy the fake.
- **Checking properly is hard.** Telling them apart means comparing liquidity, pool age, whether the token is listed on CoinGecko, and whether the mint and freeze authority are renounced. Nobody does that on a phone, mid-conversation.

## Peek is the solution

Peek is a native Android app for the Solana Seeker. A thin handle sits on the edge of your screen inside any app (Telegram, X, WhatsApp, your wallet). Swipe it and a panel slides out with your portfolio (what your holdings are worth, what moved them today with a 24h price line, realised and unrealised PnL, recent trades), your watchlist (SKR pinned first), a paste box that tells you in one tap whether a token is the real one or a copycat, and Buy buttons that open your own wallet to sign a real Jupiter swap on mainnet. The app's Home screen shows the same portfolio summary (PnL, your five biggest tokens, what moved them with price lines), and its Portfolio screen lists every holding.

Built for the CoinGecko × Superteam Long Tail hackathon, track **Long Tail: Seeker Mobile Apps with Coingecko Data**. Scaffolded from Solana Mobile's official `expo-kit-minimal` template (`npx solana-mobile@latest create`). The APK is release-signed with its own key, and a Solana dApp Store listing is next.

---

### Using the panel

- **Paste a whole message.** You don't need to trim it to the address: Peek pulls the Solana address out of whatever you paste. If there isn't one, it says "No Solana token address found."
- **Move and close it.** Drag the handle up or down the edge to place it, and swipe it to open the panel. Close the panel by swiping it back toward the edge, tapping outside it, pressing back, or tapping **Close**.
- **Only real activity.** Home lists your **Recent checks** with their verdicts. The **Activity** list holds only real, signed trades, each linked to Solscan. When there are none, it says "No buys yet."

## Judge's 2-minute tour

**Demo video (2:53):** [watch on X](https://x.com/Ahmardchain/status/2132652405707706812/video/1). A real screen recording on a Samsung Android phone: wallet connect and sign-in, the edge panel over X, a copycat $SKR caught, the real one checked, a real $1 SKR buy on mainnet signed in Solflare, the portfolio in the panel, and a JUP check.

**APK:** [peek-1.0.2.apk](https://github.com/ahmardchain/peek/releases/download/v1.0.2/peek-1.0.2.apk), from the [v1.0.2 release](https://github.com/ahmardchain/peek/releases/tag/v1.0.2), which adds an animated loading screen at launch. Release-signed; on a phone with an older debug build of Peek, uninstall that first.

With **Fake Wallet** (no funds needed):

1. Install the APK and open Peek.
2. Tap **Connect wallet and sign in**. Approve the connection in Fake Wallet, then sign the "Sign in to Peek" message. This is the Mobile Wallet Adapter connect-and-sign flow; the signature is verified on the device.
3. Tap **Allow "Display over other apps"**, enable Peek, come back, turn on the edge. Open any app and swipe left from the right edge (or tap the handle).
4. Paste the real token below and see **Real**. Paste the copycat and see **Copycat** with "The real $SKR is SKRb…ZhW3" and a **Check the real one** button.
5. Tap **Buy $1**. Peek opens, checks the guardrails, and asks Jupiter for a quote. Fake Wallet has no mainnet funds, so the quote's simulation fails and Peek says so instead of sending anything.

> Buying needs a funded mainnet wallet.

With a real wallet (Seed Vault, Phantom, Solflare) holding at least $2 of SOL, the full buy works.

**Test addresses**

| | Address | Checked |
|---|---|---|
| Real: SKR | `SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3` | 2026-12-14, shows Real (listed on CoinGecko) |
| Copycat: $SKR | `2Q1vCwW9hN2bcC8a8d4qhZgMyegMgZHPm2E6ivQpeyo2` | 2026-12-14, shows Copycat (unlisted, uses the SKR name) |
| Real: JUP | `JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN` | 2026-12-14, shows Real |

---

## Screenshots

Real screenshots from an Android phone (Samsung), with live data.

| Portfolio over X | Copycat verdict | Real verdict | Token page |
|---|---|---|---|
| ![Peek panel over X showing portfolio, PnL, movers and watchlist](docs/screenshots/portfolio-over-x.png) | ![Peek flags a copycat $SKR and points to the real one](docs/screenshots/copycat-verdict.png) | ![Peek shows $JUP as Real with buy buttons](docs/screenshots/real-verdict.png) | ![Peek token page for SKR with reasons, same-name tokens and top pools](docs/screenshots/token-page.png) |

## Judging criteria, and how Peek meets them

| Criterion | How Peek meets it | Where to look |
|---|---|---|
| **Usefulness** | Checking a token, your portfolio or your watchlist usually means leaving the app you're in, and copycats copy the real token's name and ticker. Peek is an edge panel you swipe in over any app (X, Telegram, WhatsApp). Paste an address and get **Real** or **Copycat** in one tap. If it's a copycat, Peek points you to the real token. You can then buy the real one, and see your portfolio, PnL, what moved today and your watchlist, all without switching apps. | Demo video; [`app/modules/peek-edge`](app/modules/peek-edge) (native panel) |
| **CoinGecko data at work** | **CoinGecko is the core of Peek, not an add-on.** Without it the panel has nothing to show. Every verdict, price, chart and portfolio number comes from the CoinGecko API, called from Peek's server so no key ships in the APK, and every panel says "Data by CoinGecko". Copycat detection uses `/onchain/search/pools` to find every Solana token sharing the name or ticker, plus token data with `top_pools` and `/info` (liquidity, pool age, listing, mint and freeze authority, holders). The portfolio uses the wallet balances, PnL and trades endpoints, and "what moved today" uses OHLCV. If a call fails, the app says so; it never fills in a number. | [How CoinGecko API is used](#how-coingecko-api-is-used); [`server/src/coingecko.ts`](server/src/coingecko.ts), [`server/src/portfolio.ts`](server/src/portfolio.ts), [`app/src/verdict/verdict.ts`](app/src/verdict/verdict.ts) |
| **Execution** | A release-signed APK on GitHub. Judges install it, connect and sign in with Mobile Wallet Adapter (Fake Wallet works), turn on the edge and check the test addresses above. A native Kotlin overlay service draws the panel. Server, app and native code have unit tests, and CI builds and signs the APK. | [Judge's 2-minute tour](#judges-2-minute-tour); [`server/test`](server/test), [`app/src/buy/guardrails.test.ts`](app/src/buy/guardrails.test.ts) |
| **Solana integration** | Mobile Wallet Adapter for connect, sign-in (one `signMessages`, verified on the device) and buying. Buys are Jupiter swaps that the user's own wallet signs and sends; Peek never holds keys. Guardrails are checked before the wallet opens: a per-trade cap ($5 by default, adjustable up to $50) and slippage you set. The demo shows a real $1 SKR buy on mainnet ([transaction on Solscan](https://solscan.io/tx/4Ygm8pNBmtFcHz1JJN4aqKQaPgYz41zF1BSMaRBRrb95Y23v3EhonpH6NEFYU5omrMYLbvVHM9p8cVwaxjJvXnzb), also in [`docs/EVIDENCE.md`](docs/EVIDENCE.md)). | [How Solana Mobile is used](#how-solana-mobile-is-used); [`app/src/wallet/mwa.ts`](app/src/wallet/mwa.ts), [`app/src/buy/guardrails.ts`](app/src/buy/guardrails.ts) |
| **Design and demo** | A dark, quiet panel built for one-handed use, with an animated launch screen (v1.0.2). The 2:53 demo starts with the problem, then shows the whole flow in a real screen recording: connect, edge panel, copycat caught, real token checked, real buy signed, portfolio, JUP check, token details. | [Demo video](https://x.com/Ahmardchain/status/2132652405707706812/video/1); [Screenshots](#screenshots) |
| **Only makes sense on a phone** (track brief) | Peek is an overlay across other apps: a native Kotlin service draws an edge panel over X, Telegram or WhatsApp, opened with an edge swipe. You paste addresses from mobile chats, and the wallet that signs is an app on the same phone (Seed Vault on Seeker) through Mobile Wallet Adapter. A web app or a desktop app can't do any of this. | [Why it only makes sense on a phone](#why-it-only-makes-sense-on-a-phone); [`app/modules/peek-edge`](app/modules/peek-edge) |
| **Bonus: Seeker features and dApp Store readiness** | **SKR** is pinned first in the watchlist and panel, with one-tap **Stack SKR $1** and **Stack SKR $5**. After sign-in, Peek checks for a **Seeker Genesis Token** and shows a "Seeker verified" badge, and shows the wallet's **.skr name**. On a Seeker, Peek connects to **Seed Vault** through Seeker Connect (see [Not built yet](#not-built-yet)). The APK is release-signed with its own key (`app.peek.edge`), and a Solana dApp Store listing is next (see [What's next](#whats-next)). | [`app/src/seeker/badge.tsx`](app/src/seeker/badge.tsx), [`app/src/wallet/session.ts`](app/src/wallet/session.ts), [`server/src/wallet.ts`](server/src/wallet.ts), [`app/src/screens/watchlist.tsx`](app/src/screens/watchlist.tsx) |

## Requirements checklist

Each line is checked against this repo, the release and the demo.

**What to submit**
- [x] Public GitHub repo: [ahmardchain/peek](https://github.com/ahmardchain/peek)
- [x] Installable APK linked from the README: [peek-1.0.2.apk](https://github.com/ahmardchain/peek/releases/download/v1.0.2/peek-1.0.2.apk) (GitHub release, release-signed)
- [x] Demo video under 3 minutes, public link, wallet flow on an Android device: [2:53 on X](https://x.com/Ahmardchain/status/2132652405707706812/video/1), recorded on a Samsung phone with Solflare
- [x] Setup steps and `.env.example` files with no real keys: [Setup](#setup), [`server/.env.example`](server/.env.example), [`app/.env.example`](app/.env.example)
- [x] "How CoinGecko API is used" section: [here](#how-coingecko-api-is-used)
- [x] "How Solana Mobile is used" section: [here](#how-solana-mobile-is-used)
- [x] Two to four screenshots: [four real screenshots](#screenshots)
- [x] New project built during the hackathon: first commit 2026-12-13
- [x] CoinGecko data attributed wherever it is shown: "Data by CoinGecko", linked to coingecko.com, in the app ([`app/src/ui/components.tsx`](app/src/ui/components.tsx)) and the edge panel ([`EdgePanelView.kt`](app/modules/peek-edge/android/src/main/java/app/peek/edge/module/EdgePanelView.kt))

**Build requirements**
- [x] Started from an official Solana Mobile template (`expo-kit-minimal`, scaffolded with `npx solana-mobile@latest create`)
- [x] Native Android app: Expo / React Native plus a native Kotlin edge service ([`app/modules/peek-edge`](app/modules/peek-edge)). Not a web app, PWA or wrapper
- [x] Working wallet flow through Mobile Wallet Adapter and Seeker Connect: connect, sign-in, sign-and-send ([How Solana Mobile is used](#how-solana-mobile-is-used))
- [x] CoinGecko API at the core: verdicts, portfolio, PnL, movers, watchlist and token pages all come from it ([How CoinGecko API is used](#how-coingecko-api-is-used))
- [x] API keys kept out of the APK: CoinGecko and Jupiter are called only from the Peek API on Vercel ([`server/`](server/)); no key is committed
- [x] Deployed on mainnet: real buy confirmed on-chain ([Solscan](https://solscan.io/tx/4Ygm8pNBmtFcHz1JJN4aqKQaPgYz41zF1BSMaRBRrb95Y23v3EhonpH6NEFYU5omrMYLbvVHM9p8cVwaxjJvXnzb), [`docs/EVIDENCE.md`](docs/EVIDENCE.md))

**Bonus**
- [x] Seeker-specific features: SKR pinned and buyable (and usable to pay), Seeker Genesis Token check ("Seeker verified"), .skr names
- [x] The APK is release-signed with its own key (`app.peek.edge`), and a Solana dApp Store listing is next

## How CoinGecko API is used

CoinGecko on-chain data decides every verdict and powers every price in Peek. All calls go through the Peek API (`server/`, a Vercel Function), which holds the key. The app and the native panel never call CoinGecko directly.

| API route | CoinGecko endpoint | What it decides |
|---|---|---|
| `GET /check/:mint` | `/onchain/networks/solana/tokens/{mint}?include=top_pools` | Price, decimals, total liquidity, whether it is **listed on CoinGecko** (`coingecko_coin_id`), top pools with reserve, `pool_created_at` and 24h trades |
| | `/onchain/networks/solana/tokens/{mint}/info` | Mint authority, freeze authority, holders |
| | `/onchain/search/pools?query={symbol}&network=solana&include=base_token` | **Copycats**: every Solana token sharing the name or symbol, its liquidity, and whether it is listed |
| `GET /portfolio/:wallet` | `/onchain/wallets/{wallet}/balances?networks=solana` | What each holding is worth (balance, price, value, 24h change) and the wallet's total. The 24h $ move per holding is worked out from its value and 24h % change, so it covers price moves only |
| | `/onchain/wallets/{wallet}/pnl?networks=solana` | Realised and unrealised PnL, in total and per token, and average buy price |
| | `/onchain/networks/solana/wallets/{wallet}/trades` | The wallet's recent buys and sells, each linked to Solscan; trades CoinGecko marks anomalous are skipped |
| | `/onchain/networks/solana/tokens/{mint}/ohlcv/hour?aggregate=1&limit=24` | A 24h price line (hourly closes) for the three holdings that moved the wallet most today (stablecoins like USDC are left out) |
| `GET /watch?mints=` | `/onchain/simple/networks/solana/token_price/{mints}?include_24hr_price_change=true&include_total_reserve_in_usd=true` | Watchlist price, 24h change and liquidity, in one call |

The API uses `pro-api.coingecko.com` with `x-cg-pro-api-key` when `COINGECKO_PLAN=pro` (Analyst and above), otherwise `api.coingecko.com` with `x-cg-demo-api-key`. The four wallet endpoints and token OHLCV need the Analyst plan or higher; on a lower plan the panel and the Portfolio screen say so instead of showing a portfolio. Responses are cached on Vercel's CDN for 20–60 seconds (`s-maxage`). If an endpoint fails or the plan does not cover it, the result lists it under `missing` and the verdict says exactly what is missing; nothing is filled in. If CoinGecko rate-limits the API (HTTP 429), the app and the panel show "Too many requests. Try again in a minute." instead of a number.

"Data by CoinGecko", linked to coingecko.com, is shown on every screen and on the panel.

### Verdicts

The verdict logic is one pure function, [`app/src/verdict/verdict.ts`](app/src/verdict/verdict.ts), unit-tested in [`verdict.test.ts`](app/src/verdict/verdict.test.ts). The API runs the same function (bundled in at build time) so the native panel and the app always agree. Thresholds live in [`thresholds.ts`](app/src/verdict/thresholds.ts):

| Verdict | Rule |
|---|---|
| **Copycat** | Not listed on CoinGecko, and another Solana token with the same symbol or name is listed, or has more than 10× its liquidity |
| **Real** | Listed on CoinGecko and at least $100k of liquidity |
| **Risky** | Two or more of: liquidity under $10k; top pool under 24 hours old; mint authority not renounced; freeze authority set; under 50 trades in the top pool in 24h |
| **Unknown** | None of the above, with the reason (for example "Not listed on CoinGecko", or which data is missing) |

Precedence is Copycat, Real, Risky, Unknown. For a Real token, mint and freeze authority are shown as notes (USDC has both).

---

## How Solana Mobile is used

- **Mobile Wallet Adapter.** On a Seeker, through Seeker Connect (`@solana-mobile/seeker-connect-react-native`, from the official `expo-kit-minimal` template) to the Seeker's own wallet. On any other Android phone, Seeker Connect reports no certified wallet and Peek uses the standard MWA protocol (`@solana-mobile/mobile-wallet-adapter-protocol`) to reach Phantom, Solflare, Fake Wallet or any MWA wallet (`components/seeker-wallet-provider.tsx`, `src/wallet/mwa.ts`).
  - `authorize`: connect, in onboarding and before buying.
  - `signMessages`: "Sign in to Peek". Peek verifies the Ed25519 signature on the device before marking the wallet signed in ([`app/src/wallet/session.ts`](app/src/wallet/session.ts)).
  - `signAndSendTransactions`: every buy. Peek passes the transaction bytes to the wallet unchanged, and the wallet signs **and sends** it ([`components/seeker-wallet-provider.tsx`](app/components/seeker-wallet-provider.tsx), `signAndSendRaw`).
- **Plain wallet errors** ([`app/src/wallet/errors.ts`](app/src/wallet/errors.ts)). With no MWA wallet installed: "No Solana wallet found. Install one that supports Mobile Wallet Adapter, such as Phantom or Solflare." If you decline in the wallet: "You declined in the wallet. Nothing was sent."
- **Why sign-and-send instead of sign-only:** `signAndSendTransactions` is the mandatory MWA method and sign-only is deprecated. The wallet stays in control of what reaches the network, and Peek never handles a signed transaction.
- **Seeker Genesis Token:** `@solana-mobile/skr-genesis-token` (`hasSeekerGenesisToken`, which verifies group membership in `GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te`) runs in the Peek API on mainnet. Together with the sign-in signature, a wallet that holds one shows **Seeker verified**.
- **.skr names:** `@solana-mobile/skr-domain` (`getPrimarySkrDomain`, then `getSkrDomains`, which uses `getProgramAccounts` and so runs in the Peek API). A primary name replaces the address; a non-primary name is shown next to the short address, as Solana Mobile's docs advise.
- **SKR:** pinned first in the watchlist and the panel (mint `SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`, checked against Solana Mobile's SKR docs and CoinGecko on 2026-12-13). **Stack SKR $1 / $5** buys it through the same guarded flow, and **SKR can be the token you pay with** in the buy sheet.

## Jupiter

Swaps use Jupiter **Swap API V2 `/swap/v2/build`** (the Router path), from the Peek API with `x-api-key`. Jupiter documents `/build` as the path for transactions you send yourself. `/order` transactions are landed by Jupiter's `/execute`, which would need sign-only, so Peek does not use them. The API assembles Jupiter's instructions and lookup tables into an unsigned v0 transaction, simulates it to set the compute-unit limit (1.2× the units used), and returns the bytes. If simulation fails (for example an unfunded wallet), the quote is shown with no transaction and the buy is blocked.

In the buy sheet you pick $1, $5, $10, $25 or $50, or type any amount (cents allowed) up to your cap. Slippage works the same way: 0.5%, 1%, 2% or 3%, or type your own up to 5%, for that buy only. The default comes from Settings, where you can also pick a preset or type your own (up to 5%).

**Guardrails, checked before the wallet opens** ([`app/src/buy/guardrails.ts`](app/src/buy/guardrails.ts)). Each is a hard block with the reason shown:

- the verdict is Copycat (only "Check the real one" is offered);
- the amount is over the per-trade cap ($5 by default, adjustable up to $50);
- price impact is above 3%;
- liquidity is under $10k, or unknown;
- the quote is older than 20 seconds (re-quote);
- the swap failed in simulation.

After the wallet sends, Peek polls `getSignatureStatuses` until the transaction is confirmed, fails, or its blockhash expires, then shows a Solscan link and the new token balance. Real buys are recorded locally for the Activity list. Mainnet only.

## Why it only makes sense on a phone

The whole product is an overlay across other apps. Tokens show up in chats on your phone, and Peek lives on the edge of that screen. You check, decide and sign with the wallet in your hand, without leaving the conversation.

None of this works on a desktop or as a web app:

- **An edge panel over other apps.** Peek draws a handle and a panel on top of X, Telegram or WhatsApp, using Android's "display over other apps" permission and a native Kotlin foreground service ([`PeekEdgeService.kt`](app/modules/peek-edge/android/src/main/java/app/peek/edge/module/PeekEdgeService.kt), [`EdgePanelView.kt`](app/modules/peek-edge/android/src/main/java/app/peek/edge/module/EdgePanelView.kt)). A browser tab or a PWA can't sit on top of another app.
- **A swipe from the screen edge.** You open the panel with an edge gesture ([`EdgeGesture.kt`](app/modules/peek-edge/android/src/main/java/app/peek/edge/module/EdgeGesture.kt)), one-handed, in the middle of a conversation. That's a phone habit, not a desktop one.
- **The clipboard is the input.** Addresses arrive in mobile chats, and you copy and paste them into the panel. Peek never reads the screen and needs no accessibility service: it only sees what you paste.
- **The wallet is on the phone.** Sign-in and buys go through Mobile Wallet Adapter to a wallet app on the same device: Seed Vault on Seeker, or Solflare, Phantom or Fake Wallet elsewhere. Keys never leave that wallet, and Peek never holds them.
- **Seeker identity.** The Seeker Genesis Token badge and .skr names tie the panel to the Seeker you're holding.

## Architecture

```
 Telegram / X / any app
 ┌────────────────────────┐
 │                    ▐   │  edge handle (TYPE_APPLICATION_OVERLAY)
 │   ┌───────────────┐    │
 │   │ Peek panel    │    │  native Kotlin Views: portfolio, watchlist, check
 │   └──────┬────────┘    │
 └──────────┼─────────────┘
            │ OkHttp                          peek://buy?mint=…&usd=5
            │                                        │
            ▼                                        ▼
 ┌──────────────────────┐   fetch    ┌─────────────────────────────┐
 │ Peek API             │◀──────────│ Peek app (Expo, React Native)│
 │ (Vercel Function)    │           │ onboarding, token, buy        │
 │ keys live here only  │           └──────────────┬──────────────┘
 └──┬────────┬───────┬──┘                          │ Mobile Wallet Adapter
    │        │       │                             ▼ (Seeker Connect)
 CoinGecko  Jupiter  Solana RPC              Seed Vault / any MWA wallet
 on-chain   /build   simulate, SGT, .skr,    signMessages,
 API                 allow-listed /rpc       signAndSendTransactions
```

**No key in the APK.** CoinGecko, Jupiter and RPC credentials exist only as Vercel environment variables. The API serves seven fixed routes (`/health`, `/check/:mint`, `/watch`, `/portfolio/:wallet`, `/wallet/:address`, `POST /swap`, `POST /rpc`). The panel's portfolio uses only the connected wallet's public address, which the app hands to the panel when you connect and clears when you disconnect. Inputs are validated, `/rpc` allows only read methods (`getSignatureStatuses`, `getBalance`, `getTokenAccountsByOwner`, `getBlockHeight`, `getLatestBlockhash`) and nothing is proxied by arbitrary path. Tests check that keys are never echoed.

**Permissions**

| Permission | Why |
|---|---|
| `SYSTEM_ALERT_WINDOW` | Draw the edge handle and panel over other apps |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_SPECIAL_USE` | Keep the edge alive while you use other apps, with an ongoing "Peek is on the edge" notification and a Stop action |
| `POST_NOTIFICATIONS` | Show that notification (Android 13+) |
| `INTERNET` | Reach the Peek API |
| `VIBRATE` | Haptic tick when the panel opens |

Peek has **no Accessibility service and never reads the screen**. It only sees what you paste or type into the panel.

## Setup

Requirements: Node 22+, Android SDK (compileSdk 36), a device or emulator, and a [Vercel](https://vercel.com) account for the API.

```bash
npm --prefix server install
cp server/.env.example server/.env.local       # fill in COINGECKO_API_KEY, JUPITER_API_KEY, SOLANA_RPC_URL
npm --prefix server run dev                    # bundles, then vercel dev on :3000
```

```bash
cd app
npm install
cp .env.example .env    # EXPO_PUBLIC_PEEK_API_URL=http://10.0.2.2:3000 for an emulator
npx expo run:android    # development build; Expo Go cannot load the native edge module
```

Deploy the API: create a Vercel project with **Root Directory `server`**, set Framework Preset to **Other**, keep "Include files outside the Root Directory" on (the build bundles in `app/src/verdict` and writes Vercel's Build Output API to `.vercel/output`), add the three variables from `server/.env.example`, and deploy. Add a rate-limit rule in Vercel Firewall for the project.

Release APK: the Android workflow builds it on every push to `app/`. With the `PEEK_KEYSTORE_BASE64` and `PEEK_KEYSTORE_PASSWORD` repository secrets set, `app/plugins/with-release-signing.js` signs it with Peek's own release key and the workflow checks the certificate; without them the APK is debug-signed and only fit for sideloading.

Tests: `npm test` at the repo root runs the API and app suites. Kotlin gesture tests: `cd app/android && ./gradlew :peek-edge:testDebugUnitTest` after a prebuild. Real test output is in [`docs/EVIDENCE.md`](docs/EVIDENCE.md), and the manual on-device checklist is [`docs/QA.md`](docs/QA.md).

## Limits, said honestly

- **No screen reading.** You paste the address; Peek does not see your chats.
- **Plan-dependent fields.** Mint/freeze authority and holders come from CoinGecko's token info endpoint. If the API plan does not return them, the verdict lists them as missing rather than guessing.
- **Portfolio needs CoinGecko's Analyst plan or higher** on the Peek API, and covers Solana only. The 24h $ move assumes the balance did not change during the day. Tokens whose pools hold under $1,000 are skipped, and a holding worth more than all the liquidity in its token's pools is shown as "Not counted" and left out of the total and the movers, since that price can't be realised.
- **Mainnet-only buys,** capped at $50 per trade. Buying needs a funded wallet; Fake Wallet can connect and sign but cannot buy.
- **Copycat detection depends on CoinGecko's index.** A token CoinGecko has not indexed shows "CoinGecko does not know this token."

## Not built yet

- **Testing on a real Seeker.** Everything was tested on a Samsung Android phone with Solflare. The Seeker path (Seeker Connect to Seed Vault) comes from Solana Mobile's official template but has not been tried on a physical Seeker.
- **Seeker Genesis Token and .skr names with a real wallet.** Both checks are built and run in the Peek API, but no test wallet held a Genesis Token or a .skr name, so "Seeker verified" and the name display have not been seen on a device.
- **dApp Store listing.** Peek is not on the Solana dApp Store yet. Install it from the [GitHub release](https://github.com/ahmardchain/peek/releases/tag/v1.0.2).
- **Sell, send, alerts and Peek Pro.** Planned, not started; see [What's next](#whats-next).

## What's next

Planned, not in this build:

- **Sell from the edge panel.** Sell any token in your portfolio back to SOL or USDC in one tap, with the same Jupiter quote and your own wallet's signature.
- **Send from the edge panel.** Send SOL, USDC or any token to an address or a .skr name without leaving the chat you're in, with the CoinGecko verdict shown before you confirm.
- **More customization.** Today you can put the handle on the left or right, drag it up or down the edge, change its size, and set your trade cap (up to $50), slippage and pay-with token. Next: choose and reorder panel sections, panel width and opacity, light and dark themes and accent colors, and your own quick-buy amounts.
- **Price and safety alerts.** Get notified when a watchlist token moves sharply, or when a token you hold loses liquidity or has its mint authority changed.
- **Auto-check.** When you copy a token address, Peek offers to check it right away. Still no screen reading: only what you copy.
- **Swap any pair**, not just SOL or USDC into a token, with clear limits.
- **Seeker-first rewards.** Extra features for Seeker Genesis Token holders, and SKR staking info in the panel.
- **Peek Pro is coming 👀** A Pro subscription for power users, paid in SKR with your Seeker wallet, signed through Mobile Wallet Adapter like every other Peek transaction.
- **dApp Store listing.** Publish Peek on the Solana dApp Store.

## Safety

Peek handles real money and runs next to other apps, so it is built to fail safe.

**The edge panel window can't read or control other apps.** It needs Android's "Display over other apps" permission (`SYSTEM_ALERT_WINDOW`), and Peek uses it only to draw its own handle and panel.

What the risks are: an overlay can either cover another app's buttons to trick taps (tapjacking) or read and copy what's on screen. Peek does neither:

- **It can't see other apps.** Drawing a window gives no access to what other apps show. Peek has no Accessibility service and takes no screenshots, so it only knows what you paste or type into the panel.
- **It can't act in other apps.** The handle is a thin strip on the screen edge that never takes keyboard focus from the app underneath, and Peek never draws a copy of another app's screen ([`PeekEdgeService.kt`](app/modules/peek-edge/android/src/main/java/app/peek/edge/module/PeekEdgeService.kt)).
- **It never touches signing.** Every approval happens in your wallet's own screen, opened through Mobile Wallet Adapter, not in Peek's window.
- **It's off until you turn it on, and one tap stops it.** The panel starts only when you switch it on in Peek, and Android then asks you to allow it in Settings ([`app/src/screens/use-edge.ts`](app/src/screens/use-edge.ts)). While it runs, a notification says "Peek is on the edge" and has a **Stop** button.

**Your keys stay in your wallet.** Peek never sees a private key or seed phrase. Sign-in and every buy go through Mobile Wallet Adapter to your own wallet app (Seed Vault on Seeker, or Phantom, Solflare and others), and you approve each one there. Peek passes the transaction bytes to the wallet unchanged, and the wallet signs and sends them ([`components/seeker-wallet-provider.tsx`](app/components/seeker-wallet-provider.tsx)). Sign-in is only accepted after Peek verifies the wallet's Ed25519 signature on the device ([`app/src/wallet/session.ts`](app/src/wallet/session.ts)).

**Buys are blocked before the wallet opens** when something looks wrong ([`app/src/buy/guardrails.ts`](app/src/buy/guardrails.ts)): a Copycat verdict, an amount over your per-trade cap ($5 by default, adjustable up to $50), price impact above 3%, liquidity under $10k or unknown, a quote older than 20 seconds, or a swap that fails in simulation. Each block says why. Slippage is yours to set, up to 5%.

**Copycats are named, and the real token is one tap away.** If a token shares a name with a CoinGecko-listed token and is not listed itself, Peek calls it a Copycat, shows the real mint, and only offers "Check the real one" ([`app/src/verdict/verdict.ts`](app/src/verdict/verdict.ts)).

**No fake numbers.** If CoinGecko, Jupiter or the RPC fails, Peek shows "Couldn't load" or says which data is missing. It never fills in a price, a verdict or a balance.

**No API keys in the APK.** CoinGecko and Jupiter keys live only in the Peek API on Vercel. The app and the panel call that API, never CoinGecko or Jupiter directly, and the repo only has `.env.example` files with no real values.

## Privacy and terms

[Privacy Policy](https://trypeek.site/privacy.html) and [Terms of Use](https://trypeek.site/terms.html) (source in [`site/`](site/)).

## Licences

Peek is released under the [MIT License](LICENSE). App template: Solana Mobile `expo-kit-minimal` (Apache 2.0, see `app/LICENSE`). Data by [CoinGecko](https://www.coingecko.com). Swaps routed by [Jupiter](https://jup.ag).
