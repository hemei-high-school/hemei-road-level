/* 和美道路層級畫圖板
 * 資料：window.ROADS（tools/build.py 產生）
 * 作品存在這台電腦的瀏覽器（localStorage），不上傳任何地方。 */
'use strict';
const R = window.ROADS;
const $ = id => document.getElementById(id);

/* ---------- 分類與樣式 ---------- */
const SCHEMES = {
  hw: {
    name: '公路法', title: '依《公路法》道路層級',
    hint: '公路分國道、省道、縣道、鄉道四級（公路法第 2、3 條），其餘是不在公路路線上的道路。分段依交通部 113 年 1 月公告與公路局圖資；虛線是推定、尚待現場確認的路段。',
    cats: [
      {label: '國道', ds: '交通部高速公路局管', color: '#146b3a', w: 7},
      {label: '省道', ds: '交通部公路局管', color: '#1d4f91', w: 6.5},
      {label: '縣道', ds: '彰化縣政府管', color: '#c0392b', w: 5.5},
      {label: '鄉道', ds: '彰化縣政府管', color: '#e08e0b', w: 4.5},
      {label: '非公路', ds: '市區道路、巷道等', color: '#7b8389', w: 1.6, faint: true},
    ],
  },
  pl: {
    name: '都市計畫法', title: '依和美主要計畫道路層級',
    hint: '依《變更和美主要計畫（第四次通盤檢討）》道路編號表。計畫書只列聯外、主要，其餘合稱「次要及出入道路」，這裡照原文不拆。主要計畫表沒有的路，另查各細部計畫書，查得到的標「細部計畫道路」。綠園道是一種用地，不是層級：道周路、鹿和路既是綠園道也是聯外道路，所以畫成層級線外側的綠框。黑色虛線框是都市計畫區（由國土測繪中心圖資反推的近似界線）；框外不標。',
    cats: [
      {label: '聯外道路', ds: '通往鄰近鄉鎮的幹道', color: '#c0392b', w: 6.5},
      {label: '主要道路', ds: '計畫區內的骨幹道路', color: '#e08e0b', w: 5},
      {label: '次要及出入道路', ds: '計畫書合併列出', color: '#1d6fb8', w: 3.5},
      {label: '層級未載明', ds: '綠園道 4–8，計畫書沒寫層級', color: '#7a3fc2', w: 4, ord: 4},
      {label: '道路表未列', ds: '計畫區內，主要計畫與已查的細部計畫都沒有編號', color: '#7b8389', w: 1.6, faint: true, ord: 6},
      {label: '計畫區外', hidden: true},
      // 綠園道是「用地」不是層級：道周路、鹿和路既是綠園道也是聯外道路，所以畫成疊在層級線外側的綠框
      {label: '綠園道用地', ds: '綠框，疊在層級顏色外側', color: '#2e8b57', w: 6, casing: true, ord: 7},
      // 以下兩類後加；索引不能插隊（存檔的畫線用索引記類別），圖例順序改用 ord
      {label: '細部計畫道路', ds: '細部計畫劃設，不在主要計畫道路表', color: '#0a9aa0', w: 2.6, ord: 3},
      {label: '廣場用地', ds: '鹿和路市區段：道路用地變更為廣場（廣3）', color: '#d63391', w: 4, ord: 5},
    ],
  },
};
const catIdx = sch => sch.cats.map((c, i) => i).sort((a, b) => (sch.cats[a].ord ?? a) - (sch.cats[b].ord ?? b));
const PALETTE = ['#d62839', '#e88300', '#f2c200', '#169a4a', '#0a9aa0', '#1f6fd1', '#7a3fc2', '#d63391', '#8b5a2b', '#3b3f44'];
const CONF = ['已查證', '推定', '研究未列入公路路線，推論為非公路', '依 OpenStreetMap 標註', ''];

