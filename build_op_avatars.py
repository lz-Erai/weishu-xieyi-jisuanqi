# -*- coding: utf-8 -*-
"""统一干员头像为「透明底头像」。

* 144 名卫戍内援：取参考站干员图鉴用的 /img/op/op_<charId>.webp 透明底头像（开源项目缩略图，PRTS 素材）
* 76 名外援 / 自选六星：取 PRTS `头像 <干员名>.png`（96px 缩略；Misery / Raidian / Mechanist 用 `(卫戍协议)` 版）
全部写入 codex_icons.json 的 op:<干员名>；网页里的 iconHTML 优先使用这些头像，因此伤害计算 / 图鉴 / 自选干员
显示的都是透明底头像，不再出现一团黑底、一团白底的方块。
用法：python build_op_avatars.py
"""
import io, json, os, re, sys, time, base64, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ.get('CODEX_SRC', r'E:\DSH\_tmp\sess\luzi')
sys.path.insert(0, os.environ.get('CODEX_DOM', r'E:\DSH\_tmp\sess'))
from domparse import parse, Node
BASE = 'https://prts.luzi66.de'

D = json.load(io.open(os.path.join(HERE, 'data.json'), encoding='utf-8'))
OPS = D['ops']
EXT = [o['n'] for o in OPS if o.get('cat')]
P = os.path.join(HERE, 'codex_icons.json')
ICONS = json.load(io.open(P, encoding='utf-8'))


def get(url, hdr=None, timeout=45):
    h = {'User-Agent': 'Mozilla/5.0 (local wpc calc)', 'Referer': 'https://prts.wiki/'}
    if hdr:
        h.update(hdr)
    for attempt in range(3):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=timeout).read()
        except Exception:
            time.sleep(1)
    return None


# ---------- 1) 144 名内援：参考站 /img/op/op_*.webp 透明底头像 ----------
root = parse('operators')
inner = {}
for img in root.findall('img'):
    src = img.attrs.get('src') or ''
    if not src.startswith('/img/op/op_'):
        continue
    # 头像 img 的父级容器里只有「头像 + 干员名」
    name = img.parent.text() if img.parent else ''
    name = name.strip()
    if name:
        inner.setdefault(name, src)
# 兜底：用 data.json 名字在父级文本里做包含匹配
names = [o['n'] for o in OPS]
inner2 = {}
for img in root.findall('img'):
    src = img.attrs.get('src') or ''
    if not src.startswith('/img/op/op_'):
        continue
    t = img.parent.text() if img.parent else ''
    for nm in names:
        if nm and nm in t:
            inner2.setdefault(nm, src)
for k, v in inner2.items():
    inner.setdefault(k, v)
print('internal op icons found in reference page:', len(inner), '| missing:', [o['n'] for o in OPS if not o.get('cat') and o['n'] not in inner][:10])


def fetch(item):
    key, url = item
    full = url if url.startswith('http') else BASE + url
    data = get(full, {'Referer': BASE + '/'})
    return key, data


todo = [('op:' + nm, src) for nm, src in inner.items() if nm not in EXT]
ok = 0; total = 0
if todo:
    with ThreadPoolExecutor(max_workers=10) as ex:
        for key, data in ex.map(fetch, todo):
            if data and len(data) > 100:
                ICONS[key] = 'data:image/webp;base64,' + base64.b64encode(data).decode()
                ok += 1; total += len(data)
print('internal transparent avatars saved: %d / %d, raw %.0f KB' % (ok, len(todo), total / 1024))

# ---------- 2) 76 名外援 / 自选六星：PRTS 头像 ----------
def api(params):
    url = 'https://prts.wiki/api.php?' + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={'User-Agent': 'dshtool/1.0 (local wpc calc)'})
    return json.loads(urllib.request.urlopen(req, timeout=60).read().decode('utf-8'))

info = {}
def query(titles):
    for i in range(0, len(titles), 40):
        batch = titles[i:i + 40]
        r = api({'action': 'query', 'titles': '|'.join('文件:' + t for t in batch), 'prop': 'imageinfo',
                 'iiprop': 'url|size', 'iiurlwidth': '96', 'format': 'json', 'formatversion': '2'})
        for p in r.get('query', {}).get('pages', []):
            if p.get('missing'):
                continue
            info[p['title'][3:]] = p['imageinfo'][0]

query(['头像 ' + n + '.png' for n in EXT])
query(['头像 %s(卫戍协议).png' % n for n in ('Misery', 'Raidian', 'Mechanist')])

ok_e, total_e, fail = 0, 0, []
for n in EXT:
    # 已从 PRTS 下过的不重复下载
    if ('op:' + n) in ICONS:
        ok_e += 1; continue
    ii = info.get('头像 ' + n + '.png') or info.get('头像 %s(卫戍协议).png' % n)
    if not ii:
        fail.append(n); continue
    data = get(ii.get('thumburl') or ii.get('url'))
    if not data:
        fail.append(n); continue
    mime = 'image/png' if data[:4] == b'\x89PNG' else ('image/webp' if data[:4] == b'RIFF' else 'image/jpeg')
    ICONS['op:' + n] = 'data:%s;base64,%s' % (mime, base64.b64encode(data).decode())
    ok_e += 1; total_e += len(data)

json.dump(ICONS, io.open(P, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
all_names = [o['n'] for o in OPS]
missing_all = [n for n in all_names if ('op:' + n) not in ICONS]
print('PRTS external avatars: %d / %d (new %d, raw %.0f KB, failed %s)' % (ok_e, len(EXT), len(EXT) - ok_e, total_e / 1024, fail))
print('op: avatars total %d / %d ; missing %s' % (len(all_names) - len(missing_all), len(all_names), missing_all[:10]))
print('codex_icons.json %.2f MB' % (os.path.getsize(P) / 1048576))
