# Blind Tempo

Live app: **https://peterkuo.github.io/blind-tempo/** (`v001 · Beta`)
All tools directory: https://peterkuo.github.io/webApps/

**Blind Tempo** is a zero-ad, 100% offline party timing and silent-rhythm instrument designed with a Dieter Rams / thermal-receipt aesthetic. All timing runs locally using the browser's high-resolution monotonic clock (`performance.now()`), with synthesized WebAudio cues and zero external runtime dependencies.

## Three Modes

1. **Blind Stop** — Pick a target (`3.00s`, `5.00s`, `10.00s`, `15.00s`), watch the live clock for the opening calibration window (`3.0s`, or `1.2s` on `3.00s` target), then stop the timer blindly once the screen blacks out. Hitting within **±0.050s** triggers the **DEAD-ON HIT** stamp. Optional **Fake Heartbeat** plays erratic synthesized pulses during blackout. Supports multiple players in a single round with an automatic ranked error tape.
2. **Relay Split** — `2–8` players share one total target (`10.00s`, `15.00s`, `20.00s`, `30.00s`). After calibration, tap anywhere blindly to pass the baton. The final tap prints a thermal-tape split timeline revealing each leg's exact share and drift.
3. **Blind Beat** — Four cue beats (`80`, `100`, `120`, `140` BPM) via synthesized woodblock clicks or **Silent Pulse** visual light, then complete silence as `2–8` players (`1×` or `2×` rounds) tap in turn. The timing receipt plots both absolute grid drift and beat-to-beat gap to expose both the **First Drift** spark and the **Top Drifter**.

## Receipt Tape & Sharing

Every completed round unfolds a sawtooth thermal-receipt summary featuring:
- A pure-SVG millisecond error scale / stacked relay timeline / beat grid
- One-click **Copy Summary** (with manual selection fallback)
- Privacy-safe **Share** button (never includes player names or local data in URLs)

## Platforms, Install & Offline

- Works on phones, tablets, and desktops (touch `pointerdown` for low-latency tapping, plus `Space` / `Enter` on keyboards).
- **iPhone / iPad (Safari):** Share → Add to Home Screen → Add.
- **Android (Chrome):** Menu `⋮` → Install or Add to Home screen.
- **Standalone offline file:** Open `?` → **Download offline HTML** (or press `Ctrl+S` / `⌘S`). The downloaded single HTML file runs completely offline, even from `file://`, and never updates itself automatically.
- Browser visits check for updates automatically when online. Home-screen installed apps only update when you tap **Check for updates and install** inside `?`.

## Languages

`v001 · Beta` ships with full English (`en`) and Traditional Chinese (`zh-TW`) product UI, plus 18-language system/help chrome and localized directory names (`zh-TW`, `zh-CN`, `ja`, `ko`, `es`, `pt`, `fr`, `de`, `it`, `ru`, `tr`, `ar`, `hi`, `bn`, `id`, `vi`, `th`, `en`). Language follows `?lang=` → manual choice → browser primary language → English fallback.

## Privacy & Analytics

- No account, no ads, no cookies, no uploads. All preferences stay in your browser's `localStorage`.
- On the official public GitHub Pages URL (`https://peterkuo.github.io/blind-tempo/`) only, online page views are counted once per load via [GoatCounter](https://taione.goatcounter.com) using the fixed path `/blind-tempo/` without URL parameters, player names, or timing results. Local previews, tests, iframes, and downloaded offline HTML files never send analytics.

## Development

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## License & Author

I write under the pen name **TaiOne**, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

MIT License — see [LICENSE](./LICENSE).
