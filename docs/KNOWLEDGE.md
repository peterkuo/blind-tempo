# blind-tempo 專案知識庫（KNOWLEDGE）

> 嚴格隔離：本檔只記 `blind-tempo` 本專案知識，精簡維持 ≤ 150 行。

## 1. 願景、憲法與真人原話（神聖不可動）
- 使用者授權原話：「11個全都做。自己排程，一個對話負責一個 app。直接開工，git，gh 收尾，archive。全程自己判斷。不要問我」
- 產品定位：`blind-tempo`（盲時紙帶｜Blind Tempo）— 4/4 專家全票通過的 S 級團康王牌，零題庫、零權限、100% 離線。
- 三大模式：盲煞 10.00（含詐欺心跳鼓點、±0.05s 神準反殺、單輪排行）、接力湊秒（2–8 人共搶總時間、逐棒揭露）、盲拍紙帶（木魚 4 拍或無聲光點脈衝後靜音連拍抓戰犯）。
- 靈魂高潮：結算展開 Dieter Rams / 熱感應紙帶風格的「毫秒誤差紙帶刻度圖」，一眼揪出帶偏全場的節奏戰犯，並提供一鍵複製成績摘要與分享鍵（主頁＋結算）。

## 2. 給人看的技術真相與決策依據
- **單調時鐘基準**：採用 `performance.now()` 而非 `Date.now()`，避免系統時間微調或校時導致毫秒誤差跳變。
- **低延遲盲測輸入**：盲測覆蓋層用 `pointerdown` 而非 `click`，少掉行動裝置 50–100ms 延遲，並加上 `110ms` 防手抖連點去抖。
- **盲拍抓戰犯演算法**：紙帶同時列出「對理想拍點之絕對誤差」與「相鄰拍距對預期間距之誤差」；第 2 人拖拍害後面全員跟著遲到時，會標記前者為「帶偏源頭（First Drift）」，累積最大偏差者為「最大戰犯（Top Drifter）」，避免錯怪無辜尾棒。
- **3.00s 目標的明測窗口**：若盲煞預設明測 3 秒，3.00s 目標會完全沒有盲測時間；故 3.00s 目標自動縮短明測為 `1.2s`，接力 10.00s 目標縮短為 `2.0s`。
- **純離線熱感應鋸齒與圖表**：鋸齒邊緣以純 CSS `linear-gradient` 畫出（避開 CSS `url()`），紙帶圖表全以 `document.createElementNS` 建置 SVG（零 `innerHTML`、零 XSS、符合 `offline.html` 靜態安全掃描）。
- **Beta 階段範圍**：`v001 · Beta` 完整精修 `zh-TW` 與 `en` 介面＋18 語系系統殼與公開目錄 18 語名稱；轉正前再補滿其餘 16 語系產品文案。

## 3. 核心決策與踩坑解法
- **避免 `offline.html` 掃描失敗**：`app.js` 嚴禁出現 `href=`、`src=`、`fetch(`、`serviceWorker`、`goatcounter`、`localStorage.clear` 等字樣；公開目錄連結放於 `<!-- web:install -->` 區間，由 `offline.mjs` 自動剝離。
- **更新安全保護**：`site.js` 的 `canApplyUpdate()` 呼叫 `window.isSessionActive()`，確保盲測／盲拍進行中絕不會被 Service Worker 自動重載中斷。
- **防 `gh` secondary rate limit**：建倉前必查 `gh-throttle.mjs status`；若處於冷卻期，使用 `schedule` 工具等待冷卻結束後再 `acquire` 額度建倉，絕不使用 shell `sleep`。

## 4. 近期收件區
- [2026-12-25] 初始化 `blind-tempo` v001 Beta 骨架、三模式核心引擎、WebAudio 合成音效、SVG 熱感應紙帶圖與 18 語系系統殼。
- [2026-12-25] 深度 E2E 與截圖抓出並修復 3 處細節：`offline.html` `#installTitle` null 防呆、盲拍燈號內層 timer 清理、手機 `.text-input` 高度（`flex: 0 0 auto; height: 44px;`）與鋸齒收據銳利三角形邊緣；`verify.mjs` 19/19、`stability-lint` 0/0、`stability-smoke` 5/5、`product-e2e` 18/18 全綠。
- [2026-12-25] 正式發布：`https://github.com/peterkuo/blind-tempo`（`70af97a30becbe800a0341c6901e599ea1e9fbae`），移除 `.github/workflows/verify.yml` 避免 OAuth 無 `workflow` scope 拒推。GitHub Pages API `status: built`（`https://peterkuo.github.io/blind-tempo/`）；本機對 `github.io` 連線逾時待外網複驗。已入公開目錄投遞箱 `id: 23`（`pending`）並刷新 `webapp-kit/webApps.html`。
