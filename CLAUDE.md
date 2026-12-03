# 數方形：給 Claude 的工作規則

## 工作方式
- 先提出修改方案，等我同意後才動手改程式。
- 對象是程度較弱的學生（扶助班、原民班），大多用手機；介面文字要簡單白話。

## 每次更新必做
1. version.js：調高 APP_VERSION，在 CHANGELOG 最上面加一筆（老師看得懂的白話）。
2. index.html、practice.html：所有 ?v= 改成同一個新版本號（防止瀏覽器快取）。
3. 不要修改 config.js（Firebase 設定）。
4. 有動到資料結構或權限時，一併檢查 database.rules.json。

## 架構重點
- 老師主畫面是裁判：誰先搶到（收到後等 0.3 秒，依伺服器時間排先後）、8 秒超時、3 秒後判定、加分，全部由主畫面寫進 rooms/{code}/game。
- 學生只能寫 players/{自己}、buzz/{qk}/{自己}（state 為 play 且沒被鎖住時）、ans/{qk}/{自己}（輪到自己時，每題一次）。
- game.state：lobby → count（3 秒倒數）→ play ⇄ buzz → judge → play（答錯）或 solved（答對）；over（時間到、全部答錯、老師公布）；end。
- 盤面在資料庫裡是字串 "12.0|3405"（. 是缺格），答案由各端自己算。

## 測試
- 網址加 ?mock=1 是本機測試模式，同一瀏覽器多分頁可模擬多人。
- 改完要實際跑一次相關流程再交付。
