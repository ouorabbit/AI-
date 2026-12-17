# RankAI · AI 模型排行榜

在同一個繁體中文介面切換三種 AI 排名。每一列都把模型名稱放在開發公司上方。可依名稱或公司搜尋、篩選開放權重模型、收藏，或同時比較三個模型。

**[下載可自動更新的網頁](https://github.com/ouorabbit/AI-/raw/refs/heads/main/downloads/RankAI.html)**　·　[下載完全離線版](https://github.com/ouorabbit/AI-/raw/refs/heads/main/downloads/RankAI-offline.html)

將 HTML 檔存到電腦，用新版瀏覽器開啟即可。連網版會在你查看榜單時檢查公開資料，無須註冊或提供金鑰。離線版包含三份資料、圖片與字型，使用期間不會主動連網。

![RankAI 桌面版首頁](docs/RankAI.png)

## 選擇適合的榜單

| 榜單 | 適合回答的問題 | 隨附資料 | 模型數 |
| --- | --- | --- | ---: |
| [LiveBench 2.0](https://livebench.ai/) | 哪些模型擅長解題、程式、研究和多步任務？ | 2026-12-16 第 2 次修訂 | 31 |
| [Epoch AI](https://epoch.ai/eci) | 哪些模型在多種測試中有較高的整體能力指數？ | 2026-12-17 取得的快照 | 226 |
| [Arena 文字榜](https://arena.ai/leaderboard/text) | 哪些模型的回答較常獲得盲測使用者青睞？ | 2026-12-15 發布的榜單 | 419 |

三個來源採用不同量尺，各自排序。數量包含不同榜單重複收錄的模型，不能相加計算獨立模型數。首頁日期是所選來源的資料日期。點選日期或「評分說明」可查閱原始來源、計分方式、同步狀態與上次檢查時間。

- **LiveBench** 依照該次評測的分類權重計算加權平均，滿分為 100。這一版的長程任務權重為 2，程式設計和設計能力各為 1.5，其餘各為 1。單項同分時，綜合分數高者在前。題庫與計分方式會改版，請在同一版內比較。
- **Epoch AI** 直接使用 Epoch Capabilities Index（ECI）排序。另列 AIME、GPQA Diamond、ARC-AGI-2 與 SWE-bench Verified。缺少成績時顯示「—」，只略過該項排名。相同開發者與模型名稱的別名保留較短代號。日期指鏡像取得資料的時間，個別測試可能更早完成。
- **Arena** 使用文字盲測總榜，保留快照中的推理設定、對戰次數、偏好評分和 95% 信賴區間。同名模型由鏡像合併。信賴區間重疊時，請謹慎解讀名次差距。

點選欄名或使用「篩選」可以切換單項排行。前三名與名次以全榜計算，搜尋、公司與收藏篩選僅作用於下方的表格。收藏與佈景保存在瀏覽器。比較清單依來源分開，在當次瀏覽期間切換榜單時保留。開放權重標示依來源授權與已知模型資訊判斷，實際使用需遵守各模型的授權。

## 自動更新如何運作

1. 畫面會立即顯示內建或瀏覽器已驗證的最近版本。連網時只檢查目前使用的榜單，預設成功後快取 6 小時。網頁持續開啟且可見時，到期會再次檢查。切回背景分頁時若已到期也會更新。
2. 展開「評分說明」按「重新檢查」可提早查詢。伺服器版在同一分鐘內共用一次手動查詢。快照服務本身也可能有快取。
3. 通過檢查後才整批換版。發布日期倒退、修訂號倒退、資料截斷或無效分數都會被拒絕。遇到錯誤會保留最近有效資料，15 分鐘後再試。更新失敗或資料日期較久時，首頁日期旁會顯示提醒。LiveBench 的提醒門檻為 60 天，另外兩榜為 14 天。
4. 新模型要等來源公開評測成績才會入榜。Epoch AI 和 Arena 採用資料中的開發者。LiveBench 以資料內的公司或可辨識的模型系列歸類，暫時無法辨識的項目會在評分說明列出筆數。全新系列可補在 `src/data/models.ts`。

上述日期代表目前內建版本。上游評測與公開鏡像的更新頻率各自不同。網頁關閉時不會在背景執行或修改儲存庫。若網路或瀏覽器阻擋公開來源，仍能查看已下載的資料。

## 本機開發與部署

使用 Node.js 24.5 以上版本和 npm。在專案根目錄執行以下指令。

```sh
npm ci
npm run dev
```

開發伺服器使用連接埠 3000。建置並執行正式服務時保留專案的 `src/`、`server/` 與相依套件。

```sh
npm test
npm run build
npm start
```

以 `PORT` 修改正式服務連接埠。可從 `GET /api/rankings?board=livebench`、`?board=epoch` 或 `?board=arena` 取得各榜資料。伺服器會在 `.rankai/` 依來源存放最近的有效快照，並合併同時進來的請求。純靜態 HTTPS 空間也可使用 `dist/`，當資料端點不存在時，瀏覽器會直接向公開鏡像查詢。

| 指令 | 用途 |
| --- | --- |
| `npm run snapshots` | 從三個來源重新取得資料並驗證，通過後寫入 `src/data/` 的內建快照 |
| `npm run portable` | 產生可連網更新的 `dist/RankAI.html` |
| `npm run offline` | 產生完全離線的 `dist/RankAI-offline.html` |
| `npm run package` | 依序測試、建置網站，並重新產生 `downloads/` 的兩份單檔版 |

## 資料出處與授權

網頁透過下列公開 GitHub 鏡像取得資料。伺服器與連網單檔版需要能透過 HTTPS 存取 `raw.githubusercontent.com`。直接讀取單檔時，請使用支援 Web Crypto 的瀏覽器。網站不會將搜尋字詞、收藏或比較清單傳給資料來源。

- [LiveBench](https://livebench.ai/) 經 [T-Lazo/ai-leaderboard-tracker](https://github.com/T-Lazo/ai-leaderboard-tracker/tree/main/data) 提供。核對鏡像清單、資料版本、模型數、檔案大小及 SHA-256，再使用同一版本的類別權重重算排名。雜湊值用來核對鏡像中的檔案一致性。鏡像異常或版本過舊時，Node 伺服器也會嘗試 LiveBench 主站。
- [Epoch AI](https://epoch.ai/eci) 經 [liyupi/ai-model-world](https://github.com/liyupi/ai-model-world/blob/main/data/models.json) 提供。只採用明確標記為 Epoch AI 的評測分數。
- [Arena 公開資料集](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) 經 [hyfbba/ai-ranking-tracker](https://github.com/hyfbba/ai-ranking-tracker/blob/main/data/text-latest.json) 提供。只讀取文字榜。

評測資料依 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授權整理、翻譯、去重與排名。金銀銅數字為此專案製作的 3D 算圖，波形為裝飾。圖示來自 Lobe Icons，商標屬於各自的所有人。套件、圖示與字型授權詳見 [第三方聲明](public/THIRD-PARTY-NOTICES.txt)。
