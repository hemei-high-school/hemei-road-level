# 產生 data/roads.js：OSM 路網＋每一小段路的「公路法層級」與「都市計畫層級」。
#
# 資料來源
#   tools/data/osm_roads.json   OpenStreetMap（Overpass）道路，和里程尺同一份
#   tools/data/highway.json     folldark/hemei-road-id 的公路法研究（交通部公告＋公路局 SHP 套疊）
#   tools/data/road_id.json     folldark/hemei-road-id 的合併資料（含和美主要計畫道路編號表）
#   tools/data/plan_boundary.json  由 extract_boundary.py 反推的都市計畫區界
#
# 分類的原則（與「路的身分證」一致）
#   - 公路身分以 highway.json 為準；研究沒有列到、OSM 也沒有 ref 的路，一律是「非公路」。
#   - 都市計畫層級照計畫書原文：聯外／主要／次要及出入；綠園道 4–8 計畫書沒有寫層級，另列。
#   - 計畫區界外的路不標都市計畫層級。
#   - 一條路分成幾段時，用「與哪條路相交」切開（SPLITS），切點都寫在下面，可以人工核對。
#
# 用法：python3 tools/build.py
import json, math, os, re, heapq
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, 'data')
osm = json.load(open(os.path.join(D, 'osm_roads.json')))
hwy = json.load(open(os.path.join(D, 'highway.json')))
rid = json.load(open(os.path.join(D, 'road_id.json')))
bnd = json.load(open(os.path.join(D, 'plan_boundary.json')))

# ---------- 類別 ----------
HW = ['國道', '省道', '縣道', '鄉道', '非公路']
# 順序即前端 cats 索引（學生存在 localStorage 的畫線用索引記類別），新類別只能往後加
PL = ['聯外道路', '主要道路', '次要及出入道路', '層級未載明', '計畫道路表未列', '計畫區外', '細部計畫道路', '廣場用地']
# 綠園道是「用地」不是層級：道周路既是綠園道1、也是聯外道路。另以旗標 G 標記，畫面上畫成綠色外框。
HWI = {k: i for i, k in enumerate(HW)}
PLI = {k: i for i, k in enumerate(PL)}

# ---------- 路網 ----------
nodes, NL = {}, []
def nid(p):
    k = (round(p['lat'], 6), round(p['lon'], 6))
    if k not in nodes:
        nodes[k] = len(NL); NL.append(k)
    return nodes[k]

SEG = re.compile(r'[一二三四五六七八九十]段$')
def base(n): return SEG.sub('', n)

ways = []  # {name, base, ref, hw, ids}
for w in osm['elements']:
    t = w.get('tags', {}); h = t.get('highway')
    if h == 'service' and not t.get('name'): continue
    nm = t.get('name', '')
    ids = [nid(p) for p in w['geometry']]
    ids = [x for i, x in enumerate(ids) if i == 0 or x != ids[i - 1]]
    if len(ids) < 2: continue
    ways.append({'name': nm, 'base': base(nm), 'ref': t.get('ref', ''), 'osmhw': h, 'ids': ids, 'id': w['id']})

# 每一條邊 (way index, k) 代表 ids[k]→ids[k+1]
edge_hw = {}   # (wi,k) -> (class, number, conf, why)
edge_pl = {}   # (wi,k) -> (class, code, conf, why)
node_ways = defaultdict(set)
for wi, w in enumerate(ways):
    for x in w['ids']: node_ways[x].add(wi)

def dist(a, b):
    (la, oa), (lb, ob) = NL[a], NL[b]
    return math.hypot((la - lb) * 110574, (oa - ob) * 111320 * math.cos(math.radians(24.11)))

def match(w, names):
    return w['name'] in names or w['base'] in names

def road_edges(names):
    return [(wi, k) for wi, w in enumerate(ways) if match(w, names) for k in range(len(w['ids']) - 1)]