/* ---------- 狀態 ---------- */
const LKEY = 'hemei-road-level-v1';
const S = {
  title: '', scheme: 'hw', preset: true, fade: true, tool: 'draw', mode: 'road',
  custom: [{id: 'c1', label: '研究範圍', color: '#d62839'}, {id: 'c2', label: '主要調查道路', color: '#1f6fd1'}],
  pen: {hw: 'hw:2', pl: 'pl:0', cu: 'cu:c1'},
  lines: [], open: false, seq: 3,
};
try { Object.assign(S, JSON.parse(localStorage.getItem(LKEY) || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem(LKEY, JSON.stringify(S)); } catch (e) {} };

function catOf(key) {
  const [g, id] = key.split(':');
  if (g === 'cu') { const c = S.custom.find(c => c.id === id); return c ? {label: c.label || '（未命名）', color: c.color, g} : null; }
  const c = SCHEMES[g].cats[+id]; return c && !c.hidden ? {label: c.label, color: c.color, g, casing: !!c.casing} : null;
}

/* ---------- 路網 ---------- */
const NN = R.n.length / 2, LAT = new Float64Array(NN), LON = new Float64Array(NN);
for (let i = 0; i < NN; i++) { LAT[i] = 24 + R.n[2 * i]; LON[i] = 120 + R.n[2 * i + 1]; }
// 每段：[路名, 公路類別, 公路編號, 公路信心, 都計類別, 計畫編號, 都計信心, ...節點]
const PIECES = R.p.map(p => ({nm: R.s[p[0]], h: p[1], hn: R.s[p[2]], hc: p[3], p: p[4], pc: R.s[p[5]], pcf: p[6], g: p[7], ids: p.slice(8)}));
const KX = 111320 * Math.cos(24.11 * Math.PI / 180), KY = 110574;
function hv(a1, o1, a2, o2) { const r = Math.PI / 180, dA = (a2 - a1) * r, dO = (o2 - o1) * r;
  const h = Math.sin(dA / 2) ** 2 + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin(dO / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(h)); }
const adj = Array.from({length: NN}, () => []); const EA = [], EB = [], EL = [];
for (const pc of PIECES) for (let k = 1; k < pc.ids.length; k++) { const a = pc.ids[k - 1], b = pc.ids[k]; if (a === b) continue;
  const l = hv(LAT[a], LON[a], LAT[b], LON[b]); adj[a].push(b, l); adj[b].push(a, l); EA.push(a); EB.push(b); EL.push(l); }

function snap(lat, lon) { let best = 1e18, bi = -1, bt = 0; const px = lon * KX, py = lat * KY;
  for (let e = 0; e < EA.length; e++) { const a = EA[e], b = EB[e];
    const ax = LON[a] * KX, ay = LAT[a] * KY, dx = LON[b] * KX - ax, dy = LAT[b] * KY - ay, L2 = dx * dx + dy * dy;
    let t = L2 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
    const qx = ax + dx * t - px, qy = ay + dy * t - py, d = qx * qx + qy * qy; if (d < best) { best = d; bi = e; bt = t; } }
  const a = EA[bi], b = EB[bi];
  return {a, b, t: bt, l: EL[bi], lat: LAT[a] + (LAT[b] - LAT[a]) * bt, lon: LON[a] + (LON[b] - LON[a]) * bt, d: Math.sqrt(best)}; }

function route(s, e) {
  if ((s.a === e.a && s.b === e.b) || (s.a === e.b && s.b === e.a)) return [[s.lat, s.lon], [e.lat, e.lon]];
  const dist = new Float64Array(NN).fill(Infinity), prev = new Int32Array(NN).fill(-1), done = new Uint8Array(NN);
  const H = []; const push = (d, i) => { H.push([d, i]); let k = H.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (H[p][0] <= H[k][0]) break; [H[p], H[k]] = [H[k], H[p]]; k = p; } };
  const pop = () => { const top = H[0], last = H.pop(); if (H.length) { H[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k;
    if (l < H.length && H[l][0] < H[m][0]) m = l; if (r < H.length && H[r][0] < H[m][0]) m = r; if (m === k) break; [H[m], H[k]] = [H[k], H[m]]; k = m; } } return top; };
  const seed = (i, d) => { if (d < dist[i]) { dist[i] = d; push(d, i); } };
  seed(s.a, s.t * s.l); seed(s.b, (1 - s.t) * s.l);
  const ea = e.t * e.l, eb = (1 - e.t) * e.l; let best = Infinity, endN = -1;
  while (H.length) { const [d, i] = pop(); if (done[i]) continue; done[i] = 1; if (d >= best) break;
    if (i === e.a && d + ea < best) { best = d + ea; endN = i; } if (i === e.b && d + eb < best) { best = d + eb; endN = i; }
    const A = adj[i]; for (let k = 0; k < A.length; k += 2) { const j = A[k], nd = d + A[k + 1]; if (nd < dist[j]) { dist[j] = nd; prev[j] = i; push(nd, j); } } }
  if (endN < 0) return null;
  const chain = []; for (let i = endN; i >= 0; i = prev[i]) chain.push(i); chain.reverse();
  return [[s.lat, s.lon], ...chain.map(i => [LAT[i], LON[i]]), [e.lat, e.lon]]; }
