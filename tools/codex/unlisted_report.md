# 和美都市計畫「道路表未列」查核報告

*查核日期：2026-12-04*

## 主要結論

60 個輸入 way 已全部納入 `tools/data/unlisted_resolved.json`：7 筆 `main_plan`（其中1筆其實是廣場用地）、14 筆 `detail_plan`、39 筆 `unknown`。信心為10筆 `verified`、11筆 `likely`、39筆 `unverified`。這是「逐筆完成查核並保留疑義」，**不表示60筆都已辨識出法定身分**。

1. **鹿和路六段中正路口至道周路口，是主要計畫「廣3」廣場用地的一部分。** 因此在表2-4找不到道路編號，原因並非漏抓細部計畫。JSON保留 `role=null`，不可當成「主要道路」或「聯外道路」上色。
2. **和建路56-10M，推定是 OSM 和健路260451470。** 路口、方向及395m／401.2m長度吻合，但沒有查得更名或勘誤文件，不能直接宣稱「和建」是錯字。
3. **平林路26-10M，推定包含 OSM 平等路及和林路東西向段；義民路66-10M，推定是和潭路北段。** 名稱與計畫書不同，詳下方分段說明。
4. **89-8M明載未開闢。** 圖上能辨識規劃走廊，但現有OSM資料未找到可核實的完整對應way；不硬套孝悌路。
5. 和健一街、和健二街、和愛街、和旺街、忠仁街、忠愛街、惠來五街等，確實涉及細部計畫。**同一way可能跨兩個編號**，不能只做路名一對一配對。
6. 彰美路6／7的南北順序已由文字確認，精確共同界點仍未證實，未輸出推估座標。

## 方法、範圍與資料語意

遵守任務限制：未啟動瀏覽器、Playwright或headless Chrome；網頁與PDF均透過 `curl` 下載，暫存於已忽略的 `tools/codex/work/`。文字以 `pdftotext -layout` 擷取；使用 `pdftoppm` 轉圖後目視比對。早期掃描本另試Tesseract繁體中文OCR；直排與舊掃描辨識差，最終使用肉眼核對的頁面文字，不將OCR亂碼當原文。

文內「PDF第N頁」及JSON的 `evidence.page` 都從PDF第一頁開始計數，不是書頁。文字摘錄只正規化空白、換行與表格分欄；圖面讀值／空間描述另外標 `kind=figure_description`，**不是計畫書逐字原文**。

用本地OSM geometry重畫參考圖，辨識路口及線形；長度以Haversine逐點加總。沒有建立樁位或地籍的精確套繪，因此僅靠線形／長度／起迄推論的個案為 `likely`。`verified` 表示本次文字與圖面一致，仍不表示法律界址鑑定。

輸入60筆的 `len_m` 多為近似計畫界內的裁切統計；不是整條OSM way的長度。`mid` 也不能當真正幾何中心。特別是東光路、孝義路等長way，不可把清單顯示的短段長度套到全way。JSON以 `input_len_m`、`input_mid` 保留其原始語意。

`unknown` 不等於 `not_plan`。本次沒有足夠證據判任何整個輸入way為私設通路或計畫區外，故不為了用齊分類而填 `not_plan`／`outside`。若確實要區分既成道路與私設通路，還需建築線、地籍及主管機關資料。

**分類例外：** 原需求的五種分類沒有「主要計畫廣場用地」。為保留已查明的重要結果，鹿和路一筆使用 `category=main_plan`、`plan_code=廣3`，並增加 `facility_type=廣場用地`，`role`與`width_m`均為null。這是主要計畫公共設施對應，**不是道路表號碼**。下游不可把所有main_plan無條件當道路分級。

寬度未知／不適用一律null，沒有用0m冒充未知。`segments`與`from`／`to`點皆取自原OSM geometry；細部計畫編號以計畫名稱作命名空間，避免把不同計畫的「細8M-1」混成一條。

## 查詢入口與實際讀取文件