def cut_nodes(names, cross):
    """road(names) 上，與 cross 這幾條路相交的節點。
    cross 的元素可以寫成「道周路@彰美路六段」：只取在彰美路六段上的交點。"""
    out = set()
    for c in cross:
        cn, _, on = c.partition('@')
        rn = {x for w in ways if match(w, [on] if on else names) for x in w['ids']}
        out |= {x for x in rn if any(match(ways[o], [cn]) and not match(ways[o], names) for o in node_ways[x])}
    return out

def path_edges(names, A, B):
    """road(names) 內，從節點集合 A 到 B 的最短路徑上的邊"""
    E = road_edges(names)
    adj = defaultdict(list)
    for wi, k in E:
        a, b = ways[wi]['ids'][k], ways[wi]['ids'][k + 1]
        l = dist(a, b); adj[a].append((b, l, (wi, k))); adj[b].append((a, l, (wi, k)))
    best = None
    for s in A:
        dd = {s: 0}; prev = {}; pq = [(0, s)]
        while pq:
            d, u = heapq.heappop(pq)
            if d > dd.get(u, 1e18): continue
            if u in B and u != s:
                if best is None or d < best[0]:
                    chain = []; x = u
                    while x != s: x, e = prev[x]; chain.append(e)
                    best = (d, chain)
                break
            for v, l, e in adj[u]:
                if d + l < dd.get(v, 1e18): dd[v] = d + l; prev[v] = (u, e); heapq.heappush(pq, (d + l, v))
    return best

KX = 111320 * math.cos(math.radians(24.11)); KY = 110574
def xy(p): return (p[1] * KX, p[0] * KY)
def path_points(chain):
    """把一串無序的邊 [a,b] 接成依序的點列（公尺座標）"""
    adj = defaultdict(list)
    for a, b in chain: adj[a].append(b); adj[b].append(a)
    ends = [n for n in adj if len(adj[n]) == 1] or [chain[0][0]]
    seq = [ends[0]]; seen = {ends[0]}
    while True:
        nx = [v for v in adj[seq[-1]] if v not in seen]
        if not nx: break
        seq.append(nx[0]); seen.add(nx[0])
    return [xy(NL[n]) for n in seq]
def near_parallel(pts, pa, pb, tol=30, ang=30):
    ax, ay = xy(pa); bx, by = xy(pb); mx, my = (ax + bx) / 2, (ay + by) / 2
    ex, ey = bx - ax, by - ay; el = math.hypot(ex, ey) or 1
    for i in range(len(pts) - 1):
        (px_, py_), (qx, qy) = pts[i], pts[i + 1]
        dx, dy = qx - px_, qy - py_; L2 = dx * dx + dy * dy
        if not L2: continue
        t = ((mx - px_) * dx + (my - py_) * dy) / L2
        if t < 0 or t > 1: continue
        d = math.hypot(px_ + dx * t - mx, py_ + dy * t - my)
        if d > tol: continue
        c = abs(ex * dx + ey * dy) / (el * math.sqrt(L2))
        if el < 8 or c > math.cos(math.radians(ang)): return True
    return False

report = []
def apply_split(target, names, segs, label):
    """segs: [(from_cross, to_cross, value)]，最後可以有一個 (None, None, value) 代表其餘部分"""
    done = set()
    for fr, to, val in segs:
        if fr is None:
            rest = [e for e in road_edges(names) if e not in done]
            for e in rest: target[e] = val + (label,)
            report.append(f'{label} 其餘 → {val[0]} {val[1] or ""}：{round(sum(dist(*ways[w]["ids"][k:k+2]) for w, k in rest))} 公尺')
            continue
        A, B = cut_nodes(names, fr), cut_nodes(names, to)
        if not A or not B:
            report.append(f'!! {label} {fr}—{to}：找不到切點（A={len(A)} B={len(B)}），略過'); continue
        r = path_edges(names, A, B - A if B - A else B)
        if not r:
            report.append(f'!! {label} {fr}—{to}：兩切點之間不連通，略過'); continue
        for e in r[1]: target[e] = val + (label,); done.add(e)
        # 雙向分隔的路（如道周路）兩側是兩條 way，最短路徑只會走一側。
        # 另一側：中點離這段路徑 30 公尺內、投影落在路徑範圍內、方向大致平行的邊，也算同一段。
        P = [NL[ways[r[1][-1][0]]['ids'][r[1][-1][1]]]]
        chain = []
        for wi_, k_ in r[1]: chain.append(ways[wi_]['ids'][k_:k_ + 2])
        pts = path_points(chain)
        for e in road_edges(names):
            if e in done: continue
            a, b = ways[e[0]]['ids'][e[1]:e[1] + 2]
            if near_parallel(pts, NL[a], NL[b]): target[e] = val + (label,); done.add(e)
        report.append(f'{label} {"/".join(fr)}—{"/".join(to)} → {val[0]} {val[1] or ""}：{round(r[0])} 公尺')