const r6 = x => Math.round(x * 1e6) / 1e6;

/* ---------- 地圖 ---------- */
const bounds = L.latLngBounds([24.094, 120.476], [24.128, 120.522]);
const map = L.map('map', {preferCanvas: true, doubleClickZoom: false, minZoom: 14, maxZoom: 19, maxBounds: bounds.pad(0.2), zoomSnap: 0.5})
  .setView([24.1105, 120.4975], 16);
map.attributionControl.setPrefix(false);
const emap = L.tileLayer('https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}',
  {maxZoom: 19, crossOrigin: 'anonymous', attribution: '底圖 © 內政部國土測繪中心｜道路 © OpenStreetMap 貢獻者'}).addTo(map);
const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  {maxZoom: 19, crossOrigin: 'anonymous', attribution: '© OpenStreetMap 貢獻者'});
const fadeCtl = L.control({position: 'topright'});
fadeCtl.onAdd = () => { const d = L.DomUtil.create('label', 'leaflet-bar');
  d.style.cssText = 'background:#fff;padding:4px 8px;font-size:13px;display:flex;gap:6px;align-items:center;cursor:pointer';
  d.innerHTML = '<input type="checkbox" id="fadeIn"> 底圖淡化'; L.DomEvent.disableClickPropagation(d); return d; };
L.control.layers({'國土測繪中心電子地圖': emap, 'OpenStreetMap': osm}, null, {position: 'topright'}).addTo(map);
fadeCtl.addTo(map);
const FADE = 'grayscale(0.85) brightness(1.08) contrast(0.85)';
function applyFade() { map.getPane('tilePane').style.filter = S.fade ? FADE : ''; $('fadeIn').checked = S.fade; }
$('fadeIn').onchange = e => { S.fade = e.target.checked; save(); applyFade(); };

const rPreset = L.canvas({padding: 0.5, tolerance: 0});
const rDraw = L.canvas({padding: 0.5, tolerance: 0});
map.createPane('drawPane').style.zIndex = 450;
const rDrawTop = L.canvas({padding: 0.5, tolerance: 0, pane: 'drawPane'});
const presetLayer = L.layerGroup().addTo(map);
const labelLayer = L.layerGroup().addTo(map);
const drawLayer = L.layerGroup().addTo(map);
const bLatLng = R.boundary.map(p => [24 + p[0], 120 + p[1]]);

const zw = () => Math.max(0.7, Math.pow(2, (map.getZoom() - 16) * 0.4));
const ptsOf = pc => pc.ids.map(i => [LAT[i], LON[i]]);

function drawPreset() {
  presetLayer.clearLayers(); labelLayer.clearLayers();
  if (!S.preset || S.scheme === 'cu') return;
  const sch = SCHEMES[S.scheme], k = zw();
  const groups = sch.cats.map(() => ({solid: [], dash: []})), greens = [];
  for (const pc of PIECES) {
    const ci = S.scheme === 'hw' ? pc.h : pc.p, cf = S.scheme === 'hw' ? pc.hc : pc.pcf;
    if (sch.cats[ci].hidden) continue;
    if (S.scheme === 'pl' && pc.g) greens.push(ptsOf(pc));
    groups[ci][(cf === 1 || cf === 3) && !sch.cats[ci].faint ? 'dash' : 'solid'].push(ptsOf(pc));
  }
  if (S.scheme === 'pl') L.polygon(bLatLng, {renderer: rPreset, interactive: false, color: '#1f2523', weight: 2, dashArray: '8 6', fill: false}).addTo(presetLayer);
  // 綠園道外框最先畫，層級線（含白邊）疊在中間
  if (greens.length) { const gw = SCHEMES.pl.cats[0].w * k;
    L.polyline(greens, {renderer: rPreset, interactive: false, color: '#fff', weight: gw + 13, lineCap: 'round', lineJoin: 'round', opacity: .9}).addTo(presetLayer);
    L.polyline(greens, {renderer: rPreset, interactive: false, color: SCHEMES.pl.cats[6].color, weight: gw + 10, lineCap: 'round', lineJoin: 'round'}).addTo(presetLayer); }
  // 先畫細的、再畫粗的；粗線先鋪白邊
  const order = sch.cats.map((c, i) => i).filter(i => !sch.cats[i].hidden && !sch.cats[i].casing).sort((a, b) => sch.cats[a].w - sch.cats[b].w);
  for (const i of order) { const c = sch.cats[i], g = groups[i];
    if (c.faint) { L.polyline(g.solid, {renderer: rPreset, interactive: false, color: c.color, weight: c.w * k, opacity: .6}).addTo(presetLayer); continue; }
    for (const kind of ['solid', 'dash']) if (g[kind].length) {
      L.polyline(g[kind], {renderer: rPreset, interactive: false, color: '#fff', weight: c.w * k + 3, lineCap: 'round', lineJoin: 'round', opacity: .9}).addTo(presetLayer);
      L.polyline(g[kind], {renderer: rPreset, interactive: false, color: c.color, weight: c.w * k, lineJoin: 'round', dashArray: kind === 'dash' ? '10 7' : null}).addTo(presetLayer);
    } }
  if (S.scheme === 'hw') placeLabels();
}

