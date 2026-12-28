# VolleyShuffle

排球 play 場的三隊分隊、抽籤與積分網頁。完整規劃見 [PLAN.md](./PLAN.md)。

目前進度：階段 1，核心邏輯與分隊測試頁。

## 開發

需要 Node.js 22.12 以上。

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