# ---------- 公路法 ----------
def hwclass(c):
    return {'國道': '國道', '省道': '省道', '縣道': '縣道', '鄉道': '鄉道'}.get(c, '非公路')

# 單段路：整條同一身分
HW_WHOLE = {}
for r in hwy['roads']:
    names = [r['name']] + [a for a in r.get('aliases', []) if re.search(r'[路街]', a)]
    if '、' in r['name']: names = r['name'].split('、')
    if len(r['segments']) == 1:
        h = r['segments'][0]['highway']
        for n in names: HW_WHOLE[n] = (hwclass(h['class']), h.get('number'), h.get('confidence'))

# 多段路的切法（照 highway.json 各段的 label）
FIVE = ['中正路', '永樂路', '和卿路', '和線路', '西園路']  # 五岔路口
def H(c, n, conf='verified'): return (c, n, conf)
HW_SPLITS = [
    (['西園路'], [(FIVE, ['道周路'], H('非公路', None)), (None, None, H('鄉道', '彰209'))]),
    (['道周路'], [(['彰美路六段'], ['和線路'], H('鄉道', '彰201')),
                 (['和線路'], ['彰和路三段', '大佃路', '仁安路'], H('縣道', '縣道138')),
                 (None, None, H('非公路', None, 'likely'))]),
    (['和線路'], [(FIVE, ['道周路'], H('非公路', None)), (None, None, H('縣道', '縣道138'))]),
    (['彰美路六段', '彰美路五段', '彰美路四段', '彰美路三段', '彰美路二段'], [
        (['和港路', '西美路'], ['德美路'], H('縣道', '縣道134')),
        (['德美路'], ['道周路'], H('非公路', None, 'likely')),
        (['道周路'], ['和厝路一段', '和厝路'], H('鄉道', '彰201')),
        (['和厝路一段', '和厝路'], ['中山路', '和頭路', '美寮路二段'], H('非公路', None)),
        (['中山路', '和頭路', '美寮路二段'], ['愛德路'], H('非公路', None)),
        (None, None, H('縣道', '縣道134'))]),
    (['鹿和路六段', '鹿和路五段', '鹿和路四段'], [(['中正路'], ['道周路'], H('非公路', None)),
                                         (None, None, H('縣道', '縣道138甲'))]),
    (['和頭路'], [(['彰美路六段', '彰美路五段', '中山路', '美寮路二段'], ['德美路'], H('非公路', None)),
                 (['德美路'], ['北堂路'], H('鄉道', '彰9')),
                 (None, None, H('鄉道', '彰9-1'))]),
    (['美寮路二段', '美寮路一段'], [(['彰美路六段', '彰美路五段', '中山路', '和頭路'], ['德美路'], H('非公路', None)),
                              (None, None, H('鄉道', '彰6'))]),
    (['彰和路三段', '彰和路二段'], [(None, None, H('縣道', '縣道138'))]),
    (['福北路'], [(['北堂路'], ['彰新路五段', '彰新路'], H('鄉道', '彰9')), (None, None, H('非公路', None))]),
    (['太平路'], [(['南軒路'], ['彰和路三段'], H('非公路', None, 'likely')), (None, None, H('鄉道', '彰8'))]),
]
split_hw_names = {n for names, _ in HW_SPLITS for n in names}

