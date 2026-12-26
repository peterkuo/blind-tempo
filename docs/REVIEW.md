# 產品評審團審查意見：`blind-tempo`

> 修繕進度：已於 v002 完成 Top 3 與關鍵 Bug 修繕
> 審閱日期：2026-12-26｜審閱模式：多觀點產品評審團（唯讀審閱，未修改任何程式碼）
> 綜合評分：**81 / 100**（🟡 75-89 堪用待打磨）｜美學 88 · 介面合理性 77 · 極簡 80 · 傳播 76 · 護城河 86
> 一句總評：披著 Dieter Rams 精品紙帶外衣的派對抓戰犯神器，可惜「結算 Share 鍵不分享戰績」、空白鍵焦點陷阱與無防呆清空鍵讓實戰臨門一腳漏氣。

---

## 1. 一句總評與五維短評

> **一句總評**：皮囊與靈魂都極具 Dieter Rams 工業設計質感、抓戰犯演算法也很聰明的團康殺器，卻敗在結算「Share 鍵不分享戰績」、空白鍵焦點陷阱與無保護清空鍵這幾個臨門一腳的工程細節。

| 審查維度 | 分數 | 一句短評 |
| --- | :---: | :--- |
| 🎨 **美學與視覺氣質** | **88** | 暖紙色 `#f4f1ea` 配鋸齒熱感應紙帶與純 SVG 刻度極有精品儀器味，唯一扣分是 `Blind Beat` 滿載時 SVG 標籤會撞車。 |
| 🖐️ **介面合理性與手感** | **77** | `pointerdown` 低延遲與單調時鐘很到位，但結算分享鍵空包彈、`Space` 焦點陷阱、無確認清空鍵與跨輪目標混算扣分明顯。 |
| ✂️ **KISS 與 80/20 極簡** | **80** | 首屏零遮罩秒開很克制，唯獨 `Blind Beat` 四排 10 顆選項加上裝飾性 `.meter-rule` 讓小螢幕按鈕被擠近折線下。 |
| 🚀 **病毒傳播與分享力** | **76** | 紙帶戰犯機制天生好笑好發限動，但 `#tapeShareBtn` 只丟出空白官網連結而不帶成績摘要，白白浪費高潮時刻。 |
| 🛡️ **差異化與護城河** | **86** | 把「詐欺心跳」和「區分帶偏源頭（First Drift）與最大戰犯（Top Drifter）」做成離線單檔工具，顯著甩開一般盲按十秒小玩具。 |

---

## 2. 七問直擊

### 一、賣點是什麼？誰在什麼情境下最受益？
- **核心賣點**：**零網路、零廣告的實體級派對盲測紙帶儀器**——用手機或筆電當現場裁判，先給 1～3 秒校準，再瞬間全黑靜音盲按，最後吐出一張帶毫秒誤差刻度的「熱感應紙帶收據」公開處刑最飄的那個人。
- **最受益族群與情境**：朋友聚餐、桌遊暖場、酒吧／KTV 團康、或社團／樂團練節奏抓誰搶拍拖拍；不需註冊、不需一人一台手機，單機傳閱（Pass-and-Play）或大螢幕按空白鍵 10 秒就能開局。
- **重疊風險**：單看第一模式 `Blind Stop` 只是常見的「盲按 10 秒」小遊戲，真正的差異化靠的是「詐欺心跳幹擾」＋「接力湊秒」＋「盲拍紙帶抓出是誰先帶偏節奏」。

### 二、功能有達到宣稱嗎？（功能核實）
整體三模式核心引擎、WebAudio 合成音效、`performance.now()` 單調時鐘與離線單檔機制皆為真材實料，但比對 `app.js` 與畫面宣稱後，揪出 **5 個實作缺口與邊界漏洞**：