// 公路編號標籤：每個編號在最長的那段中點標一次，距離夠遠的長路段再補標
function placeLabels() {
  const byNum = {};
  for (const pc of PIECES) { if (!pc.hn || pc.h > 3) continue; (byNum[pc.hn] = byNum[pc.hn] || []).push(pc); }
  for (const num in byNum) {
    const list = byNum[num].map(pc => { const P = ptsOf(pc); let L0 = 0; const acc = [0];
      for (let i = 1; i < P.length; i++) { L0 += hv(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]); acc.push(L0); } return {P, acc, len: L0, pc}; })
      .sort((a, b) => b.len - a.len);
    const kept = [];
    for (const it of list) {
      if (it.len < (kept.length ? 250 : 40)) break;
      const half = it.len / 2; let i = 1; while (i < it.acc.length - 1 && it.acc[i] < half) i++;
      const a = it.P[i - 1], b = it.P[i], t = (half - it.acc[i - 1]) / Math.max(it.acc[i] - it.acc[i - 1], 1e-9);
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (kept.some(q => hv(p[0], p[1], q[0], q[1]) < 700)) continue;
      kept.push(p);
      const c = SCHEMES.hw.cats[it.pc.h];
      L.marker(p, {interactive: false, keyboard: false, icon: L.divIcon({className: '', iconSize: [0, 0],
        html: `<div class="rlabel" style="background:${c.color}">${num}</div>`})}).addTo(labelLayer);
      LABELS.push({p, text: num, color: c.color});
    }
  }
}
let LABELS = [];

function drawLines() {
  drawLayer.clearLayers();
  const k = zw(), w = 6.5 * k;
  const lines = S.lines.map(l => ({l, c: catOf(l.cat), pts: linePts(l)})).filter(x => x.c && x.pts.length);
  // 綠園道筆畫成空心綠框，先畫；之後在同一條路畫的層級線會落在框中間
  for (const x of lines) if (x.c.casing && x.pts.length > 1) for (const [col, ww] of [['#fff', w + 13], [x.c.color, w + 9], ['#fff', w + 1]])
    L.polyline(x.pts, {renderer: rDrawTop, interactive: false, color: col, weight: ww, lineCap: 'round', lineJoin: 'round'}).addTo(drawLayer);
  for (const x of lines) if (!x.c.casing && x.pts.length > 1) L.polyline(x.pts, {renderer: rDrawTop, interactive: false, color: '#fff', weight: w + 4, lineCap: 'round', lineJoin: 'round'}).addTo(drawLayer);
  for (const x of lines) if (!x.c.casing && x.pts.length > 1) L.polyline(x.pts, {renderer: rDrawTop, interactive: false, color: x.c.color, weight: w, lineCap: 'round', lineJoin: 'round'}).addTo(drawLayer);
  const last = S.lines[S.lines.length - 1];
  for (const x of lines) {
    const isOpen = S.open && x.l === last;
    const ends = isOpen ? [x.l.start, ...x.l.legs.map(g => g.end)] : [x.l.start];
    for (const e of ends) L.circleMarker([e.lat, e.lon], {renderer: rDrawTop, interactive: false, radius: isOpen ? 4.5 : 3.5, color: '#fff', weight: 2, fillColor: x.c.color, fillOpacity: 1}).addTo(drawLayer);
  }
}
function linePts(l) { if (!l.start) return []; const pts = [[l.start.lat, l.start.lon]]; for (const g of l.legs) pts.push(...g.pts.slice(1)); return pts; }