for wi, w in enumerate(ways):
    for k in range(len(w['ids']) - 1):
        hit = HW_WHOLE.get(w['name']) or HW_WHOLE.get(w['base'])
        if w['osmhw'] == 'motorway' or w['ref'].startswith('國'):
            edge_hw[(wi, k)] = ('國道', w['ref'] or '國道', 'osm', 'OSM')
        elif hit:
            edge_hw[(wi, k)] = hit + ('研究',)
        elif w['ref'] and w['name'] not in split_hw_names and w['base'] not in split_hw_names:
            r = w['ref'].split(';')[0]
            c = '省道' if r.startswith('台') else '鄉道' if r.startswith('彰') else '縣道'
            edge_hw[(wi, k)] = (c, r if r.startswith(('台', '彰')) else '縣道' + r, 'osm', 'OSM')
        else:
            edge_hw[(wi, k)] = ('非公路', None, 'inferred', '推論')
for names, segs in HW_SPLITS:
    apply_split(edge_hw, names, segs, '公路｜' + names[0])

# ---------- 都市計畫 ----------
poly = bnd['polygon']
def inside(lat, lon):
    c = False; n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[i - 1]
        if (a[0] > lat) != (b[0] > lat):
            x = b[1] + (lat - b[0]) * (a[1] - b[1]) / (a[0] - b[0])
            if lon < x: c = not c
    return c

def plrole(u):
    if not u or not u.get('inPlan'): return None
    r = u.get('role') or ''
    for k in ('聯外道路', '主要道路', '次要及出入道路'):
        if k in r: return k
    return '層級未載明'

PL_WHOLE = {}
multi = {}
for r in rid['roads']:
    roles = [(plrole(s.get('urbanPlan')), (s.get('urbanPlan') or {}).get('code')) for s in r['segments']]
    roles = [x for x in roles if x[0]]
    if not roles: continue
    if len({x[0] for x in roles}) == 1:
        codes = '、'.join(dict.fromkeys(c for _, c in roles))
        PL_WHOLE[r['name']] = (roles[0][0], codes, 'verified')
    else:
        multi[r['name']] = roles
def P(c, code, conf='verified'): return (c, code, conf)
PL_SPLITS = [
    (['和線路'], [(FIVE, ['道周路'], P('主要道路', '22-10M')), (None, None, P('聯外道路', '11-16M'))]),
    # 計畫書只說彰美路分屬綠園道1、6-16M、7-14M，沒有寫各自範圍。
    # 依起迄（6、7 號道路都止於綠園道1）推定：兩個道周路口之間的舊市區段是 6／7 號（主要），其餘是綠園道1（聯外）。
    (['彰美路六段', '彰美路五段', '彰美路四段', '彰美路三段'], [
        (['道周路@彰美路六段'], ['道周路@彰美路五段'], P('主要道路', '6-16M／7-14M', 'likely')),
        (None, None, P('聯外道路', '綠園道1-25M', 'likely'))]),
    # 市區段在第四次通檢由道路用地變更為廣場用地（廣3），所以道路表沒有編號（tools/codex/unlisted_report.md 第1項）
    (['鹿和路六段', '鹿和路五段'], [(['中正路'], ['道周路'], P('廣場用地', '廣3')),
                             (None, None, P('聯外道路', '綠園道2-25M／綠園道3-25M'))]),
]
split_pl_names = {n for names, _ in PL_SPLITS for n in names}

for wi, w in enumerate(ways):
    for k in range(len(w['ids']) - 1):
        hit = PL_WHOLE.get(w['name']) or PL_WHOLE.get(w['base'])
        if hit: edge_pl[(wi, k)] = hit + ('研究',)
        elif w['name'] in multi or w['base'] in multi:
            roles = multi.get(w['name']) or multi.get(w['base'])
            edge_pl[(wi, k)] = (roles[0][0], '、'.join(c for _, c in roles), 'likely', '研究')
        else: edge_pl[(wi, k)] = ('計畫道路表未列', None, 'verified', '未列')