1. **結算頁 `#tapeShareBtn` 實作漏接成績（假分享戰績）**：結算收據 `#tapePanel` 下方把 `Copy Summary`（`#copySummaryBtn`）和 `Share`（`#tapeShareBtn`）並排，玩家一定以為按 `Share` 會分享這輪誰是 `Top Drifter`／`DEAD-ON HIT`。實際上 `app.js` 把 `#tapeShareBtn` 直接綁到跟頁首一樣的 `handleShare()`，**完全沒帶入 `lastSummaryText`**，只送出官網連結 `https://peterkuo.github.io/blind-tempo/`；桌機點擊更只複製一個裸網址。
2. **「or press Space」在選完參數後失效（鍵盤焦點陷阱）**：`#startBtnSub` 明寫 `or press Space`，但只要滑鼠點過任何一顆目標秒數（如 `5.00s`）、切換模式分頁或開關 `Fake Heartbeat`，`document.activeElement` 就停在該 `<button>` 上。這時 `app.js` 的 `keydown` 判斷 `tag !== 'BUTTON'` 成立，按下 `Space` **不會啟動遊戲，而是再按一次剛剛那個設定鍵**！
3. **`Blind Stop` 輪流接力未鎖定目標秒數，導致排行混算失真**：P1 玩 `10.00s` 按下 `#nextPlayerBtn` 回到 `#readyPanel` 後，畫面依然允許 P2 把目標改成 `5.00s`（甚至切換模式分頁再切回來，`blindRecords` 都沒清空）。結果 `renderTape()` 把 10 秒場與 5 秒場塞進同一張誤差圖和同一份排行榜，副標題 `#tapeSubtitle` 還直接拿第一名 `best.targetMs` 充當全場目標（例如把 10 秒場錯標成 5.00s）。
4. **`Blind Beat` 早拍觸發計時器競態（Race Condition）與 SVG 標籤重疊**：
   - `app.js` 允許在 `beatStartAt + 3.3 * beatIntervalMs` 就開始計入第一拍，但切換進靜音階段的 `silentDelay` 定在 `3.45 * beatIntervalMs` 且只檢查 `phase === 'running-cue'`。若 P1 在 `3.30～3.45` 區間提早按下，已經算 P1 完成並顯示 `P2 · 2 / N`，幾十毫秒後 `silentDelay` 才觸發，把 `#blindSub` **倒退覆蓋回 `P1 · 1 / N`**。
   - `Blind Beat` 的 4 拍木魚聲是靠 `setTimeout` 到時才觸發 `playWoodblock`，受限主執行緒與系統排程可能產生 5～20ms 抖動，卻用理論 `beatStartAt` 嚴格算 `±50ms` 門檻（140 BPM 時影響更明顯）。
   - `buildBeatGridSvg()` 在最多 8 人 × 2 輪（16 拍）或有人漏拍大飄移時，水平間隔剩不到 28px，`tap.name + ' ' + formatDeltaMs(...)` 文字會彼此疊成一團。
5. **靜音狀態下選 `Woodblock` 無提示**：`prefs.sound === false` 時，玩家在 `Blind Beat` 選了 `Woodblock`（`audio`）開局，`playWoodblock()` 會直接靜默略過，僅閃爍視覺燈號，畫面上沒有提醒目前為全域靜音。

### 三、操作方式、任務流程與介面配置合理且最佳化了嗎？
- **端到端流程檢查（打開 → 設定 → 盲測 → 結果 → 分享／重來）**：
  - `Relay Split` 與 `Blind Beat` 流程順暢（設定 → Start → 連拍 → 直接展開紙帶）。
  - **但 `Blind Stop` 多人輪替過度繞路**：P1 拍完看 `#revealPanel` → 按 `#nextPlayerBtn`（「Next Player」）→ **被迫退回設定頁 `#readyPanel`** → 還要再按一次 `#startBtn`（「Start Blind Run」），等於每人每輪都要多按一次、還可能誤改設定或被 `#playerNameInput` 彈出的手機虛擬鍵盤打斷節奏。
- **拇指熱區與危險鍵風險**：
  - **高風險誤觸**：`#revealPanel` 底部的 `.action-pair` 把「View Tape (n)」（`#showTapeBtn`）與「Reset Round」（`#retryRoundBtn`）**用完全相同的次要按鈕外觀並排放在單手拇指高頻區**，且 `#clearRoundReadyBtn` 與 `#retryRoundBtn` 都是**無二次確認、無 Undo**，只要第 5 位玩家手滑點錯，前面 4 人的紀錄瞬間蒸發。
  - **桌機／手機回饋細節**：`Blind Stage` 用 `pointerdown`＋`110ms` 去抖非常跟手；但 `#revealPanel` 和 `#tapePanel` 都沒有綁定 `Space` 快捷鍵（例如在 Reveal 畫面按空白鍵無法直接進下一位），桌機聚會操作在結算後必須切回滑鼠。
  - **手機可視高度擠壓**：`<420px` 下 `.ctrl-row` 改為垂直堆疊，切換到 `Blind Beat`（4 組控制列）時，主 CTA `#startBtn` 會被大幅往下推，小螢幕手機首屏可能只露出一半甚至落到折線下。