官方入口從根頁JavaScript轉址 `/warehouse`，再連到 [都市計畫案查詢](https://urbangis.chcg.gov.tw/urban113/PLANS)。查詢是伺服器端POST，**可以用curl查，不是因JavaScript而查不到**：

```sh
curl -sSL -c tools/codex/work/cookies.txt \
  https://urbangis.chcg.gov.tw/urban113/PLANS -o tools/codex/work/form.html
# 從HTML取 __RequestVerificationToken，搭配同一份cookie送出：
curl -sSL -b tools/codex/work/cookies.txt \
  --data-urlencode "__RequestVerificationToken=<剛取得的表單值>" \
  --data-urlencode 'queryBase.pparea=04' \
  --data-urlencode 'PageIndex=1' \
  https://urbangis.chcg.gov.tw/urban113/PLANS
```

單純GET `queryBase.pparea=04` 不會套用篩選；需POST表單。逐頁取第1～6頁，共53筆，另讀各案Details頁的PDF連結，完整目錄見後文。它是網站本次回傳的目錄，不能保證涵蓋所有歷史紙本，也包含公開展覽案；公開展覽不等於發布實施。

| 代號（檔名尾碼） | 文件與實際檢查範圍 | 用途／限制 |
| --- | --- | --- |
| 主619 | 114年3月主要計畫書：PDF10～11、17、22～24、27～31；全文搜尋路名與細部計畫沿革 | 變更沿革、表2-4、功能層級、廣場表及總圖 |
| 重586 | 111年11月重製計畫書：PDF21～22、39～41、53；全文檢索26、56、66、89與道路表 | 舊表名稱、重製前後比較；舊綠園道2長度欄有430／190等不一致，不能拿舊表數字倒推市區段 |
| 圖752 | 同案單頁核定計畫圖（PDF1），整圖及西北、東北、中心、東側、西南局部目視 | 可讀道路圓圈號碼、廣3、細十三／十四／十六／十七與用地界線；沒有樁位套繪 |
| 細17／082 | PDF33、38、40～43 | 惠來五街及西南兩條8m道路；與前輪結論交叉比對 |
| 細16／081 | PDF42～44 | 忠仁街、忠愛街的迴路及8m分段 |
| 細15／078 | PDF41～43 | 德園街、惠安街的9m道路及起迄 |
| 細14／479 | 掃描本PDF4～6目錄、40～47，重點41～43 | 和旺／和愛／和健一、二街；圖六可讀細1～4 |
| 細13／074 | 掃描本PDF2～6、18～28，重點19、21 | 惠文／惠民／惠中街候選；未找到可讀的逐條編號圖；表內編號與寬度不一致 |
| 細4／058 | 掃描本PDF2～6、28～34、36～38 | 愛新路附近原公兒五個案，圖五-五標49、50及41，無法補齊本次剩餘way |
| 細6／060 | 掃描本PDF2～6、20～23、29～38，重點34～35 | 愛和路、仁壽路附近原公兒九個案，文字列4m出入路；未對上本次剩餘way |
| 原公三／064 | 掃描本PDF2～6、34～37 | 讀目錄與部分管制頁，未完成足以配對剩餘way的圖面查核，不作肯定證據 |
| 063、059、069 | 已下載；僅PDF2～6目錄／摘要OCR試讀 | 掃描及直排辨識品質差，不能聲稱已全文查完 |
| 547、487 | 已下載並嘗試全文擷取 | 舊字型編碼錯誤；未以亂碼作證據，也未完成全本OCR |

上述最後四列是如實揭露查核深度，並不算已排除所有細部計畫可能性。來源URL及所用肯定證據的完整文件名稱都在JSON `sources` 中；未採為證據的目錄個案仍可由下方目錄回查。

## 第1項：鹿和路六段市區段

way260311688兩端為 `[24.1120571,120.4969906]`、`[24.1086135,120.4948710]`，對應中正路口至道周路口。

- 主619 PDF10（書頁1-3），表1-1核定編號3，位置列「倡和街、中正路、中山路、鹿和路」，變更列「道路用地→廣場用地」；理由摘錄：「故變更部分道路用地為廣場用地，以建構完整的開放空間系統」。這是變更沿革，不能只靠它辨識整段範圍。
- 同書PDF27（2-11），表2-3明載「廣3　1.74　文(小)1東側」。這個1.74公頃是整個廣3的面積，不是單一鹿和路段。
- 圖752 PDF1，在文(小)1東側的紫紅色帶標「廣3」，沿鹿和路向西南延伸至綠園道2交會處；主619 PDF30圖2-1亦可辨同一紫紅色帶。與上述OSM路口及彎折線形一致。

結論為 `verified`。它屬主要計畫廣場用地，不是主要／次要道路，也不是細部計畫道路。**實際仍可行車的道路與都市計畫法定用地名稱可以不同。** 任務限定的role無廣場類別，所以保留null。

## 第2項：道路表有、OSM沒有同名

| 計畫名稱／編號 | OSM候選及採用範圍 | 文字證據 | 判斷 |
| --- | --- | --- | --- |
| 平林路26-10M | 平等路127304725全線＋和林路273431212東西向段，西端取`[24.113984,120.4890401]`轉角；南北向尾段排除 | 主619 PDF28：「自24號道路至55號道路　10　535　平林路」；重586 PDF21舊表同號備註「和林路」 | `likely`；核定圖26號由24號向西、跨綠園道1接綠園道4北端。主619 PDF10另記26號部分變為綠園道，因此表列55起迄須連同沿革讀，不能拿整條和林路納入26 |
| 和建路56-10M | 和健路260451470，鹿和路口`[24.1055197,120.4927971]`至西端`[24.1064415,120.4889757]` | 主619 PDF29：「自綠園道3至計畫區西側　10　395　和建路」 | `likely`；核定圖56號走廊吻合，OSM401.2m；向西延伸的273431196不納入 |
| 義民路66-10M | 和潭路127214698，德美路`[24.1175006,120.4987062]`至北端`[24.1205643,120.499593]` | 主619 PDF29：「自10號道路至計畫區北側　10　342　義民路」 | `likely`；核定圖66號在細十三東側，向北至界，OSM354.5m；不含德美路以南和潭路 |
| 89-8M | 未找到完整現況way，`way=[]`、座標null | 主619 PDF29：「自82號道路至79號道路　8　104　(未開闢)」 | `unverified`僅指OSM配對；計畫存在及表列未開闢有文字依據。孝悌路彎折短巷不完整接79號，未強配 |

平林、和建、義民均沒有取得路名更名公告或官方勘誤，因此保留推論層級。`from`／`to`是可重現的OSM點，並非已測定的計畫界址。

## 第3項：已找到的細部計畫及其他對應

### 原細17：惠來五街及南側兩條無名路

082 PDF41（37頁）：「劃設南北向10米細部計畫道路（細10M-1）」；同頁南側「細8M-1、細8M-2」。PDF42表5-3依序為249、190、142m；PDF40圖5-2及PDF43圖5-3可辨同一線形。

- 惠來五街717475004＝細10M-1，10m，OSM約261m。
- 無名717475006＝細8M-1，8m，OSM約184m。
- 無名717475005＝細8M-2，8m，OSM約144m。

三者文字＋圖面一致，列 `verified`。無名403642441在仁愛路北側，**不能把細17主線向北延伸套給它**。

### 原細16：忠仁街、忠愛街

081 PDF42（38頁）：「以細8M-1、細8M-2、細8M-3道路形成迴路」。PDF43表5-3列細8M-1：孝文路至細8M-2，187m；細8M-2：48m；細8M-3：185m。PDF44圖5-3可讀各編號。

忠仁街761375288的北側長支線是細8M-1，東側短連接線是細8M-2，分界使用geometry轉角`[24.1089709,120.5062135]`。忠愛街761375289是細8M-3。均為8m、`verified`。東光路從附近向東延伸，但不是48m的細8M-2。

### 原細15：德園街、惠安街

078 PDF42表5-3：「細9M-1　10-16M(德美路)　德美公園　9　75」；「細9M-2　64-10M(和頭路)　計畫區內公(兒)用地　9　64」。PDF43圖5-3顯示兩條獨立進入公園的道路。

推定德園街264569930為細9M-1、惠安街264569931為細9M-2，均9m。OSM現況約81／57m與表75／64m有差距，端點未以樁位確認，列 `likely`。

### 原細14：和旺、和愛、和健一、二街

479掃描本PDF41（35頁）底至42（36頁）上：「細-1號道路與細-4號道路為10公尺寬」；「細-2號道路與細-3號道路為8公尺寬」。PDF43圖六標示細-1至細-4，與現況路口吻合：

| OSM | 細部編號 | 寬度 | 分段 |
| --- | --- | --- | --- |
| 和旺街273443736 | 細-1 | 10m | 東西向北側支線 |
| 和愛街273443735 | 細-3 | 8m | 東西向中段支線 |
| 和健一街273443737 | 細-2 | 8m | 東側南北線 |
| 和健二街761399900 | 細-1、細-4 | 10m | 和愛街口`[24.1065731,120.4919087]`以北細-1、以南細-4 |

均列 `verified`。原圖寫「細-1」等，不把它自行改名成另一套「細10M-1」。這四條與作為區界的主要計畫56號和健路不同。

### 原細13：惠文、惠民、惠中街

074掃描本PDF19（10頁）文字：「南北向則配置一條9m計畫細部道路，一條8m細部計畫道路」。PDF21（12頁）表五-五-一實際列：

| 原表編號（照錄） | 寬度欄 | 長度欄 | OSM推定 |
| --- | --- | --- | --- |
| 細-8m-1 | 8m | 164m | 惠民街264569938（約163m） |
| 細-10m-1 | 9m | 172m | 惠文街264569937（約171m） |
| 細-11m-1 | 9m | 53m | 惠中街761375305（約57m） |

核定重製圖細十三區位與三條現況線吻合，但未取得可讀逐條編號圖，因此三筆均為 `likely`。**細-10m-1、細-11m-1的編號與寬度欄矛盾，不能擅自把9m改成10或11m。** 已保留原表異常，後續宜向公所索取核定圖確認。

### 主要計畫其他候選

仁里路448505434推定是42-10M的南側東西向段：主619 PDF28「自50號道路至15號道路　10　482　愛鄉路」。OSM愛鄉路127470637從仁親路50向南，再由仁里路接愛國路15；合計約495m，核定圖同樣為先向南再向東的路形，列 `likely`。

無名260412033、52073334為鹿和路／道周路路口槽化支線，推定落在綠園道2與1交會處，列綠園道2候選、`likely`；25m是整個計畫走廊寬，並非各支線的現況寬。未有樁位證據可細分支線實際屬哪一側用地。

### 仍未辨識的39筆

全部逐way保留於JSON並附查核範圍。一般已查主619 PDF22～24、28～31及核定重製圖；有名路另依名稱與路口檢核。未知筆引用主619 PDF24的道路層級說明及PDF29樁位長度註記，只是說明檢查背景與限制，**不是證明該路是計畫道路或私路的原文**。

主要未解群組包括七寮路5筆、仁中／仁和、和善東／和安、德美路以南和潭路2筆、大佃、孝基／孝思／孝悌／孝昌、東側邊界孝義／東光、舊市區與美寮路周邊無名小路。尚需補細2、細5及其他早期個案的清晰核定圖、部分住宅區建築線與最新樁位，才能將unknown分成detail_plan或not_plan。不能用OSM的service、living_street標籤判斷法定身分，也不能用近似界線的數十公尺誤差宣稱整way在區外。

## 第4項：彰美路6／7

主619 PDF23（2-7）原文：

> 6號道路(彰美路)：北接至7號道路(彰美路)，南至接綠園道1(彰美路)，計畫寬度為16公尺，長度約為526公尺。
>
> 7號道路(彰美路)：北接至綠園道1(彰美路)，南至接6號道路(彰美路)，計畫寬度為14公尺，長度約為1,134公尺。

這證實6在南、7在北，但不提供共同分界的路口名稱。圖752可讀出兩個編號；本次依周邊道路及OSM嘗試辨識，仍未形成足以可靠交付的共同界點。尤其綠園道1還包含彰美路、分隔車道與路口槽化線，**用526或1,134m沿OSM倒量不能作定案依據**。JSON範圍信心保留 `unverified`，不寫猜測座標。

## 後續查證優先順序與交付限制

1. 向公所索取廣3、26、66、89及彰美6／7的核定樁位或清晰地籍套繪，確認OSM切分點；89須另查現況是否已於表列基準後開闢。
2. 查平林／平等、和建／和健、義民／和潭的正式路名或勘誤。本文僅提出空間對應，沒有證實更名。
3. 核對細13表五-五-一編號與9m寬度矛盾，取得逐條道路圖；補細2、細5與本次僅讀目錄的早期個案。
4. 若要把unknown正式轉成not_plan，需用建築線、地籍／既成道路資料確認，不能只看總圖沒有畫路。

本次依明確限制只新增JSON與本報告，沒有修改build.py、assets、index.html、data或既有tools/data檔案；沒有commit，也沒有另寫Obsidian或其他交付檔。資料格式、60筆覆蓋、way存在、from/to／segments座標及來源頁次另作本地檢核。PDF及中間圖不納入版控。

## 官方查詢回傳的和美計畫案目錄（53筆）

以下每案Details頁均已取得；「計畫書」欄優先列Final的PF000002檔，只有Public者明標公展。目錄不是53本全部讀完的聲明，實際閱讀深度以上表為準。

| 案號 | 計畫名稱 | 計畫書 |
| --- | --- | --- |
| [565](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/565) | 擬定和美都市計畫(原「市二」市場用地變更為商業區)細部計畫案 | [PF000002000620](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000620.pdf) |
| [566](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/566) | 擬定和美都市計畫(原「市五」市場用地變更為商業區)細部計畫案 | [PF000002000621](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000621.pdf) |
| [710](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/710) | 變更和美主要計畫(第四次通盤檢討)(變更內容明細表新編號第3案、第4案)案 | [PF000002000619](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000619.pdf) |
| [658](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/658) | 「擬定和美都市計畫停車場用地(停4)（土地使用分區管制要點）案」 | [PF000002000604](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000604.pdf) |
| [659](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/659) | 公告公開展覽「擬定和美都市計畫（原博物館用地變更為住宅區）細部計畫」計畫書、圖，並舉辦公開說明會。 | [PP000001000152](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Public/PP000001000152.pdf)（公展）、[PP000004000141](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Public/PP000004000141.pdf)（公展）、[PP000005000118](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Public/PP000005000118.pdf)（公展） |
| [544](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/544) | 變更和美主要計畫（都市計畫圖重製專案通盤檢討）案 | [PF000002000586](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000586.pdf) |
| [640](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/640) | 變更和美主要計畫（第四次通盤檢討）（變更內容明細表新編號第6案）（竹營段798-11）案 | [PF000002000559](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000559.pdf) |
| [522](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/522) | 擬定和美都市計畫（原公兒一變更為住宅區）細部計畫案 | [PF000002000546](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000546.pdf) |
| [630](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/630) | 變更和美都市計畫（第四次通盤檢討）（變更內容明細表編號第5案） | [PF000002000544](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000544.pdf) |
| [537](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/537) | 擬定和美細部計畫（土地使用分區管制要點）案 | [PF000002000547](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000547.pdf) |
| [538](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/538) | 變更和美主要計畫（第四次通盤檢討）案 | [PF000002000487](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000487.pdf) |
| [533](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/533) | 擬定和美都市計畫（部分農業區為乙種工業區）（配合台灣百和工業股份有限公司擴廠）案 | [PF000002000483](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000483.pdf) |
| [596](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/596) | 變更和美都市計畫（部分農業區為乙種工業區）（配合台灣百和工業股份有限公司擴廠）案 | [PF000002000511](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000511.pdf) |
| [452](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/452) | 變更和美都市計畫（郵政事業土地專案通盤檢討）案 | [PF000002000085](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000085.pdf) |
| [440](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/440) | 變更和美都市計畫(修正博物館用地之事業及財務計畫)案 | [PF000002000084](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000084.pdf) |
| [179](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/179) | 變更和美都市計畫(配合中華電信股份有限公司用地專案通盤檢討) | [PF000002000083](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000083.pdf) |
| [429](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/429) | 擬定和美都市計畫(原公(兒)六、94-8M計畫道路、住宅區【附一】變更為住宅區【附(一)】)細部計畫案 | [PF000002000081](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000081.pdf) |
| [430](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/430) | 擬定和美都市計畫(原公七、廣(停)六、92-10M、93-10M計畫道路、住宅區【附一】變更為住宅區【附(一)】)細部計畫案 | [PF000002000082](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000082.pdf) |
| [428](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/428) | 變更和美都市計畫(第三次通盤檢討)(變更內容明細表第五案) | [PF000002000080](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000080.pdf) |
| [284](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/284) | 變更和美都市計畫(第三次通盤檢討)(變更內容明細表第二案) | [PF000002000079](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000079.pdf) |
| [418](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/418) | 擬定和美都市計畫(原公兒二、住宅區【附一】變更為住宅區【附(一)】)細部計畫案 | [PF000002000078](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000078.pdf) |
| [416](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/416) | 變更和美都市計畫(第三次通盤檢討)(變更內容明細表第六案) | [PF000002000077](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000077.pdf) |
| [417](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/417) | 擬定和美都市計畫(原公五、廣停五、住宅區【附五】變更為住宅區【附(一)】)細部計畫案 | [PF000002000479](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000479.pdf) |
| [415](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/415) | 變更和美都市計畫(第三次通盤檢討)(變更內容明細表第一案) | [PF000002000075](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000075.pdf) |
| [392](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/392) | 擬定和美都市計畫(原公一、91-10M計畫道路、住宅區【附一】變更為住宅區【附(一)】)細部計畫案 | [PF000002000074](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000074.pdf) |
| [391](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/391) | 變更和美都市計畫(第三次通盤檢討)(變更內容明細表第四案) | [PF000002000073](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000073.pdf) |
| [367](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/367) | 變更和美都市計畫（部分乙種工業區為道路用地）－供縣138線使用案 | [PF000002000072](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000072.pdf) |
| [365](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/365) | 變更和美都市計畫(第三次通盤檢討)案 | [PF000002000071](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000071.pdf) |
| [356](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/356) | 變更和美都市計畫(部分農業區為污水處理場用地)案 | [PF000002000070](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000070.pdf) |
| [355](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/355) | 擬定和美都市計畫(原「公兒七」鄰里公園兼兒童遊樂場變更為住宅區)細部計畫案 | [PF000002000069](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000069.pdf) |
| [112](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/112) | 擬定和美都市計畫（原「市六」市場用地變更為商業區）細部計畫案 | [PF000002000067](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000067.pdf) |
| [113](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/113) | 擬定和美都市計畫（原「站一」車站用地變更為住宅區）細部計畫案 | [PF000002000066](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000066.pdf) |
| [114](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/114) | 擬定和美都市計畫（原「公六」公園用地變更為住宅區）細部計畫案 | [PF000002000068](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000068.pdf) |
| [111](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/111) | 變更和美都市計畫﹝文小用地為文高用地﹞案 | [PF000002000065](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000065.pdf) |
| [110](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/110) | 擬定和美都市計畫（原「公三」公園用地變更為住宅區）細部計畫案 | [PF000002000064](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000064.pdf) |
| [109](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/109) | 擬定和美都市計畫（原「公兒三」用地變更為住宅區）細部計畫案 | [PF000002000063](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000063.pdf) |
| [108](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/108) | 變更和美都市計畫﹝文高用地為文小用地﹞案 | [PF000002000062](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000062.pdf) |
| [106](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/106) | 擬定和美都市計畫（原「公兒九」變更為住宅區）細部計畫案 | [PF000002000060](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000060.pdf) |
| [107](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/107) | 擬定和美都市計畫（部分原「機一」機關用地變更為住宅區）細部計畫案 | [PF000002000061](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000061.pdf) |
| [105](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/105) | 擬定和美都市計畫（原「公兒五」變更為住宅區）細部計畫案 | [PF000002000059](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000059.pdf) |
| [104](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/104) | 擬定和美都市計畫（原「公兒八」變更為住宅區）細部計畫案 | [PF000002000058](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000058.pdf) |
| [103](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/103) | 變更和美都市計畫（第二次通盤檢討）案 | [PF000002000057](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000057.pdf) |
| [102](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/102) | 擬定和美都市計畫（原「機三」機關用地變更為住宅區）細部計畫案 | [PF000002000056](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000056.pdf) |
| [101](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/101) | 擬定和美都市計畫（原計畫市三、公四用地變更為商業區）細部計畫案 | [PF000002000055](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000055.pdf) |
| [100](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/100) | 變更和美都市計畫（第一期公共設施保留地專案通盤檢討）案 | [PF000002000054](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000054.pdf) |
| [99](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/99) | 變更都市計畫（部份機關用地、住宅區變更為道路用地暨部份道用地變更為住宅區、機關用地）案 | [PF000002000053](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000053.pdf) |
| [98](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/98) | 變更和美都市計畫（第一次通盤檢討）案 | [PF000002000052](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000052.pdf) |
| [97](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/97) | 彰化縣和美都市計畫和美段266號等15筆土地變更為工業區案 | [PF000002000360](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000360.pdf) |
| [96](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/96) | 彰化和美都市計畫「公八」部份變更為加油站用地案 | [PF000002000359](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000359.pdf) |
| [95](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/95) | 和美都市計畫案 | [PF000002000051](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Final/PF000002000051.pdf) |
| [519](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/519) | 擬定和美都市計畫（部分農業區為乙種工業區）（配合台灣百和工業股份有限公司擴廠）細部計畫案 | [PP000001000056](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Public/PP000001000056.pdf)（公展） |
| [578](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/578) | 變更和美主要計畫（第四次通盤檢討）（依內政部都市計畫委員會第920次會議決議再公開展覽）案 | [PP000001000104](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Public/PP000001000104.pdf)（公展） |
| [579](https://urbangis.chcg.gov.tw/urban113/PLANS/Details/579) | 擬定和美細部計畫（土地使用分區管制要點）（依彰化縣都市計畫委員會第244次會議決議再公開展覽）案 | [PP000001000105](https://urbangis.chcg.gov.tw/urbanfiles/Plans/Public/PP000001000105.pdf)（公展） |

## 60筆輸入查核總表

「主」為PF000002000619，「圖752」為PF000003000752單頁；其他數字為同前綴PF000002000檔名尾碼。所有頁數均為PDF頁次。unknown列的頁碼是查閱／限制背景，不是肯定身分的證據。

| OSM路名 | way | 分類 | 計畫編號／寬度 | 信心 | 頁碼與判斷重點 |
| --- | --- | --- | --- | --- | --- |
| 七寮路 | 127470690 | unknown | — | unverified | 主 p.24、主 p.29；比對主計畫表2-4、圖2-1/2-2及核定重製圖；數條斷續現況路分布在仁昌路南側、仁愛路北側，未見七寮路之編號對照。原細17僅在仁愛路以南，不能因鄰近而套用細17。 |
| 七寮路 | 717475000 | unknown | — | unverified | 主 p.24、主 p.29；比對主計畫表2-4、圖2-1/2-2及核定重製圖；數條斷續現況路分布在仁昌路南側、仁愛路北側，未見七寮路之編號對照。原細17僅在仁愛路以南，不能因鄰近而套用細17。 |
| 七寮路 | 717475001 | unknown | — | unverified | 主 p.24、主 p.29；比對主計畫表2-4、圖2-1/2-2及核定重製圖；數條斷續現況路分布在仁昌路南側、仁愛路北側，未見七寮路之編號對照。原細17僅在仁愛路以南，不能因鄰近而套用細17。 |
| 七寮路 | 979647499 | unknown | — | unverified | 主 p.24、主 p.29；比對主計畫表2-4、圖2-1/2-2及核定重製圖；數條斷續現況路分布在仁昌路南側、仁愛路北側，未見七寮路之編號對照。原細17僅在仁愛路以南，不能因鄰近而套用細17。 |
| 七寮路 | 717475002 | unknown | — | unverified | 主 p.24、主 p.29；比對主計畫表2-4、圖2-1/2-2及核定重製圖；數條斷續現況路分布在仁昌路南側、仁愛路北側，未見七寮路之編號對照。原細17僅在仁愛路以南，不能因鄰近而套用細17。 |
| 仁中街 | 817849304 | unknown | — | unverified | 主 p.24、主 p.29；位於仁安路旁住宅街廓，未在表2-4找到名稱；核定重製圖未提供本街逐條對照，未取得私設通路或細部計畫劃設證據。 |
| 仁和路 | 260451469 | unknown | — | unverified | 主 p.24、主 p.29；位於鹿和路東側，不能因與和靖路61號共用路口就把61號延伸套到本段；圖面及表列起迄不足以確認。 |
| 仁里路 | 448505434 | main_plan | 42-10M／10m | likely | 主 p.28、圖752 p.1；推論為42號道路南側東西向段。OSM愛鄉路127470637接仁親路50後向南，續接本way至愛國路15；合計約495m，接近表列482m。不能只用愛鄉路單一路名，否則會漏掉本段仁里路。 |
| 和健一街 | 273443737 | detail_plan | 細-2／8m | verified | 479 p.41、479 p.42、479 p.43；依圖六與現況三個交會點辨識；原細14專用編號。圖面編號為細-1等，未改寫成細10M-1以免混淆其他計畫。 |
| 和健二街 | 761399900 | detail_plan | 細-1、細-4／10m | verified | 479 p.41、479 p.42、479 p.43；本way跨兩個細部計畫編號，需於和愛街口分段。 |
| 和健路 | 260451470 | main_plan | 56-10M／10m | likely | 主 p.29、圖752 p.1；推論為表列和建路，起迄與395m長度吻合，OSM401.2m；未找到官方更名或勘誤，詳missing_in_osm。 |
| 和善東路 | 238543712 | unknown | — | unverified | 主 p.24、主 p.29；與和善路、和靖路相接；53號道路表列自55至21，61號自60至綠園道2，均不能單憑相似路名證明本彎折段為其延伸。 |
| 和安街 | 874481977 | unknown | — | unverified | 主 p.24、主 p.29；位於和利路與永樂路一帶，主計畫另有廣場用地，故不能以短街或道路表漏名推定私路；尚未確認本街與用地邊界關係。 |
| 和愛街 | 273443735 | detail_plan | 細-3／8m | verified | 479 p.41、479 p.42、479 p.43；依圖六與現況三個交會點辨識；原細14專用編號。圖面編號為細-1等，未改寫成細10M-1以免混淆其他計畫。 |
| 和旺街 | 273443736 | detail_plan | 細-1／10m | verified | 479 p.41、479 p.42、479 p.43；依圖六與現況三個交會點辨識；原細14專用編號。圖面編號為細-1等，未改寫成細10M-1以免混淆其他計畫。 |
| 和潭路 | 127214698 | main_plan | 66-10M／10m | likely | 主 p.29、圖752 p.1；推論為義民路66-10M；僅本way北段對照，不含德美路以南的和潭路。北端細微越界不能用近似界線確定，保留整段候選。 |
| 和潭路 | 260449866 | unknown | — | unverified | 主 p.24、主 p.29；已找到北段127214698推定為66號，但本段位於德美路以南，與66號「至計畫區北側」的起迄不合；未找到其他明文編號對照。 |
| 和潭路 | 260440392 | unknown | — | unverified | 主 p.24、主 p.29；已找到北段127214698推定為66號，但本段位於德美路以南，與66號「至計畫區北側」的起迄不合；未找到其他明文編號對照。 |
| 大佃路 | 127470657 | unknown | — | unverified | 主 p.24、主 p.29；比對主計畫南側圖面及12號彰和路、15號愛國路；公路身分不能代替都市計畫身分，未找到本現況線形與計畫編號的可靠對照。 |
| 孝基路 | 979647469 | unknown | — | unverified | 主 p.24、主 p.29；位於美寮路與忠明路一帶，未在表2-4列名；沒有可核實細部道路編號，暫不依住宅現況推定私路。 |
| 孝思路 | 127304825 | unknown | — | unverified | 主 p.24、主 p.29；德美路附近住宅區現況路，未在表2-4列名；未查得指定細部計畫編號或非計畫道路的明文證據。 |
| 孝悌路 | 761375286 | unknown | — | unverified | 主 p.24、主 p.29；檢視主表89-8M（未開闢）及核定圖；此現況彎折支路未完整接到孝文路79號，不能認定為89號。 |
| 孝悌路 | 761375287 | unknown | — | unverified | 主 p.24、主 p.29；檢視主表89-8M（未開闢）及核定圖；此現況彎折支路未完整接到孝文路79號，不能認定為89號。 |
| 孝昌路 | 761375301 | unknown | — | unverified | 主 p.24、主 p.29；兩個way構成的現況路未在表2-4列名；僅因靠近忠善路75號不能將75號延伸過來，無具體對照。 |
| 孝昌路 | 127304766 | unknown | — | unverified | 主 p.24、主 p.29；兩個way構成的現況路未在表2-4列名；僅因靠近忠善路75號不能將75號延伸過來，無具體對照。 |
| 孝義路 | 127214767 | unknown | — | unverified | 主 p.24、主 p.29；位於計畫東側邊緣；清單53m是近似區界裁切結果，不是整個way長度。核定圖無可確定之對照，區界鄰近不能判整條outside。 |
| 平等路 | 127304725 | main_plan | 26-10M／10m | likely | 主 p.28、圖752 p.1；推論為26-10M東段：東端接24-10M（和利路），向西接OSM和林路並跨道周路，線形及起迄吻合；計畫路名平林與OSM平等不同，未有更名公告。 |
| 德園街 | 264569930 | detail_plan | 細9M-1／9m | likely | 078 p.42、078 p.43；位置及方向吻合；OSM為81m／57m的現況中心線，與表列75m／64m端點略有差異。原細15不是原細14，避免混淆。 |
| 忠仁街 | 761375288 | detail_plan | 細8M-1、細8M-2／8m | verified | 081 p.43、081 p.44；同一way包含北側187m支線與東側48m連接線；依geometry轉折切分，不把整段只編成細8M-1。 |
| 忠愛街 | 761375289 | detail_plan | 細8M-3／8m | verified | 081 p.43、081 p.44；南側支線，OSM188m，與185m表列長度及接孝文路起迄吻合。 |
| 惠中街 | 761375305 | detail_plan | 細-11m-1／9m | likely | 074 p.19、074 p.21、圖752 p.1；依位置、方向與長度配對，未找到可讀的逐條編號細部計畫圖；表五-五-一的細-10m-1／細-11m-1編號與9m寬度不一致，忠實保留原表，不自行改正。 |
| 惠來五街 | 717475004 | detail_plan | 細10M-1／10m | verified | 082 p.42、082 p.40；南北主線；OSM261m對照表列249m，端點差異待樁位。編號僅在原細17範圍有效，不可與其他細部計畫同號道路合併。 |
| 惠安街 | 264569931 | detail_plan | 細9M-2／9m | likely | 078 p.42、078 p.43；位置及方向吻合；OSM為81m／57m的現況中心線，與表列75m／64m端點略有差異。原細15不是原細14，避免混淆。 |
| 惠文街 | 264569937 | detail_plan | 細-10m-1／9m | likely | 074 p.19、074 p.21、圖752 p.1；依位置、方向與長度配對，未找到可讀的逐條編號細部計畫圖；表五-五-一的細-10m-1／細-11m-1編號與9m寬度不一致，忠實保留原表，不自行改正。 |
| 惠民街 | 264569938 | detail_plan | 細-8m-1／8m | likely | 074 p.19、074 p.21、圖752 p.1；依位置、方向與長度配對，未找到可讀的逐條編號細部計畫圖；表五-五-一的細-10m-1／細-11m-1編號與9m寬度不一致，忠實保留原表，不自行改正。 |
| 東光路 | 274483451 | unknown | — | unverified | 主 p.24、主 p.29；本way向東延伸很遠，清單238m只代表近似計畫區內部分；檢視原細16圖5-3，細8M-2僅為忠仁／忠愛間短連接線，不能延伸套到東光路。 |
| 鹿和路六段 | 260311688 | main_plan | 廣3 | verified | 主 p.10、主 p.27、圖752 p.1；本段位於主要計畫廣場用地廣3，非表2-4道路，因此沒有道路編號或道路功能層級。category=main_plan 在本筆僅表示已由主要計畫確認的公共設施；不得當成主要計畫「道路」渲染。role與width_m為null；廣3面積包含其他範圍，不能把1.74公頃全算本段。圖面引文為人工讀圖標示／描述，非文字層摘錄。 |
| （未命名） | 127470669 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 南側可能為彰和路交通分流線或既有農路；尚未取得計畫12號道路的樁位套繪，保留未定。 |
| （未命名） | 717475006 | detail_plan | 細8M-1／8m | verified | 082 p.42、082 p.40；南側東西向；OSM184m，起迄吻合。編號僅在原細17範圍有效，不可與其他細部計畫同號道路合併。 |
| （未命名） | 979647482 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 |
| （未命名） | 360840927 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 舊市區存在廣場用地；尚未完成這條小路與廣場界線的精確比對，不判定為私設通路。 |
| （未命名） | 958552460 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 本次檢查美寮路、德美路周邊規劃街廓，尚無可核對此現況小路的細部計畫編號。 |
| （未命名） | 717475005 | detail_plan | 細8M-2／8m | verified | 082 p.42、082 p.40；西南折線；OSM144m，起迄吻合。編號僅在原細17範圍有效，不可與其他細部計畫同號道路合併。 |
| （未命名） | 958552461 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 本次檢查美寮路、德美路周邊規劃街廓，尚無可核對此現況小路的細部計畫編號。 |
| （未命名） | 360840925 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 舊市區存在廣場用地；尚未完成這條小路與廣場界線的精確比對，不判定為私設通路。 |
| （未命名） | 1194666590 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 舊市區存在廣場用地；尚未完成這條小路與廣場界線的精確比對，不判定為私設通路。 |
| （未命名） | 958552463 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 本次檢查美寮路、德美路周邊規劃街廓，尚無可核對此現況小路的細部計畫編號。 |
| （未命名） | 445941165 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 |
| （未命名） | 403642441 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 位於仁愛路北側，原細17範圍在仁愛路南側，不能套用細10M-1。 |
| （未命名） | 1417999965 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 本次檢查美寮路、德美路周邊規劃街廓，尚無可核對此現況小路的細部計畫編號。 |
| （未命名） | 264569940 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 位於原細13附近，但不在三條已配對之區內道路中，不能以鄰近套編號。 |
| （未命名） | 1417999741 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 本次檢查美寮路、德美路周邊規劃街廓，尚無可核對此現況小路的細部計畫編號。 |
| （未命名） | 1417999817 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 本次檢查美寮路、德美路周邊規劃街廓，尚無可核對此現況小路的細部計畫編號。 |
| （未命名） | 263221634 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 與仁宇路相接的短支線；無法確認是否落在40號道路走廊內。 |
| （未命名） | 260412033 | main_plan | 綠園道2-25M／25m | likely | 主 p.22、圖752 p.1；推論為綠園道2與綠園道1交會處的槽化車道連接線，不是獨立新編號道路。25m是整個計畫走廊寬度，不是此支線的現況車道寬度；路口用地分界須樁位圖確認。 |
| （未命名） | 1417999816 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 本次檢查美寮路、德美路周邊規劃街廓，尚無可核對此現況小路的細部計畫編號。 |
| （未命名） | 52073334 | main_plan | 綠園道2-25M／25m | likely | 主 p.22、圖752 p.1；推論為綠園道2與綠園道1交會處的槽化車道連接線，不是獨立新編號道路。25m是整個計畫走廊寬度，不是此支線的現況車道寬度；路口用地分界須樁位圖確認。 |
| （未命名） | 1418000209 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 |
| （未命名） | 1417999979 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 本次檢查美寮路、德美路周邊規劃街廓，尚無可核對此現況小路的細部計畫編號。 |
| 無名 | 654678722 | unknown | — | unverified | 主 p.24、主 p.29；已比對主計畫表2-4與核定重製圖，未找到可確認的編號對照；OSM無名、道路形狀或長度相近均不足以判定計畫身分。 舊市區存在廣場用地；尚未完成這條小路與廣場界線的精確比對，不判定為私設通路。 |

*AI協助產生與查核：2026-12-04。*