# 綠園道 5～8：OSM 路名是惠來路／惠來一路／惠來二路與一條無名路，計畫書沒寫路名。
# 位置由 Codex 依原細17細部計畫書圖面與長度推定（tools/data/greenway_5_8.json、tools/codex/greenway_report.md），信心 likely。
# 5、6、7 在 OSM 是兩條平行單向線，報告只列一條代表線，另一條補在這裡。
GW_TWIN = {717475012: 717475013, 717475010: 717475011, 717475007: 717475008}
gw_way = {}
for it in json.load(open(os.path.join(D, 'greenway_5_8.json')))['items']:
    for o in it['osm']:
        for wid in (o['way'], GW_TWIN.get(o['way'])):
            if wid: gw_way[wid] = it['code']
for wi, w in enumerate(ways):
    if w['id'] in gw_way:
        for k in range(len(w['ids']) - 1): edge_pl[(wi, k)] = ('層級未載明', gw_way[w['id']], 'likely', '綠園道5-8')
report.append(f'綠園道5～8 對到 OSM way {len(gw_way)} 條')

for names, segs in PL_SPLITS:
    # 道周路—道周路 是同一條路的兩個交點，需特別處理：A、B 用同一組節點但起迄不同
    apply_split(edge_pl, names, segs, '都計｜' + names[0])
# 道路表未列的路：Codex 查主要計畫、重製計畫圖與各細部計畫書的結果（tools/data/unlisted_resolved.json、
# tools/codex/unlisted_report.md）。只採有對應的；查不到的（unknown）維持「計畫道路表未列」。
# 鹿和路六段市區段（廣3）已在上面 PL_SPLITS 處理。
res = json.load(open(os.path.join(D, 'unlisted_resolved.json')))
way_wi = defaultdict(list)
for wi, w in enumerate(ways): way_wi[w['id']].append(wi)
def near_idx(w, pt):
    return min(range(len(w['ids'])), key=lambda i: (NL[w['ids'][i]][0] - pt[0]) ** 2 + (NL[w['ids'][i]][1] - pt[1]) ** 2)
def set_way(wid, val, frm=None, to=None):
    n = 0
    for wi in way_wi.get(wid, []):
        w = ways[wi]; a, b = 0, len(w['ids']) - 1
        if frm and to: a, b = sorted((near_idx(w, frm), near_idx(w, to)))
        for k in range(a, b):
            edge_pl[(wi, k)] = val; n += 1
    return n
def resolved_val(role, code, plan_name, conf):
    if role == '細部計畫道路':
        return ('細部計畫道路', plan_name.split('（')[0] + ' ' + code, conf, 'Codex查核')
    return (role, code, conf, 'Codex查核')
res_n = 0
resolved_names = set()
for it in res['items']:
    if it['category'] not in ('main_plan', 'detail_plan') or not it['role']: continue
    if it['plan_code'] in ('56-10M', '66-10M', '26-10M'): continue  # 由 missing_in_osm 處理（含分段）
    for seg in it.get('segments') or [None]:
        val = resolved_val(it['role'], seg['plan_code'] if seg else it['plan_code'], it['plan_name'], it['confidence'])
        for wid in (seg['way'] if seg else it['way']):
            res_n += set_way(wid, val, seg and seg['from'], seg and seg['to'])
for m in res['missing_in_osm']:
    if not m['way']: continue
    resolved_names.add(m['plan_name'])
    for seg in m.get('segments') or [{'way': m['way'], 'from': m['from'], 'to': m['to']}]:
        for wid in seg['way']:
            res_n += set_way(wid, (m['role'], m['plan_code'] + '（計畫書路名：' + m['plan_name'] + '）', m['confidence'], 'Codex查核'), seg['from'], seg['to'])
report.append(f'道路表未列查核結果套用 {res_n} 小段')

# 計畫區外
outside_n = 0
for (wi, k), v in list(edge_pl.items()):
    a, b = ways[wi]['ids'][k], ways[wi]['ids'][k + 1]
    lat = (NL[a][0] + NL[b][0]) / 2; lon = (NL[a][1] + NL[b][1]) / 2
    if not inside(lat, lon):
        edge_pl[(wi, k)] = ('計畫區外', None, 'boundary', '區外'); outside_n += 1

