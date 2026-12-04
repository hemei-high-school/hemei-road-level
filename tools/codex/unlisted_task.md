# 任務：補齊和美都市計畫區內「沒有計畫道路資訊」的路

## 背景
這個 repo 是「和美道路層級畫圖板」。道路線形來自 OpenStreetMap（`tools/data/osm_roads.json`，Overpass 格式，每個 element 有 `id`、`geometry`、`tags`）。
每段路依和美主要計畫第四次通盤檢討的「表2-4 道路編號表」標上都市計畫層級（聯外道路／主要道路／次要及出入道路）。路名與計畫編號的對照在 `tools/data/road_id.json`（`roads[].segments[].urbanPlan`）。
都市計畫區界在 `tools/data/plan_boundary.json`（由圖磚反推的近似線，約 3.59 km²，不是樁位，邊界附近可能誤差數十公尺）。

目前計畫區內有一批路對不到道路編號表，地圖上標成「道路表未列」。清單在 `tools/codex/unlisted_roads.json`（已排除「巷／弄」與短於 40 公尺的 service 路；每筆有 OSM `way`、`name`、`len_m`、一個座標 `mid`）。另外有幾個特定問題：

1. **鹿和路六段市區段**（中正路口—道周路口，OSM way 260311688，約 442 公尺）：道路編號表找不到。請確認它在計畫書裡是哪個編號（例如是否是某條主要／次要道路、是否改名、是否屬細部計畫）。
2. **道路表有、OSM 沒有這個路名**：平林路、和建路、義民路、計畫道路 89-8M。請找出它們在 OSM 上對應哪條 way（OSM 可能用不同名字或沒名字；例如 OSM 有「和健路」way 260451470，是否就是計畫書的「和建路」？）。各自的起迄與寬度在 `road_id.json` 和道路編號表裡。
3. **清單中的其他路**：判斷每一條屬於下列哪種：
   - `main_plan`：其實就是道路編號表裡的某一號（路名不同、或是延伸段），給出編號
   - `detail_plan`：細部計畫劃設的道路（給細部計畫名稱與道路編號，例如「細10M-1」）
   - `not_plan`：現有巷道或私設通路，不是計畫道路
   - `outside`：其實在計畫區外（區界誤差造成）
   - `unknown`：查不到，說明查了什麼
4. **彰美路**（若有餘力）：計畫書只說彰美路分屬綠園道1、6-16M、7-14M。若能從計畫書或圖面找出 6、7 號在彰美路上的實際範圍，請寫出依據。目前推定：兩個道周路口之間的舊市區段是 6／7 號，其餘是綠園道1。

## 來源
- 《變更和美主要計畫（第四次通盤檢討）（變更內容明細表新編號第3案、第4案）書》，114年3月，有文字層：
  https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000619.pdf
  表2-4 道路編號表在 PDF 第 28～29 頁；交通系統文字第 22～24 頁；圖2-2 交通系統示意圖第 31 頁。
- 原細17細部計畫書（上一輪已用過）：https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000082.pdf
- 彰化縣都市計畫網 urbangis.chcg.gov.tw 上還有其他和美的細部計畫、個案變更、擬定細部計畫書（檔名同樣是 `PF0000020xxxxx.pdf`）。請找出與和美有關的計畫書清單（例如網站的查詢頁、計畫書目錄），挑跟上面這些路相關的去讀。若網站查詢需要 JavaScript 而抓不到，請說明，改用主要計畫書內提到的細部計畫名稱與文號去推。
- 可以用 `pdftotext -layout`、`pdftoppm -png -r 150 -f N -l N` 轉頁面圖來看圖面。下載到 `tools/codex/work/`（已在 .gitignore，PDF 不可進版控）。
- 前一輪的做法與格式可參考 `tools/codex/greenway_task.md`、`tools/codex/greenway_report.md`、`tools/data/greenway_5_8.json`。

## 要你做的
- 先做第 1、2 項（最重要），再做第 3 項（從長的、有路名的先做），最後第 4 項。
- 每條附計畫書頁碼與原文摘錄；推論要明說是推論。
- 給信心等級：`verified`（文字＋圖面都對得上）、`likely`（只有一邊或需要推論）、`unverified`。

## 產出
- `tools/data/unlisted_resolved.json`，格式：
```json
{"sources":[{"title":"…","url":"…"}],
 "items":[{"way":[260311688],"osm_name":"鹿和路六段","category":"main_plan","plan_code":"…","plan_name":"…","role":"聯外道路|主要道路|次要及出入道路|細部計畫道路|null","width_m":0,"evidence":[{"doc":"…","page":0,"quote":"…"}],"confidence":"likely","notes":"…"}],
 "missing_in_osm":[{"plan_name":"和建路","plan_code":"…","way":[260451470],"from":[24.1,120.5],"to":[24.1,120.5],"confidence":"likely","notes":"…"}],
 "changmei":{"finding":"…","evidence":[],"confidence":"unverified"}}
```
  `role` 只能用上面列的字串；`way` 是陣列（一條路可能多條 way）。若只用到 way 的一部分，用 `from`／`to` 給 geometry 上的點。
- `tools/codex/unlisted_report.md`：繁體中文（台灣用語）報告，寫查了哪些文件哪幾頁、怎麼判斷、哪些是推論、還有什麼疑義，最後列一張總表。

## 限制
- **不要啟動任何瀏覽器（含 Playwright、headless Chrome）**，會讓使用者電腦跳當機通知。用 curl 抓網頁與 PDF。
- 不要修改 `tools/build.py`、`assets/`、`index.html`、`data/`、`tools/data/` 既有檔案；只新增上面兩個產出檔。不要 git commit。
- 每查完一條就先寫進 JSON，避免中途用量用完全部白做。
- 推論要標明是推論，不要把推估寫成確定。
