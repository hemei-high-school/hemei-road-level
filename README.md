# 和美道路層級畫圖板

社會探究與實作（走跳卡里善）課堂工具。各組在和美都市計畫區的地圖上沿道路畫線，線條代表什麼可以選三種：

1. **公路法**：國道／省道／縣道／鄉道／非公路
2. **都市計畫**：聯外道路／主要道路／次要及出入道路／細部計畫道路／層級未載明／廣場用地／道路表未列，另以綠框標綠園道用地（依和美主要計畫第四次通盤檢討道路編號表，表外的路另查細部計畫書）
3. **自訂**：自己命名、自選顏色（例如研究範圍、訪談路線）

選前兩種時，可以開「整區自動上色」，整張地圖依老師整理好的分類上色並附圖例，學生直接截圖或按「下載圖片」。「查路」工具可點一條路看它的公路身分與計畫編號。

- 網址：<https://hemei-high-school.github.io/hemei-road-level/>
- 純靜態網頁，沒有後端。作品存在各自瀏覽器的 localStorage，換電腦不會跟著走；交作業用「下載圖片」。

## 檔案

| 檔案 | 內容 |
|---|---|
| `index.html`、`assets/` | 前端（Leaflet、國土測繪中心 EMAP 底圖、沿道路找路沿用「和美路線里程尺」的做法） |
| `data/roads.js` | `tools/build.py` 產生，不要手改 |
| `tools/build.py` | OSM 路網＋分類 → `data/roads.js`；多段路的切點寫在 `HW_SPLITS`、`PL_SPLITS` |
| `tools/extract_boundary.py` | 由國土測繪中心 WMTS `nURBAN1`（非都市土地使用分區圖）圖磚的透明區反推都市計畫區界 |
| `tools/data/` | 原始資料：OSM（與里程尺同一份，2026-11-13）、`highway.json`／`road_id.json`（複製自 folldark/hemei-road-id `0b649d6`）、nURBAN1 圖磚 |

## 分類怎麼來的

- **公路法**：以 hemei-road-id 的 `highway.json` 為準（交通部 113-01-24 公告＋公路局 SHP 套疊 OSM 路名）。研究沒列、OSM 有 `ref` 的路依 ref 判斷；兩者都沒有的推論為非公路。
- **都市計畫**：hemei-road-id 的道路編號表對應。計畫區界外的路不標。
- **多段路**：用「與哪條路相交」切開，雙向分隔的路另一側用 30 公尺平行緩衝補上。切段結果在 `python3 tools/build.py` 的輸出裡逐段列出長度，可人工核對。
- **地圖上的虛線**＝推定（`likely`）或依 OSM 標註。

### 已知限制

- 彰美路在計畫書分屬綠園道1、6-16M、7-14M，沒有寫範圍。這裡推定兩個道周路口之間的舊市區段是 6／7 號（主要道路），其餘是綠園道1（聯外），地圖上以虛線表示。
- 鹿和路六段市區段（中正路口—道周路口）在第四次通檢由道路用地變更為廣場用地（廣3），所以道路表沒有編號，標「廣場用地」。
- 道路表未列的路由 Codex 查主要計畫、重製計畫圖與細13～17 等細部計畫書（`tools/codex/unlisted_task.md`、`unlisted_report.md`、`tools/data/unlisted_resolved.json`）：21 條找到對應（14 條細部計畫道路；和建路＝OSM 和健路、平林路＝平等路＋和林路東西段、義民路＝和潭路北段，均推定），39 條查不到、維持「道路表未列」。unknown 不等於非計畫道路。
- 細13 道路表的編號與寬度互相矛盾（細-10m-1、細-11m-1 寬度欄都是 9m），照原表編號。
- 綠園道是「用地」不是層級：道周路、鹿和路、彰美路的綠園道段同時是聯外道路，畫成層級線外側的綠框。
- 綠園道5～8 在 OSM 叫惠來路、惠來一路、惠來二路與一條無名路，位置由 Codex 依原細17細部計畫書圖面與長度推定（`tools/codex/greenway_report.md`），標為推定（虛線）。
- 89-8M 計畫書註明未開闢，OSM 上找不到可對應的路，地圖上沒有。
- 都市計畫區界是由圖磚反推的近似線（約 3.59 km²），不是樁位。

## 更新

```sh
python3 tools/build.py          # 改分類或切點後重建 data/roads.js
# 重做區界（需要 Pillow）：
python3 -m venv .venv && .venv/bin/pip install pillow && .venv/bin/python tools/extract_boundary.py
```

hemei-road-id 的研究資料更新時，把 `data/research/highway.json` 與 `data/roads.json` 複製到 `tools/data/` 再重建。
