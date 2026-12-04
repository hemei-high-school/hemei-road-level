# 從國土測繪中心「非都市土地使用分區圖」(WMTS nURBAN1) 的圖磚反推和美都市計畫區界。
# 非都市分區圖在都市計畫區內沒有著色（透明），所以「包含鎮中心的那一塊透明區」就是都市計畫區。
# 這是推得的近似界線（圖磚解析度 z16 約 2 公尺／像素），不是都市計畫樁位。
#
# 用法（需要 Pillow，請在 venv 內）：
#   python3 -m venv .venv && .venv/bin/pip install pillow
#   .venv/bin/python tools/extract_boundary.py
# 輸出 tools/data/plan_boundary.json
import json, math, os, sys
from collections import deque
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
TD = os.path.join(HERE, 'data', 'nurban1_z16')
z, x0, x1, y0, y1 = map(int, open(os.path.join(TD, 'rng')).read().split())
W, H = (x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256

alpha = Image.new('L', (W, H), 0)
for x in range(x0, x1 + 1):
    for y in range(y0, y1 + 1):
        t = Image.open(os.path.join(TD, f'{x}_{y}.png')).convert('RGBA')
        alpha.paste(t.getchannel('A'), ((x - x0) * 256, (y - y0) * 256))
A = alpha.load()

def px(lat, lon):
    n = 2 ** z
    fx = (lon + 180) / 360 * n
    fy = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return (fx - x0) * 256, (fy - y0) * 256

def ll(X, Y):
    n = 2 ** z
    fx = X / 256 + x0; fy = Y / 256 + y0
    lon = fx / n * 360 - 180
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * fy / n))))
    return lat, lon

# 1. 從鎮中心（和美鎮公所附近）往外填「透明」像素
cx, cy = map(int, px(24.1105, 120.4975))
assert A[cx, cy] < 20, '鎮中心不是透明像素，圖磚範圍或圖層可能變了'
inside = bytearray(W * H)
q = deque([(cx, cy)]); inside[cy * W + cx] = 1
while q:
    x, y = q.popleft()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        u, v = x + dx, y + dy
        if 0 <= u < W and 0 <= v < H and not inside[v * W + u] and A[u, v] < 20:
            inside[v * W + u] = 1; q.append((u, v))
touch = any(inside[x] or inside[(H - 1) * W + x] for x in range(W)) or any(inside[y * W] or inside[y * W + W - 1] for y in range(H))
if touch:
    sys.exit('填色碰到圖磚邊緣：都市計畫區沒有被非都市土地包圍，請擴大圖磚範圍')

# 2. 補洞：從外框往內填「不是 inside」的像素，填不到的就是洞
outside = bytearray(W * H)
q = deque()
for x in range(W):
    for y in (0, H - 1):
        if not inside[y * W + x] and not outside[y * W + x]: outside[y * W + x] = 1; q.append((x, y))
for y in range(H):
    for x in (0, W - 1):
        if not inside[y * W + x] and not outside[y * W + x]: outside[y * W + x] = 1; q.append((x, y))
while q:
    x, y = q.popleft()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        u, v = x + dx, y + dy
        if 0 <= u < W and 0 <= v < H and not outside[v * W + u] and not inside[v * W + u]:
            outside[v * W + u] = 1; q.append((u, v))
M = lambda x, y: 0 <= x < W and 0 <= y < H and not outside[y * W + x]

# 3. 沿外緣描邊（Moore neighbour tracing）
start = None
for y in range(H):
    for x in range(W):
        if M(x, y): start = (x, y); break
    if start: break
nb = [(-1, 0), (-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1)]
contour = [start]; cur = start; back = 0
while True:
    for k in range(8):
        d = (back + k) % 8
        nx, ny = cur[0] + nb[d][0], cur[1] + nb[d][1]
        if M(nx, ny):
            back = (d + 6) % 8
            cur = (nx, ny); break
    if cur == start: break
    contour.append(cur)
    if len(contour) > 500000: sys.exit('描邊失敗')

# 4. Douglas–Peucker 簡化（容許 3 像素，約 6 公尺）
def dp(pts, eps):
    stack = [(0, len(pts) - 1)]; keep = {0, len(pts) - 1}
    while stack:
        a, b = stack.pop()
        ax, ay = pts[a]; bx, by = pts[b]; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy) or 1
        best, bi = 0, -1
        for i in range(a + 1, b):
            d = abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L
            if d > best: best, bi = d, i
        if best > eps: keep.add(bi); stack += [(a, bi), (bi, b)]
    return [pts[i] for i in sorted(keep)]
half = len(contour) // 2
simp = dp(contour[:half + 1], 3)[:-1] + dp(contour[half:] + [contour[0]], 3)[:-1]
poly = [[round(a, 6), round(b, 6)] for a, b in (ll(x + .5, y + .5) for x, y in simp)]
area_px = sum(1 for i in range(W * H) if not outside[i])
mpp = 156543.03 * math.cos(math.radians(24.11)) / 2 ** z
out = {'source': '國土測繪中心 WMTS nURBAN1（非都市土地使用分區圖）z%d 圖磚之透明區反推' % z,
       'note': '近似界線，非都市計畫樁位；含鎮中心的連通透明區，已補洞',
       'area_km2': round(area_px * mpp * mpp / 1e6, 2), 'polygon': poly}
json.dump(out, open(os.path.join(HERE, 'data', 'plan_boundary.json'), 'w'), ensure_ascii=False)
print('contour', len(contour), '-> vertices', len(poly), 'area km2', out['area_km2'])
