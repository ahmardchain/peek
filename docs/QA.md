# Manual QA checklist

Run on a real Android device (Seeker if possible) with the release APK. Tick each line and note the device and Android version.

Device: ______  Android: ______  Build: ______  Date: ______

## Onboarding and wallet
- [ ] Fresh install: Connect wallet and sign in works with Fake Wallet
- [ ] Declining the connection or signature shows an error and nothing breaks
- [ ] With a wallet holding a Seeker Genesis Token: "Seeker verified" shows on Home
- [ ] With a .skr primary name: the name shows instead of the address

## Overlay permission and service
- [ ] "Allow Display over other apps" opens the system screen; returning updates the state
- [ ] The edge turns on; the "Peek is on the edge" notification appears
- [ ] Notification **Stop** removes the handle and the notification
- [ ] Home switch turns the edge off and on

## Edge handle and panel (repeat in each app)
| | Telegram | X | WhatsApp |
|---|---|---|---|
| Handle visible, app below still scrolls and taps normally | | | |
| Swipe in opens the panel within ~200ms, haptic tick | | | |
| Tap on the handle opens the panel | | | |
| Hold the handle briefly, then drag it vertically; position kept after reopening | | | |
| A quick inward swipe opens even when it starts slightly diagonal (gesture navigation on) | | | |
| Paste reads the clipboard and checks | | | |
| Keyboard opens in the paste field | | | |
| Tap outside closes; Back closes; swipe towards the edge closes | | | |
| Buy $1 opens Peek's buy sheet for that token | | | |

## Portfolio (panel, connected wallet)
- [ ] With no wallet connected, the panel says to connect one in Peek
- [ ] Total value matches the wallet's holdings in a block explorer, within a minute
- [ ] Realised and unrealised PnL show, or "—" with "CoinGecko didn't return: PnL"
- [ ] "What moved it today" lists up to three holdings, biggest $ move first, each with a 24h line; tapping one opens it in Peek
- [ ] Recent trades open the transaction on Solscan
- [ ] A holding worth more than its pools' liquidity is listed under "Not counted" and is not in the total
- [ ] Disconnecting in Settings clears the portfolio from the panel
- [ ] On a CoinGecko plan below Analyst, the panel says the plan does not cover wallet data

## States
- [ ] Rotation: panel and handle stay usable
- [ ] Dark only: panel and app stay dark when the system is in light mode; panel text readable over busy apps
- [ ] Panel glass: only the area under the pane is frosted (Android 12+); with battery saver on, the pane is nearly opaque
- [ ] Airplane mode: panel shows "Couldn't load", no numbers
- [ ] Left-edge setting moves the handle and mirrors the gestures

## Buy (funded test wallet, $1 only)
- [ ] Copycat: buy is blocked with the reason
- [ ] $1 of a Real token: quote, confirm sheet, wallet opens, signs and sends, success card with Solscan link
- [ ] Activity lists the trade
- [ ] Stack SKR $1 works
- [ ] Pay with SKR works
- [ ] Waiting more than 20s before signing forces a re-quote