### 四、KISS 了嗎？最簡了嗎？
- **做得好的克制**：首頁 1 秒可用、零教學彈窗、零登入牆；`Relay Split` 與 `Blind Beat` 沒強迫輸入 8 個人名，直接用 `P1`～`P8` 編號，非常懂派對現場的節奏。
- **還可以再減的贅肉**：
  1. **`Blind Beat` 主面板放了 4 排 10 顆控件**：`Tempo`、`Players`、`4-Beat Cue`（Woodblock / Silent Pulse）、`Rounds`（1× / 2×）全攤在主卡，對剛打開的人偏吵；其實 `Rounds (1×/2×)` 屬於低頻進階變體，或可與 `Cue` 精簡、甚至收進「？」或折疊參數。
  2. **`#playerNameInput` 站在 `Blind Stop` 主面板正中間**：雖然寫 Optional，但多數多人傳手機根本懶得每輪打字，留一格空白輸入框反而暗示「好像應該填」，手機一點還會頂起鍵盤。
  3. **裝飾性 `.meter-rule`**：佔了 ~20px 垂直高度與視覺注意力，但切換秒數或 BPM 時不會動，純裝飾且壓縮了 `#startBtn` 的首屏餘裕。
  4. **頂部分享鍵語意重複**：主頁頂部 `#shareBtn` 在 `<420px` 只剩一個孤立向上箭頭圖示，對於個人／現場同機遊玩的計時工具，真正的分享衝動發生在**看到紙帶戰犯之後**，頂部放一個沒帶戰績的 Share 鍵偏多餘。

### 五、有更好的做法嗎？
1. **「結算熱感應收據 PNG 匯出」＋「帶戰績的 Web Share」**：這張鋸齒 SVG 紙帶就是天然的社群截圖格式。直接用 `<canvas>` 把 `#receiptCard`（含鋸齒、KPI、SVG 誤差圖與戰犯徽章）轉成高解析 PNG，或讓 `#tapeShareBtn` 優先帶入 `lastSummaryText`＋網址呼叫 `navigator.share`（甚至支援 `files: [receiptPng]`），傳播力會直接跳兩級。
2. **「同局鎖定＋一鍵換下一棒」**：`Blind Stop` 一旦已有 `blindRecords.length > 0`，鎖住 Target 切換（或提示「更換秒數將開新局」），並在 `#revealPanel` 把「Next Player」做成**可選填下位暱稱後一鍵直接開跑**（或提供「立即開跑下一棒」主鍵），砍掉每棒多回 `#readyPanel` 的冗餘步驟。
3. **純 WebAudio 時鐘排程（Lookahead）**：`Blind Beat` 改用 `AudioContext.currentTime` 預排 4 拍提示音，並把對應的 `performance.now()` 基準對齊最後一拍實際排程時間，消滅 `setTimeout` 抖動，讓 `±50ms` 的物理權威感真正名副其實。

---

## 3. 六大評審犀利點評

