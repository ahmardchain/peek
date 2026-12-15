# Evidence

Everything here is real output. Nothing is filled in by hand.

## Tests (2026-12-14)

`npm test` at the repo root runs both suites with vitest:

```
server   Test Files  4 passed (4)
         Tests  36 passed (36)
app      Test Files  8 passed (8)
         Tests  79 passed (79)
```

## Kotlin unit tests and the release APK

Every push to `app/` runs the [Android workflow](../.github/workflows/android.yml): type-check, the app tests, the Kotlin edge-panel tests (`:peek-edge:testDebugUnitTest`) and a release build in one Gradle run.
Run [49177756081](https://github.com/ahmardchain/peek/actions/runs/49177756081) passed all of them and printed the APK's signing certificate:

```
Signing certificate SHA-256: 7f80fb3339cfa6b40a9c951ccf985da204a2bb15e995e1ea781a327ba382ba3d
```

That is Peek's own release key, the one the Solana dApp Store submission is signed with. The workflow fails if the APK carries any other certificate.

## Mainnet buys from the test wallet

Each real buy gets a row: date, token, amount, Solscan link. Amounts are read from the confirmed transaction on mainnet, not typed from the app.

| Date (UTC) | Token | Amount | Signature |
|---|---|---|---|
| 2026-12-15 00:09:32 | SKR (`SKRbvo6…ZhW3`) | 119.241002 SKR received; wallet SOL 0.119037 → 0.100354 (swap, 0.000017 fee, new SKR token account). Jupiter swap, slot 481603230, no error | [4Ygm8pNB…JvXnzb](https://solscan.io/tx/4Ygm8pNBmtFcHz1JJN4aqKQaPgYz41zF1BSMaRBRrb95Y23v3EhonpH6NEFYU5omrMYLbvVHM9p8cVwaxjJvXnzb) |
