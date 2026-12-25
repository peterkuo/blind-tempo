# 專案交接（blind-tempo）

## 目標與使用情境
- **盲時紙帶｜Blind Tempo**（`v001 · Beta`）：零廣告、100% 離線團康盲測計時與節奏紙帶儀器，包含「盲煞 10.00」「接力湊秒」「盲拍紙帶」三模式，結算展開熱感應毫秒誤差紙帶圖。
- 目標裝置：全裝置（手機單手／多人輪傳拍螢幕＋桌機／投影大螢幕按空白鍵）。

## 使用者已確認的偏好、專案例外及原因
- 使用者明確授權全程自主執行（建置、測試、Git、GitHub Pages、投遞公開目錄佇列、收尾與封存）。
- 標記為 `v001 · Beta`：完整繁體中文（`zh-TW`）與英文（`en`）產品介面＋18 語系系統殼與 `tools/directory-names.json`。

## 檔案分工、資料保存、版本與快取機制
- 核心程式：`index.html`、`style.css`、`app.js`、`locales.js`、`site.js`、`download.js`、`versions.js`、`version.js`、`sw.js`。
- 離線單檔：`offline.html`（由 `tools/offline.mjs` 打包，含完整 MIT LICENSE，無外部引用）。
- 偏好保存：僅存於 `localStorage['blind-tempo:prefs:v1']`，損毀資料自動回退預設值。
- 圖示：`icons/app-180.png`、`icons/app-192.png`、`icons/app-512.png`（`tools/icons.mjs` 生成）。
- SEO 與 Pages：`.nojekyll`、`robots.txt`、`sitemap.xml`、`manifest.webmanifest`。
- 歷史版本：`history/index.json` 為 `[]`（首發）；`tools/blocked-versions.json` 為 `[]`。

## 單檔離線版產生與驗收、授權和素材來源
- MIT License、`© 2026 TaiOne`，純原創 SVG / CSS / WebAudio / 程式生成 PNG 圖示，零外部 CDN。詳見 `docs/RIGHTS.md`。

## 本次更新的通用偏好與範本同步狀態
- 開工前已完整閱讀 `webApp/AGENTS.md`、`webapp-kit/AGENTS.md`、`docs/TASTE.md`、`publishing.md`、`docs/LOCKING.md`、`languages.md`、`legal.md`。
- `.webapp-kit` 基準與 `docs/WEBAPP-RULES.md` 快照已同步自 `webapp-kit`。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- Local 清單 `webapp-kit/catalog.local`：已登記 `"blind-tempo": "Blind Tempo"`，已執行 `node tools/catalog.mjs --refresh` 並更新 `webapp-kit/webApps.html`。
- GitHub 公開目錄 `webApps`：已透過投遞箱模式入帳 `node tools/directory-queue.mjs enqueue blind-tempo --version v001 --sha 70af97a30becbe800a0341c6901e599ea1e9fbae --url https://peterkuo.github.io/blind-tempo/`（佇列 `id: 23`，`status: pending`），待 `webApps` 專屬窗口批次 `flush` 合併發布。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/blind-tempo`（`main` 分支）
- Pages 來源：`main` 分支根目錄
- 正式網址：`https://peterkuo.github.io/blind-tempo/`

## 如何查核線上版本與本機待發布內容
- 正式站網址：`https://peterkuo.github.io/blind-tempo/`（開啟確認頁首 `v001 · Beta by TaiOne` 與 `version.js` 為 `const RELEASE = 'v001';`）。
- 首次發布提交雜湊（`main`）：`70af97a30becbe800a0341c6901e599ea1e9fbae`（`gh repo create` 後已移除 `.github/workflows/verify.yml` 以相容目前 OAuth 權限，重新 `verify.mjs` 19/19 通過並完成推送）。
- GitHub Pages API 部署結果：`status: "built"`、`build_type: "legacy"`、`source: main /`、`https_enforced: true`、`updated_at: 2026-12-25T09:19:53Z`；遠端 `version.js`（`v001`）與 `history/index.json`（`[]`）已透過 `gh api` 核對無誤。
- 本機對 `peterkuo.github.io` 連線備註：本機 Node `fetch` 與 `curl.exe -4` 當下均逾時（同環境其他對話亦相同），待外部網路或手機實機複驗 HTTP 200 與畫面呈現。

## 統計、搜尋驗證及索引狀態
- GoatCounter：`https://taione.goatcounter.com/count?p=/blind-tempo/&t=blind-tempo`，僅在正式站連線開啟時送出一次，無私人參數。
- Google Search Console：未逐案設定 HTML 驗證標籤。

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：19 / 19 PASS（含 18 語系系統殼、離線單檔一致性、GoatCounter 隱私隔離、歷史索引 `[]`、preview 白名單、互動控件引用檢查）。
- `node tools/stability-lint.mjs blind-tempo`：PASS（0 error, 0 warn）。
- `node tools/stability-smoke.mjs blind-tempo`：PASS（5 / 5 gates）。
- 無頭瀏覽器深度產品 E2E（`product-e2e.mjs`）：18 / 18 PASS（含盲煞 10.00 / 3.00s 轉黑盲測與詐欺心跳、Reveal SVG、雙人紙帶排行、接力湊秒 3 棒分段 SVG、盲拍紙帶 140 BPM 無聲光點抓出帶偏源頭、桌機 `1280x800` 與手機 `390x844` 無水平溢位、`de` / `ar` RTL 無溢位、Help 19 語系選項、`file:// offline.html` 載入正常、0 `console.error` / `pageerror`）。
- 視覺截圖複核：修正手機 `.text-input` 高度（`flex: 0 0 auto; height: 44px;`）與熱感應紙帶鋸齒邊緣（改為銳利三角形鋸齒），並修正 `offline.html` 中 `#installTitle` 缺失防呆與盲拍燈號內層計時器清理。
- 實機待測：iPhone Safari / Android Chrome 主畫面安裝名稱、實體震動回饋與 WebAudio 靜音鍵行為。

## 已知限制與下一步
- `v001 · Beta` 其餘 16 語系產品文案暫退回英文備援（18 語系系統殼與 `directory-names.json` 已齊全），轉正前補齊全 18 語系產品文案。
- 待外部網路複驗 `https://peterkuo.github.io/blind-tempo/` HTTP 200、實機安裝名稱／震動／音效與 `webApps` 佇列 `id: 23` 批次 `flush`。
- 本輪文件更新後不升版號（仍維持 `v001 · Beta`）。