- 🎨 **美學與視覺總監**：Braun 暖灰紙感、朱紅 `#c83b1e` 單點強調與 CSS 三角鋸齒熱感應紙帶完成度極高，是近期少見不靠花俏特效就很有品味的純工具；但 `Blind Beat` 8～16 拍時 SVG 底部標籤會互撞，破壞了收據的精密印刷感。
- 🖐️ **互動／流程與介面合理性審查員**：`#tapeShareBtn` 按下去居然沒分享戰績、選完秒數按 `Space` 會重複點到選項鈕而不是開始、以及 `#retryRoundBtn` 清空整局零防呆且緊貼「View Tape」，這三個實戰一用就踩的坑必須優先修。
- ✂️ **80/20 減法極簡師**：`Blind Beat` 擺滿四排設定已經逼近儀表板過載，`#playerNameInput` 每輪清空卻又佔住 `Blind Stop` 黃金版位，加上不與任何數值連動的 `.meter-rule`，都在跟主按鈕 `#startBtn` 搶手機首屏空間。
- 🚀 **病毒傳播與分享顧問**：你們花心力做出「First Drift（帶偏源頭）」和「Top Drifter（最大戰犯）」這種超容易引發嘴砲的紙帶，結果收據底下的 `#tapeShareBtn` 卻只分享空白網址，沒把戰犯名單送出去也沒提供一鍵存圖，等於煮好滿漢全席卻不給打包盒。
- 😈 **魔鬼代言人**：如果現場音樂吵或手機開靜音，玩家選了「Woodblock」卻沒聲音也不跳提醒；而且誰能保證 `setTimeout` 在低電量手機上不會慢 15ms，卻反過來判人類節奏不準？
- 🎯 **領域／目標族群專家**：派對現場大家喝兩杯傳手機只想「一拍即玩」，`Relay Split` 和 `Blind Beat` 用 `P1..P8` 零打字直接開幹很對味，反而是主推的 `Blind Stop` 每換一個人就要退回首頁再按開始，連玩五人節奏就冷掉了。

> ⚡ **評審衝突點標註**：**減法極簡師**主張把 `Blind Stop` 的 `#playerNameInput` 收起來或移除以加速 pass-and-play；**領域專家＋傳播顧問**則認為熱感應收據印出真實朋友名字（誰是戰犯）截圖才好笑——折衷解法是**收合為小膠囊或留在 `#revealPanel` 可補記／預設 `P1..Pn` 一鍵直跑下一棒**，既不擋路又不失點名樂趣。

---

## 4. 🏆 Top 3 最該改的高槓桿升級建議

### 1. 修復結算頁 `#tapeShareBtn`（帶入戰績摘要）並補齊 `Blind Stop` 鎖定與防誤刪保護
- **位置與元素**：`app.js` 的 `handleShare()`、`#tapeShareBtn`、`#retryRoundBtn`（`#revealPanel`）、`#clearRoundReadyBtn`（`#readyPanel`）、`#blindTargets`（`#readyPanel`）
- **為什麼扣分**：結算頁按 `Share` 只送空網址；誤觸 `Reset Round` 直接清光多人紀錄；中場改秒數會污染排行榜。
- **改了會多爽**：
  - `#tapeShareBtn` 改為分享 `lastSummaryText + '\n' + cleanShareUrl()`（`Copy Summary` 維持純文字），按一下直接把「誰是 Top Drifter」甩進 LINE 群組。
  - `#retryRoundBtn` 從 `.action-pair` 移出改用低調文字危險鍵（`.text-danger-btn`）並於 `blindRecords.length > 1` 時要求一次確認（或改為「再按一次確認清空」免彈窗防誤觸）。
  - 當 `blindRecords.length > 0` 時，若切換目標秒數，將舊紀錄安全提示清空或顯示目前鎖定於該局目標，不再混出錯誤排行。

### 2. 消滅「or press Space」按鈕焦點陷阱，並讓 `Blind Stop` 輪流換棒少按一次
- **位置與元素**：`app.js` 全域 `keydown` 監聽器、`#blindTargets` / `#modeTabs` / `#heartToggle` 點擊處理、`#revealPanel` 的 `#nextPlayerBtn`
- **為什麼扣分**：電腦上點完 `5.00s` 按空白鍵反而重複點 `5.00s`；手機團康每換一位都要「Next Player → 回設定頁 → Start Blind Run」兩段點擊。
- **改了會多爽**：
  - 點擊參數 chip、stepper、toggle 或分頁後主動 `blur()`（或改寫 `keydown` 條件，僅在非危險按鈕／非輸入框時讓 `Space` 直接觸發 `startRun()`），真正做到「點完參數按空白鍵就開跑」，且在 `#revealPanel` 按 `Space` 可直接開下一棒。
  - `#revealPanel` 主按鈕區改為直接起跑下一棒（或保留「換下一位直接開始」主鍵＋小字展開改名），多人接力手感瞬間順滑一倍。

