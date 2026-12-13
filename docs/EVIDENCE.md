# Evidence

Everything here is real output. Nothing is filled in by hand.

## `npm test` (2026-12-13)

```
 RUN  v5.1.2 ./server
 ✓ test/shape.test.ts > mapToken > maps a real CoinGecko token response (BONK, captured 2026-12-13) 2ms
 ✓ test/shape.test.ts > mapToken > reads included pools 1ms
 ✓ test/shape.test.ts > mapInfo > maps authorities and holders 0ms
 ✓ test/shape.test.ts > mapInfo > marks missing fields unknown 0ms
 ✓ test/shape.test.ts > mapSameName > groups by base token, sums liquidity, sorts, and excludes the checked mint 0ms
 ✓ test/shape.test.ts > mapWatch > returns nulls, not zeros, for mints with no data 0ms
 ✓ test/shape.test.ts > stripNetwork 0ms
 ✓ test/jupiter.test.ts > swap > builds an unsigned v0 transaction the wallet can sign and send, with a simulated CU limit 25ms
 ✓ test/jupiter.test.ts > swap > returns the quote but no transaction when simulation fails (e.g. an unfunded wallet) 3ms
 ✓ test/routes.test.ts > routing > rejects unknown paths, including attempts to proxy arbitrary CoinGecko paths 5ms
 ✓ test/routes.test.ts > routing > validates mints 1ms
 ✓ test/routes.test.ts > routing > rejects RPC methods outside the allow-list 2ms
 ✓ test/routes.test.ts > routing > validates swap bodies, including the slippage ceiling 1ms
 ✓ test/routes.test.ts > routing > sends the CoinGecko key upstream only, never back to the client, and sets cache headers 2ms
 ✓ test/routes.test.ts > routing > uses the Pro base and header for Analyst-plan keys 1ms
 ✓ test/routes.test.ts > routing > maps upstream failures to errors without numbers 1ms
 ✓ test/routes.test.ts > routing > returns 404 for a token CoinGecko does not know 0ms
 ✓ test/routes.test.ts > routing > does not leak the Jupiter key in swap errors 1ms
 ✓ test/routes.test.ts > vercel entry > serves routes under the /api prefix the rewrite produces 1ms
 Test Files  3 passed (3)
      Tests  19 passed (19)
   Start at  04:05:07
   Duration  284ms (import 56%, transform 24%, tests 17%, worker 3%)
[vitest-native] engine: native — real react-native@0.88.0 (platform android)
 RUN  v5.1.2 ./app
 ✓ utils/lamports-to-sol.test.ts > lamportsToSol > converts lamports to SOL 2ms
 ✓ utils/lamports-to-sol.test.ts > lamportsToSol > returns zero for an empty account 0ms
 ✓ utils/lamports-to-sol.test.ts > lamportsToSol > converts a single lamport 0ms
 ✓ src/verdict/verdict.test.ts > computeVerdict > real: listed with deep liquidity 5ms
 ✓ src/verdict/verdict.test.ts > computeVerdict > copycat: unlisted, a listed token share… 0ms
 ✓ src/verdict/verdict.test.ts > computeVerdict > copycat: unlisted, an unlisted twin has… 0ms
 ✓ src/verdict/verdict.test.ts > computeVerdict > risky: fresh pool and few trades 0ms
 ✓ src/verdict/verdict.test.ts > computeVerdict > risky: low liquidity and mint authority… 0ms
 ✓ src/verdict/verdict.test.ts > computeVerdict > unknown: one risk signal only (freeze s… 0ms
 ✓ src/verdict/verdict.test.ts > computeVerdict > unknown: missing info and pools says wh… 0ms
 ✓ src/verdict/verdict.test.ts > computeVerdict > unknown: listed but low liquidity is no… 0ms
 ✓ src/verdict/verdict.test.ts > computeVerdict > risky: listed, low liquidity and fresh … 3ms
 ✓ src/verdict/verdict.test.ts > computeVerdict > real: authorities set are notes, not bl… 0ms
 ✓ src/verdict/verdict.test.ts > computeVerdict > not a copycat when the search failed 0ms
 ✓ src/verdict/verdict.test.ts > computeVerdict > points a copycat at the real token 0ms
 ✓ src/verdict/verdict.test.ts > computeVerdict > reports pool age in days and falls back to pool reserves for liquidity 0ms
 ✓ src/verdict/verdict.test.ts > formatters 0ms
 ✓ src/buy/guardrails.test.ts > guardrails > passes a clean $5 buy of a real token with a fresh quote 3ms
 ✓ src/buy/guardrails.test.ts > guardrails > blocks copycat 1ms
 ✓ src/buy/guardrails.test.ts > guardrails > blocks over_cap 1ms
 ✓ src/buy/guardrails.test.ts > guardrails > blocks bad_amount 1ms
 ✓ src/buy/guardrails.test.ts > guardrails > blocks low_liquidity 0ms
 ✓ src/buy/guardrails.test.ts > guardrails > blocks low_liquidity 0ms
 ✓ src/buy/guardrails.test.ts > guardrails > blocks price_impact 0ms
 ✓ src/buy/guardrails.test.ts > guardrails > blocks stale_quote 0ms
 ✓ src/buy/guardrails.test.ts > guardrails > blocks no_transaction 3ms
 ✓ src/buy/guardrails.test.ts > guardrails > a quote exactly 20s old is still fresh 0ms
 ✓ src/buy/guardrails.test.ts > guardrails > caps the per-trade limit at $50 and defaults to $5 0ms
 ✓ src/buy/confirm.test.ts > waitForConfirmation > confirms once the status reaches confirmed 2ms
 ✓ src/buy/confirm.test.ts > waitForConfirmation > reports on-chain failure 0ms
 ✓ src/buy/confirm.test.ts > waitForConfirmation > gives up when the blockhash expires without a status 0ms
 ✓ src/buy/amounts.test.ts > usdToBaseUnits > sizes $5 of SOL at $200 as 0.025 SOL 2ms
 ✓ src/buy/amounts.test.ts > usdToBaseUnits > sizes $1 of USDC 0ms
 ✓ src/buy/amounts.test.ts > usdToBaseUnits > refuses to size without a price 1ms
 ✓ src/buy/amounts.test.ts > formatUnits > formats whole and fractional amounts 1ms
 ✓ utils/ellipsify.test.ts > ellipsify > keeps the first and last characters of a long string 2ms
 ✓ utils/ellipsify.test.ts > ellipsify > leaves a string shorter than the limit untouched 0ms
 ✓ utils/ellipsify.test.ts > ellipsify > shortens a string exactly at the limit 0ms
 ✓ utils/ellipsify.test.ts > ellipsify > respects a custom length and delimiter 0ms
 ✓ utils/ellipsify.test.ts > ellipsify > handles an empty or missing string 0ms
 Test Files  6 passed (6)
      Tests  40 passed (40)
   Start at  04:05:08
   Duration  579ms (setup 85%, transform 6%, tests 4%, import 3%, worker 2%)
```

## Kotlin unit tests

Not run yet: needs the Android SDK (`cd app/android && ./gradlew :peek-edge:testDebugUnitTest`). Paste the output here.

## Mainnet buys from the test wallet

None yet. Each real buy gets a row: date, token, amount, Solscan link.

| Date (UTC) | Token | Amount | Signature |
|---|---|---|---|
