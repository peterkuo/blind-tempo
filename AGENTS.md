# blind-tempo 專案規範

本專案遵循同層 `../webapp-kit/AGENTS.md`（及離線備援快照 `docs/WEBAPP-RULES.md`）與 `../webapp-kit/docs/TASTE.md`。

## 專案定位
- **顯示名稱**：盲時紙帶（`Blind Tempo`）
- **正式網址**：`https://peterkuo.github.io/blind-tempo/`
- **類型**：單機離線團康盲測計時與節奏紙帶儀器（零題庫、零權限、零外部 CDN）。
- **目前階段**：`v001 · Beta`（完整 `zh-TW` 與 `en` 產品介面＋18 語系系統殼與 `tools/directory-names.json`）。

## 專案特殊設計與約束
- 所有計時一律採用單調高精度時鐘 `performance.now()`，禁止用 `Date.now()` 計算經過時間或拍距。
- 盲測與盲拍區統一使用 `pointerdown` 低延遲觸發，搭配 110ms 防連點去抖與 `Space`/`Enter` 鍵盤支援；進行中禁止 Service Worker 自動重整（透過 `window.isSessionActive()` 保護）。
- 視覺嚴守 Dieter Rams / Braun 計時儀器與熱感應紙帶質感（暖米灰底 `#f4f1ea`、朱紅指針 `#c83b1e`、墨綠神準區 `#1b5e46`、等寬不抖動數字 `tabular-nums`、純線條感 SVG 圖示）。
- 熱感應紙帶圖表一律以 `document.createElementNS` 生成純 SVG，鋸齒邊緣使用純 CSS `linear-gradient`，不使用 CSS `url()`，確保 `offline.html` 通過嚴格靜態安全檢查。
- 音效全由 WebAudio 原生合成，零外部音檔；無聲環境可於盲拍模式切換「無聲光點脈衝」。
- 分享連結一律剝除網址參數與片段，絕不將玩家暱稱或成績寫入 URL 或 GoatCounter 統計。

## 常用指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## 交接與知識檔
- 現況與驗收紀錄：`docs/HANDOFF.md`
- 決策、原話與踩坑紀錄：`docs/KNOWLEDGE.md`
- 素材與權利紀錄：`docs/RIGHTS.md`