### 3. 拯救 `Blind Beat` 高人數紙帶標籤重疊＋瘦身 `Blind Beat` 首屏設定高度
- **位置與元素**：`app.js` 的 `buildBeatGridSvg()`、`index.html` 的 `#beatControls` 與 `.meter-rule`
- **為什麼扣分**：8 人或 2 輪（16 拍）時 `buildBeatGridSvg` 文字橫向互撞看不清是誰歪；`Blind Beat` 四排設定加上裝飾性 `.meter-rule` 讓小螢幕首屏快擠不進 `#startBtn`。
- **改了會多爽**：
  - `buildBeatGridSvg()` 在 `total > 8` 時只標註序號 `#i` 或關鍵點（`Perfect`／`Spark`／`Worst`），細節留給下方工整的 `.receipt-list` 逐列對齊，SVG 立刻恢復清爽印刷感；同時將「靜音狀態選擇 Woodblock」加上小提醒。
  - 精簡 `.meter-rule` 高度或僅在執行／讀數區緊湊呈現，並讓 `#beatControls` 的 `4-Beat Cue` 與 `Rounds` 合併成同一列雙緊湊切換（或預設折疊進進階列），確保 375px 小手機任何模式都能一眼看到完整的朱紅 `#startBtn`。

---

## 5. 💎 最值得保留、千萬別改壞的原亮點

1. **Dieter Rams 儀器美學 × 純 CSS 鋸齒熱感應紙帶（`.instrument-card` + `.receipt` + `.receipt-saw`）**：暖紙底色、零 emoji 的克制、等寬數字、結算時吐出帶鋸齒與 `DEAD-ON HIT` 印章的毫秒收據，是整個作品最迷人的核心記憶點。
2. **`Blind Beat` 雙維抓戰犯邏輯（`First Drift` vs `Top Drifter`）**：不只是算誰離理想節拍最遠，還用相鄰拍距誤差（`gapDeltaMs`）揪出第一個拖拍／搶拍害慘全隊的「帶偏源頭」，避免最後一棒背黑鍋，懂音樂也懂派對人性。
3. **為真實盲測而生的物理細節**：`performance.now()` 單調時鐘、`pointerdown`＋`110ms` 去抖、`3.00s` 自動縮短明測為 `1.2s`、詐欺心跳（`scheduleFakeHeartbeat`）干擾內心讀秒，以及 `window.isSessionActive()` 阻擋更新重載，全是非常紮實的工程判斷。

---

## 6. 📋 給開發窗口的討論起手式（精準改版指令）

> 請優先盤點並修復 `blind-tempo` (`v001`) 的四項高槓桿體驗缺口，修完即可大幅拉升實戰順暢度與分享轉化：
> 1. **結算分享帶戰績**：將 `#tapeShareBtn` 改為優先分享 `lastSummaryText` 與無參數官網網址（`#shareBtn` 維持純推廣或評估收斂），並確認桌機 fallback 流程順暢。
> 2. **修復鍵盤焦點陷阱與鎖定局次目標**：讓玩家點擊參數 chip／tab 後不搶走全域 `Space` 鍵開跑權；`Blind Stop` 進行多棒累計（`blindRecords.length > 0`）時鎖定該局 `targetMs` 或切換時防呆確認，避免混合不同秒數導致誤差紙帶失真。
> 3. **防誤刪與減步**：將 `#revealPanel` 的 `#retryRoundBtn` 遠離 `#showTapeBtn`（改為 `.text-danger-btn`＋確認機制）；評估在 `#revealPanel` 增加「直接開跑下一棒」快捷路徑減少每人多按一次 `#readyPanel`。
> 4. **Blind Beat 邊界打磨**：解決 `earliest (3.3×)` 與 `silentDelay (3.45×)` 的 `#blindSub` 競態覆蓋、高拍數（>8 拍）下 `buildBeatGridSvg()` 標籤重疊，並壓縮 `#beatControls` 與 `.meter-rule` 高度確保 375px 手機主按鈕穩居首屏；同時評估以 `AudioContext.currentTime` 預排 4 拍提示音並於全域靜音選 `Woodblock` 時給予提示。