map.on('zoomend', () => { LABELS = []; drawPreset(); drawLines(); });

/* ---------- 點地圖 ---------- */
const toastEl = $('toast'); let tt;
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('show'), 2800); }

map.on('click', ev => {
  const lat = ev.latlng.lat, lng = ev.latlng.lng;
  if (S.tool === 'info') { showInfo(ev.latlng); return; }
  const key = S.pen[S.scheme], cat = catOf(key);
  if (!cat) { toast('先在右邊選一種筆'); return; }
  let last = S.lines[S.lines.length - 1];
  const cont = S.open && last && last.cat === key;
  const from = cont ? (last.legs.length ? last.legs[last.legs.length - 1].end : last.start) : null;
  let pt, pts = null;
  if (S.mode === 'road') {
    const s = snap(lat, lng);
    if (s.d > 120) { toast('這裡離道路太遠，請點在道路上，或切換成「直線」'); return; }
    pt = {lat: r6(s.lat), lon: r6(s.lon)};
    if (from) { const fs = snap(from.lat, from.lon); const p = route(fs, s);
      if (p) { pts = p; if (fs.d > 1) pts.unshift([from.lat, from.lon]); }
      else { pts = [[from.lat, from.lon], [pt.lat, pt.lon]]; toast('兩點之間的道路沒有接通，先用直線連起來'); } }
  } else {
    pt = {lat: r6(lat), lon: r6(lng)};
    if (from) pts = [[from.lat, from.lon], [pt.lat, pt.lon]];
  }
  if (!from) { S.lines.push({cat: key, start: pt, legs: []}); S.open = true; }
  else last.legs.push({pts: pts.map(p => [r6(p[0]), r6(p[1])]), end: pt});
  save(); refresh();
});

function nearestPiece(latlng) {
  const P = map.latLngToContainerPoint(latlng); let best = 1e9, bp = null;
  for (const pc of PIECES) { const pts = pc.ids.map(i => map.latLngToContainerPoint([LAT[i], LON[i]]));
    for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
      let t = L2 ? ((P.x - a.x) * dx + (P.y - a.y) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(a.x + dx * t - P.x, a.y + dy * t - P.y); if (d < best) { best = d; bp = pc; } } }
  return best < 14 ? bp : null;
}
function showInfo(latlng) {
  const pc = nearestPiece(latlng);
  if (!pc) { toast('點在道路上才查得到'); return; }
  const hc = SCHEMES.hw.cats[pc.h].label, pcat = SCHEMES.pl.cats[pc.p].label;
  const conf = c => CONF[c] ? `<div class="c">${CONF[c]}</div>` : '';
  const plTxt = pc.p === 5 ? '不在都市計畫區內' : pcat + (pc.pc ? `（${pc.pc}）` : '');
  L.popup({maxWidth: 280}).setLatLng(latlng).setContent(
    `<div class="pop"><b>${pc.nm || '（地圖上沒有路名）'}</b><table>
      <tr><td>公路法</td><td>${pc.hn && pc.h < 4 ? pc.hn : hc}${conf(pc.hc)}</td></tr>
      <tr><td>都市計畫</td><td>${plTxt}${pc.p === 5 ? '' : conf(pc.pcf)}</td></tr>${pc.g ? '<tr><td>用地</td><td>綠園道用地</td></tr>' : ''}</table>
      <div class="c" style="margin-top:6px">詳細條文與來源請查「路的身分證」</div></div>`).openOn(map);
}

/* ---------- 面板 ---------- */
function legendItems(forMap) {
  // 地圖上的圖例：開著自動上色就列整套分類，再加上畫線用到、但不在這套裡的類別
  const items = [], seen = new Set();
  if (S.preset && S.scheme !== 'cu') {
    catIdx(SCHEMES[S.scheme]).forEach(i => { const c = SCHEMES[S.scheme].cats[i]; if (!c.hidden) { items.push({label: c.label, color: c.color, w: c.faint ? 2 : 5, casing: c.casing}); seen.add(S.scheme + ':' + i); } });
    items.push({label: '虛線：推定、待現場確認', color: '#5f6864', w: 3, dash: true});
    if (S.scheme === 'pl') items.push({label: '都市計畫區界（近似）', color: '#1f2523', w: 2, dash: true});
  }
  for (const l of S.lines) { if (seen.has(l.cat)) continue; seen.add(l.cat); const c = catOf(l.cat); if (c) items.push({label: c.label, color: c.color, w: 6, casing: c.casing}); }
  return items;
}
function legendHeading() {
  if (S.preset && S.scheme !== 'cu') return SCHEMES[S.scheme].title;
  return '圖例';
}

