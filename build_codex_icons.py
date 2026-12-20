# -*- coding: utf-8 -*-
"""下载图鉴条目小图标并内嵌为 codex_icons.json（data URI，离线可用）。

图标来源：卫戍协议研究所图鉴页面引用的 /img/{strat,equip,enemy,map,bond} 缩略图（开源项目素材，游戏版权归鹰角）。
用法：python build_codex_icons.py   （HTML 缓存目录默认 E:\\DSH\\_tmp\\sess\\luzi，可用 CODEX_SRC 覆盖）
"""
import io, json, os, re, sys, time, base64, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ.get('CODEX_SRC', r'E:\DSH\_tmp\sess\luzi')
sys.path.insert(0, os.environ.get('CODEX_DOM', r'E:\DSH\_tmp\sess'))
from domparse import parse, Node
BASE = 'https://prts.luzi66.de'


def kids(n, tags=('td', 'th')):
    return [c for c in n.children if isinstance(c, Node) and c.tag in tags]


def rows_of(table):
    out = []
    for r in table.findall('tr'):
        cells = kids(r)
        if cells:
            out.append(cells)
    return out


wanted = {}   # key -> url

# ---- 策略 ----
root = parse('strategies')
for cells in rows_of(root.findall('table')[0])[1:]:
    name = cells[0].text()
    imgs = cells[0].findall('img')
    if name and imgs and imgs[0].attrs.get('src'):
        wanted['strat:' + name] = imgs[0].attrs['src']

# ---- 装备 ----
root = parse('equipment')
for cells in rows_of(root.findall('table')[0])[1:]:
    name = cells[0].text()
    imgs = cells[0].findall('img')
    # 装备表第一格可能是图标 + 名字；若没有 img 尝试整行
    if not imgs:
        imgs = cells[0].findall('img')
    if name and imgs and imgs[0].attrs.get('src'):
        wanted['equip:' + name] = imgs[0].attrs['src']

# ---- 敌人 ----
root = parse('enemies')
for a in root.findall('a'):
    href = a.attrs.get('href') or ''
    if not href.startswith('/regulation-s1/enemies/'):
        continue
    imgs = a.findall('img')
    if not imgs or not imgs[0].attrs.get('src'):
        continue
    cl = a.attrs.get('class') or ''
    t = a.text()
    if 'flex min-w-0 items-center gap-2' in cl:
        m = re.match(r'^(.*?)\s*(?:(?:物理|法术|元素|真实)(?:/(?:物理|法术|元素|真实))*|无伤害)(?:\s*·\s*(?:前半|后半))?\s*$', t)
        name = m.group(1).strip() if m else t.strip()
    else:
        name = t.strip()
    if name and name not in ('图鉴',):
        wanted.setdefault('enemy:' + name, imgs[0].attrs['src'])

# ---- 地图 ----
root = parse('maps')
for a in root.findall('a', 'frame'):
    num = a.findall('span', 'num')
    imgs = [i for i in a.findall('img') if '/img/map/' in (i.attrs.get('src') or '')]
    if num and imgs and imgs[0].attrs.get('src'):
        wanted['map:' + num[0].text()] = imgs[0].attrs['src']

# ---- 盟约 ----
s = io.open(os.path.join(SRC, 'bonds.html'), encoding='utf-8', errors='ignore').read()
id2name = {}
for m in re.finditer(r'ic bi-([A-Za-z0-9_]+)"[^>]*>(.*?)</span>', s, flags=re.S):
    after = s[m.end():m.end() + 260]
    mm = re.search(r'<div class="font-medium">([^<]+)</div>', after)
    if mm:
        id2name[m.group(1)] = mm.group(1).strip()
css = {}
for m in re.finditer(r'\.bi-([A-Za-z0-9_]+)\{--i:url\(([^)]+)\)\}', s):
    css[m.group(1)] = m.group(2)
for cid, url in css.items():
    nm = id2name.get(cid)
    if nm:
        wanted['bond:' + nm] = url
print('wanted icons:', len(wanted), '| bonds mapped:', len(id2name), '| css:', len(css))


def fetch(item):
    key, url = item
    u = url if url.startswith('http') else BASE + url
    for attempt in range(3):
        try:
            req = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0', 'Referer': BASE + '/'})
            data = urllib.request.urlopen(req, timeout=45).read()
            if len(data) < 30:
                raise ValueError('too small')
            return key, u, data
        except Exception as e:
            if attempt == 2:
                return key, u, None
            time.sleep(1)


out = {}
fail = []
total = 0
t0 = time.time()
with ThreadPoolExecutor(max_workers=12) as ex:
    for i, (key, u, data) in enumerate(ex.map(fetch, list(wanted.items()))):
        if not data:
            fail.append((key, u)); continue
        mime = 'image/png' if u.lower().split('?')[0].endswith('.png') else ('image/svg+xml' if u.lower().endswith('.svg') else 'image/webp')
        out[key] = 'data:%s;base64,%s' % (mime, base64.b64encode(data).decode())
        total += len(data)
print('downloaded %d icons, raw %.0f KB, %.0f s, failed %d' % (len(out), total / 1024, time.time() - t0, len(fail)))
for k, u in fail[:10]:
    print('  FAIL', k, u)
# 未下载成功的键也补空？不补，前端有占位
p = os.path.join(HERE, 'codex_icons.json')
json.dump(out, io.open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('written', p, '%.0f KB' % (os.path.getsize(p) / 1024))
from collections import Counter
print(Counter(k.split(':')[0] for k in out))
for k in list(out)[:3]:
    print(' sample', k, out[k][:46])
