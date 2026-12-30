# 開桌：旅遊分帳系統

出國時記下誰付了什麼，馬上知道誰要付給誰、刷哪張卡划算。

- 網址：https://hao-yuliu.github.io/Nono/
- 規格書：[PRD.md](PRD.md)
- 記帳、股票、外幣和分期在另一個網站：[個人資產](https://github.com/HAO-YULIU/Dedede)

## 有哪些功能

| 地方 | 內容 |
| --- | --- |
| 大廳 | 目前這趟旅程的登機證（有目的地風景）：第幾天、自己要付還是可收 |
| 旅程：支出 | 日期、金額、付款人、誰要分；平均分或每個人不一樣；用當天匯率換成台幣；一句話或用說的就能記；目的地天氣 |
| 旅程：結算 | 互相抵銷後誰付給誰，標記已還，複製結果 |
| 旅程：信用卡 | 海外回饋、手續費、回饋上限，刷哪張最划算 |
| 旅程：統計 | 依分類、日期、成員看花費，匯出 CSV，畫成旅行紀念圖 |
| 旅程：成員 | 綁定 Gmail，登入後一起記帳 |
| 朋友的桌子 | 約時間、投票選店、逐道分帳、公費、聊天室、手機通知 |
| 情侶世界 | 兩個人一起記帳、存錢、列清單 |

## 在自己的電腦執行

```bash
npm install
npm run dev          # 打開 http://localhost:5173
npm test             # 測試分帳、結算、回饋和匯率的計算，不連網路
npm run emulators    # 開本機的 Firebase 模擬器（需要 Java）
npm run test:rules   # 另開一個視窗，測試權限規則和通知，不會碰到正式資料
```

想用模擬器操作畫面：`VITE_EMULATOR=1 npm run dev`。

## 程式放在哪裡

| 檔案 | 內容 |
| --- | --- |
| `src/Trip.jsx`、`src/trip.js` | 旅程的畫面；結算、回饋和統計的計算 |
| `src/Pass.jsx`、`src/scenery.jsx`、`src/places.js` | 登機證、目的地風景、城市清單 |
| `src/say.js`、`src/weather.js`、`src/postcard.js` | 一句話記帳、天氣、旅行紀念圖 |
| `src/Lobby.jsx` | 大廳 |
| `src/Table.jsx`、`src/Meet.jsx`、`src/Bill.jsx` | 朋友的桌子、聚會和逐道分帳 |
| `src/rates.js` | 每日匯率 |
| `src/store.js`、`firestore.rules` | 讀寫雲端資料；權限規則 |
| `api/` | 放在 Vercel 的小程式：送手機通知，和替「個人資產」查股價、中獎號碼 |
| `tests/` | 自動測試 |

## 發布

在 GitHub 的 Actions 分頁選「GitHub Pages」，按「Run workflow」。測試通過才會更新網站。

注意：資料庫和《個人資產》共用，`firestore.rules` 是兩個系統完整的規則。要改規則時，兩個儲存庫的檔案要一起改，不能只留一邊的內容。