function sw(color, w = 5, dash, casing) {
  if (casing) return `<svg width="34" height="14" aria-hidden="true"><line x1="3" y1="7" x2="31" y2="7" stroke="${color}" stroke-width="11" stroke-linecap="round"/><line x1="3" y1="7" x2="31" y2="7" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;
  return `<svg width="34" height="12" aria-hidden="true"><line x1="2" y1="6" x2="32" y2="6" stroke="${color}" stroke-width="${Math.min(w, 7)}" ${dash ? 'stroke-dasharray="5 3"' : ''} stroke-linecap="round"/></svg>`;
}
function countLines(key) { return S.lines.filter(l => l.cat === key && l.start).length; }

function renderLegend() {
  const box = $('legend'); box.innerHTML = '';
  $('addCat').hidden = S.scheme !== 'cu';
  if (S.scheme !== 'cu') {
    catIdx(SCHEMES[S.scheme]).forEach(i => { const c = SCHEMES[S.scheme].cats[i]; if (c.hidden) return;
      const key = S.scheme + ':' + i, n = countLines(key);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cat' + (S.pen[S.scheme] === key ? ' on' : '');
      b.innerHTML = `${sw(c.color, c.faint ? 3 : 6, false, c.casing)}<span class="nm">${c.label}<span class="ds">${c.ds}</span></span><span class="n">${n ? n + ' 條' : ''}</span>`;
      b.onclick = () => { S.pen[S.scheme] = key; S.open = false; S.tool = 'draw'; save(); refresh(); };
      box.appendChild(b); });
    return;
  }
  S.custom.forEach(c => {
    const key = 'cu:' + c.id, n = countLines(key), on = S.pen.cu === key;
    const row = document.createElement('div'); row.className = 'cat edit' + (on ? ' on' : '');
    row.innerHTML = `<button type="button" class="x" style="padding:0" aria-label="選這種筆">${sw(c.color, 6)}</button>
      <input type="text" maxlength="16" value="" aria-label="類別名稱"><span class="n">${n ? n + ' 條' : ''}</span>
      <button type="button" class="x del" aria-label="刪除這一類">✕</button>`;
    const inp = row.querySelector('input'); inp.value = c.label;
    const pickPen = () => { if (S.pen.cu !== key) { S.pen.cu = key; S.open = false; S.tool = 'draw'; save(); refresh(); } };
    row.querySelector('button').onclick = pickPen;
    row.onclick = e => { if (e.target === row) pickPen(); };
    inp.onfocus = () => { if (S.pen.cu !== key) { S.pen.cu = key; S.open = false; save(); renderLegend(); renderOverlay(); const i2 = $('legend').querySelectorAll('input')[S.custom.indexOf(c)]; i2 && i2.focus(); } };
    inp.oninput = () => { c.label = inp.value; save(); renderOverlay(); };
    const del = row.querySelector('.del'); let armed = null;
    del.onclick = () => {
      if (S.custom.length === 1) { toast('至少要留一類'); return; }
      if (n && !armed) { del.textContent = `再按一次（連同 ${n} 條線刪除）`; del.style.color = 'var(--warn)'; del.style.fontSize = '12px';
        armed = setTimeout(() => { armed = null; renderLegend(); }, 3000); return; }
      clearTimeout(armed);
      S.lines = S.lines.filter(l => l.cat !== key); S.custom = S.custom.filter(x => x !== c);
      if (S.pen.cu === key) S.pen.cu = 'cu:' + S.custom[0].id; S.open = false; save(); refresh(); };
    box.appendChild(row);
    if (on) { const cs = document.createElement('div'); cs.className = 'colors';
      PALETTE.forEach(col => { const b = document.createElement('button'); b.type = 'button'; b.style.background = col; b.setAttribute('aria-label', '顏色 ' + col);
        b.setAttribute('aria-pressed', col === c.color); b.onclick = () => { c.color = col; save(); refresh(); }; cs.appendChild(b); });
      box.appendChild(cs); }
  });
}
$('addCat').onclick = () => {
  const used = new Set(S.custom.map(c => c.color)); const col = PALETTE.find(c => !used.has(c)) || PALETTE[0];
  const c = {id: 'c' + (S.seq++), label: '', color: col}; S.custom.push(c); S.pen.cu = 'cu:' + c.id; S.open = false; save(); refresh();
  const ins = $('legend').querySelectorAll('input'); ins[ins.length - 1].focus();
};

function renderOverlay() {
  const t = $('mapTitle'); t.textContent = S.title; t.hidden = !S.title.trim();
  const items = legendItems(), lg = $('mapLegend');
  lg.hidden = !items.length;
  lg.innerHTML = `<b>${legendHeading()}</b>` + items.map(it => `<div>${sw(it.color, it.w, it.dash, it.casing)}<span>${esc(it.label)}</span></div>`).join('');
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

function setPressed(sel, fn) { document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', fn(b))); }
function refresh() {
  setPressed('[data-scheme]', b => b.dataset.scheme === S.scheme);
  $('toolDraw').setAttribute('aria-pressed', S.tool === 'draw'); $('toolInfo').setAttribute('aria-pressed', S.tool === 'info');
  $('modeRoad').setAttribute('aria-pressed', S.mode === 'road'); $('modeLine').setAttribute('aria-pressed', S.mode === 'line');
  $('map').classList.toggle('info', S.tool === 'info');
  $('presetWrap').hidden = S.scheme === 'cu'; $('showPreset').checked = S.preset;
  $('schemeHint').textContent = S.scheme === 'cu' ? '自己命名每一類線條代表什麼，例如研究範圍、訪談路線、危險路段。點色塊可以換顏色。' : SCHEMES[S.scheme].hint;
  $('endBtn').disabled = !S.open;
  renderLegend(); renderOverlay(); LABELS = []; drawPreset(); drawLines();
}

document.querySelectorAll('[data-scheme]').forEach(b => b.onclick = () => { S.scheme = b.dataset.scheme; S.open = false; save(); refresh(); });
$('showPreset').onchange = e => { S.preset = e.target.checked; save(); refresh(); };
$('toolDraw').onclick = () => { S.tool = 'draw'; save(); refresh(); };
$('toolInfo').onclick = () => { S.tool = 'info'; S.open = false; save(); refresh(); toast('點一條路，看它的身分'); };
$('modeRoad').onclick = () => { S.mode = 'road'; save(); refresh(); };
$('modeLine').onclick = () => { S.mode = 'line'; save(); refresh(); };
$('endBtn').onclick = () => { S.open = false; save(); refresh(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.open) { S.open = false; save(); refresh(); } });
$('undoBtn').onclick = () => {
  const l = S.lines[S.lines.length - 1]; if (!l) { toast('還沒有畫線'); return; }
  if (l.legs.length) l.legs.pop(); else S.lines.pop();
  S.open = S.lines.length > 0; save(); refresh(); };
(() => { const btn = $('clearBtn'); let armed = null;
  btn.onclick = () => { if (!S.lines.length) { toast('還沒有畫線'); return; }
    if (!armed) { btn.textContent = '再按一次確認清除'; btn.classList.add('warn'); armed = setTimeout(() => { armed = null; btn.textContent = '全部清除'; btn.classList.remove('warn'); }, 3000); return; }
    clearTimeout(armed); armed = null; btn.textContent = '全部清除'; btn.classList.remove('warn');
    S.lines = []; S.open = false; save(); refresh(); toast('已清除所有線條'); }; })();
$('titleIn').value = S.title;
$('titleIn').oninput = e => { S.title = e.target.value; save(); renderOverlay(); };

$('src').innerHTML = `分類資料：<a href="https://folldark.github.io/hemei-road-id/" target="_blank" rel="noopener">路的身分證</a>（交通部 113 年公告、和美主要計畫第四次通盤檢討道路編號表）。道路線形：OpenStreetMap（${(R.meta.osm || '').slice(0, 10)}）。都市計畫區界由國土測繪中心非都市土地使用分區圖反推，僅供參考。`;

/* ---------- 下載圖片 ---------- */
$('pngBtn').onclick = async () => {
  const btn = $('pngBtn'); btn.disabled = true; btn.textContent = '產生中…';
  try {
    map.closePopup();
    const el = $('map'), rect = el.getBoundingClientRect(), sc = 2;
    const cv = document.createElement('canvas'); cv.width = rect.width * sc; cv.height = rect.height * sc;
    const ctx = cv.getContext('2d'); ctx.scale(sc, sc);
    ctx.fillStyle = '#e4e8df'; ctx.fillRect(0, 0, rect.width, rect.height);
    const at = n => { const r = n.getBoundingClientRect(); return [r.left - rect.left, r.top - rect.top, r.width, r.height]; };
    ctx.save(); if (S.fade) ctx.filter = FADE;
    for (const img of el.querySelectorAll('.leaflet-tile-pane img.leaflet-tile-loaded')) {
      if (+getComputedStyle(img.parentNode.parentNode).opacity === 0) continue;
      try { ctx.drawImage(img, ...at(img)); } catch (e) {} }
    ctx.restore();
    for (const c of el.querySelectorAll('canvas')) ctx.drawImage(c, ...at(c));
    ctx.font = 'bold 12px ' + getComputedStyle(document.body).fontFamily; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const lb of LABELS) { const p = map.latLngToContainerPoint(lb.p), w = ctx.measureText(lb.text).width + 12;
      ctx.fillStyle = '#fff'; ctx.fillRect(p.x - w / 2 - 1.5, p.y - 10.5, w + 3, 21); ctx.fillStyle = lb.color; ctx.fillRect(p.x - w / 2, p.y - 9, w, 18);
      ctx.fillStyle = '#fff'; ctx.fillText(lb.text, p.x, p.y + .5); }
    for (const id of ['mapTitle', 'mapLegend']) { const n = $(id); if (!n.hidden) drawBox(ctx, n, rect); }
    ctx.font = '11px ' + getComputedStyle(document.body).fontFamily; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillStyle = 'rgba(255,255,255,.85)';
    const credit = '底圖 © 內政部國土測繪中心｜道路 © OpenStreetMap 貢獻者｜和美道路層級畫圖板', cw = ctx.measureText(credit).width;
    ctx.fillRect(rect.width - cw - 10, rect.height - 18, cw + 10, 18); ctx.fillStyle = '#333'; ctx.fillText(credit, rect.width - 5, rect.height - 3);
    const a = document.createElement('a'); a.download = (S.title.trim() || '和美道路層級圖') + '.png';
    a.href = cv.toDataURL('image/png'); a.click();
  } catch (e) { toast('產生圖片失敗，請改用螢幕截圖：' + e.message); }
  finally { btn.disabled = false; btn.textContent = '下載圖片'; }
};
// 把地圖上的標題框、圖例框照樣畫進圖片
function drawBox(ctx, n, rect) {
  const r = n.getBoundingClientRect(), x = r.left - rect.left, y = r.top - rect.top, ff = getComputedStyle(document.body).fontFamily;
  ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.strokeStyle = '#d4d9d4'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, r.width, r.height, 8) : ctx.rect(x, y, r.width, r.height); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  if (n.id === 'mapTitle') { ctx.fillStyle = '#1f2523'; ctx.font = 'bold 18px ' + ff; ctx.fillText(n.textContent, x + 12, y + r.height / 2); return; }
  const head = n.querySelector('b'), hr = head.getBoundingClientRect();
  ctx.fillStyle = '#5f6864'; ctx.font = '600 12px ' + ff; ctx.fillText(head.textContent, hr.left - rect.left, hr.top - rect.top + hr.height / 2);
  const items = legendItems();
  n.querySelectorAll('div').forEach((row, i) => { const it = items[i], rr = row.getBoundingClientRect(), ry = rr.top - rect.top + rr.height / 2, rx = rr.left - rect.left;
    ctx.save(); ctx.strokeStyle = it.color; ctx.lineWidth = it.casing ? 11 : Math.min(it.w, 7); ctx.lineCap = 'round'; if (it.dash) ctx.setLineDash([5, 3]);
    ctx.beginPath(); ctx.moveTo(rx + 3, ry); ctx.lineTo(rx + 31, ry); ctx.stroke();
    if (it.casing) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(rx + 3, ry); ctx.lineTo(rx + 31, ry); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = '#1f2523'; ctx.font = '13px ' + ff; ctx.fillText(it.label, rx + 42, ry); });
}

applyFade(); refresh();
setTimeout(() => map.invalidateSize(), 100);
