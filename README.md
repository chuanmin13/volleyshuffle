# VolleyShuffle

排球 play 場的三隊分隊、抽籤與積分網頁。完整規劃見 [PLAN.md](./PLAN.md)。

目前進度：階段 5，可以完整記錄一天的活動：第一輪名單、比分、下一輪分隊、抽籤和總積分。

## 開發

需要 Node.js 22.12 以上。

1. 複製 `.env.example` 為 `.env.local`，填入 Supabase 的 Project URL 和 publishable key。
2. 在 Supabase 的 SQL Editor，依檔名順序執行 `supabase/migrations` 裡的檔案，每個檔案只執行一次。

```bash
npm install
npm run dev
```

用手機測試時，手機和電腦連同一個 Wi-Fi，再打開終端機顯示的 Network 網址：

```bash
npm run build
npm run preview -- --host
```

## 檢查

```bash
npm run lint
npm test
npm run build
```

## 圖示

排球線條參考 [Lucide](https://lucide.dev) 的 `volleyball` 圖示（ISC 授權）。
