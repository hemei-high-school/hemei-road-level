# 任務：在地圖上找出和美主要計畫的綠園道 5～8

## 背景
這個 repo 是「和美道路層級畫圖板」。道路資料是 OpenStreetMap（`tools/data/osm_roads.json`，Overpass 格式，每個 element 有 `id`、`geometry`（lat/lon 點列）、`tags`）。
和美主要計畫道路編號表裡有四條綠園道在 OSM 上沒有路名，所以目前無法上色：

| 編號 | 寬 | 長（公尺） | 起迄（計畫書原文） |
|---|---|---|---|
| 綠園道5-15M | 15 | 見表 | 自115號道路至綠園道8 |
| 綠園道6-15M | 15 | 132 | 自16號道路至綠園道8 |
| 綠園道7-15M | 15 | 見表 | 自115號道路至綠園道8 |
| 綠園道8-10M | 10 | 見表 | 自住宅區至116號道路（備註「原細17劃設」） |

已知對照：16號道路＝愛華路、仁壽路；綠園道1＝道周路、彰美路；綠園道3＝鹿和路；綠園道4＝和林路。
其餘編號與路名對照在 `tools/data/road_id.json`（每條路 `segments[].urbanPlan.code`）。「115號道路」「116號道路」不在主要計畫表內，可能是細部計畫編號，請在計畫書裡找。

## 來源
《變更和美主要計畫（第四次通盤檢討）（變更內容明細表新編號第3案、第4案）書》，和美鎮公所，114年3月，172 頁，有文字層：
https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000619.pdf
- 表2-4 道路編號表在 PDF 第 28～29 頁；交通系統計畫文字在第 22～24 頁；圖2-2 交通系統示意圖在第 31 頁。
- 綠園道 5～8 很可能在變更內容明細表、變更案說明、或圖面附近有前後文（例如「原細17」「公園用地變更為綠園道」等）。請全文搜尋「綠園道」「細17」「115」「116」並讀前後文。
- 可以用 `pdftotext -layout`、`pdftoppm -png -r 150 -f N -l N` 轉頁面圖來看圖面。下載到 `tools/codex/work/`（已在 .gitignore 外，請自行把 `tools/codex/work/` 加進 .gitignore，PDF 不可進版控）。

## 要你做的
1. 從計畫書找出四條綠園道各自的位置描述（起迄、沿哪裡、附近有什麼地標或分區），逐條附頁碼與原文摘錄。
2. 對到 `tools/data/osm_roads.json` 裡的 OSM way：列出 way `id`；如果只用到某條 way 的一部分，給出起訖點的 lat/lon（取該 way geometry 上的點）。OSM 上若根本沒有對應的路（例如綠園道是未開闢或是步道），請直接說明，並給出你從圖面推估的大致位置（lat/lon 點列）與推估方法。
3. 用 OSM 線段量出長度，與計畫書長度比對，寫出差距。
4. 每條給信心等級：`verified`（文字＋圖面都對得上）、`likely`（只有一邊或需要推論）、`unverified`。

## 產出
- `tools/data/greenway_5_8.json`，格式：
```json
{"source":"…PDF 網址…","items":[{"code":"綠園道5-15M","width_m":15,"length_m":0,"fromTo":"…","location":"白話位置描述","evidence":[{"page":0,"quote":"…"}],"osm":[{"way":123,"from":[24.1,120.5],"to":[24.1,120.5]}],"estimated_polyline":null,"osm_length_m":0,"confidence":"likely","notes":"…"}]}
```
- `tools/codex/greenway_report.md`：繁體中文（台灣用語）報告，寫查了哪些頁、怎麼判斷、哪些是推論、還有什麼疑義。

## 限制
- **不要啟動任何瀏覽器（含 Playwright、headless Chrome）**，會讓使用者電腦跳當機通知。
- 不要修改 `tools/build.py`、`assets/`、`index.html`、`data/`；只新增上面兩個產出檔與 .gitignore 一行。不要 git commit。
- 每完成一條綠園道就先寫進 JSON，避免中途用量用完全部白做。
- 推論要標明是推論，不要把推估寫成確定。