# ---------- 輸出 ----------
names_list, nidx = [], {}
def S(s):
    s = s or ''
    if s not in nidx: nidx[s] = len(names_list); names_list.append(s)
    return nidx[s]
CONF = {'verified': 0, 'likely': 1, 'inferred': 2, 'osm': 3, 'boundary': 4, 'unverified': 1, None: 2}
pieces = []
for wi, w in enumerate(ways):
    cur = None
    for k in range(len(w['ids']) - 1):
        h = edge_hw[(wi, k)]; p = edge_pl[(wi, k)]
        G = 1 if p[1] and '綠園道' in p[1] else 0
        key = (HWI[h[0]], S(h[1]), CONF.get(h[2], 2), PLI[p[0]], S(p[1]), CONF.get(p[2], 2), G)
        if cur and cur[0] == key: cur[1].append(w['ids'][k + 1])
        else:
            cur = (key, [w['ids'][k], w['ids'][k + 1]]); pieces.append((S(w['name']), cur))
rank = {'motorway': 0, 'trunk': 0, 'trunk_link': 0, 'primary': 1, 'primary_link': 1, 'secondary': 2, 'secondary_link': 2,
        'tertiary': 3, 'tertiary_link': 3, 'unclassified': 4, 'residential': 4, 'living_street': 4, 'service': 5}
out = {
    'hw': HW, 'pl': PL,
    'n': [x for p in NL for x in (round(p[0] - 24, 6), round(p[1] - 120, 6))],
    # 每段：[路名, 公路類別, 公路編號, 公路信心, 都計類別, 計畫編號, 都計信心, 綠園道旗標, ...節點]
    'p': [[nm, *key, *ids] for nm, (key, ids) in pieces],
    's': names_list,
    'boundary': [[round(a - 24, 6), round(b - 120, 6)] for a, b in poly],
    'lm': [],
    'meta': {'osm': osm.get('osm3s', {}).get('timestamp_osm_base'), 'boundary': bnd['source'],
             'roadid': 'folldark/hemei-road-id'},
}
for e in json.load(open(os.path.join(D, 'osm_landmarks.json')))['elements']:
    c = e.get('center', e); t = e['tags']
    out['lm'].append([round(c['lat'] - 24, 5), round(c['lon'] - 120, 5), t['name'], 'park' if t.get('leisure') == 'park' else t.get('amenity')])

os.makedirs(os.path.join(HERE, '..', 'data'), exist_ok=True)
s = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
open(os.path.join(HERE, '..', 'data', 'roads.js'), 'w').write('// 由 tools/build.py 產生，不要手改\nwindow.ROADS=' + s + ';\n')

# ---------- 報告 ----------
from collections import Counter
cnt_h = Counter(); cnt_p = Counter()
for (wi, k), v in edge_hw.items(): cnt_h[v[0]] += dist(ways[wi]['ids'][k], ways[wi]['ids'][k + 1])
for (wi, k), v in edge_pl.items(): cnt_p[v[0]] += dist(ways[wi]['ids'][k], ways[wi]['ids'][k + 1])
print('\n'.join(report))
print('公路法（公里）', {k: round(v / 1000, 1) for k, v in cnt_h.items()})
print('都市計畫（公里）', {k: round(v / 1000, 1) for k, v in cnt_p.items()})
osm_names = {w['name'] for w in ways} | {w['base'] for w in ways}
miss = [r['name'] for r in rid['roads'] if r['name'] in PL_WHOLE and r['name'] not in osm_names and r['name'] not in resolved_names and not any(c in set(gw_way.values()) for c in r['aliases'])]
print('道路表有、OSM 沒有這個路名（地圖上無法上色）：', '、'.join(miss))
gw = defaultdict(float)
for (wi, k), v in edge_pl.items():
    if v[1] and '綠園道' in v[1]: gw[v[1]] += dist(ways[wi]['ids'][k], ways[wi]['ids'][k + 1])
print('綠園道（公尺）', {k: round(v) for k, v in gw.items()})
print('pieces', len(pieces), 'bytes', len(s))
