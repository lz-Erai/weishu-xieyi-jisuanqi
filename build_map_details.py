# -*- coding: utf-8 -*-
"""抓取 10 张战场的详情页：可出现模式（权重与 PRTS 原文）、各场地尺寸/截图/统计（可部署格、出发点、防守点、整备区、预置装置…）、合成关卡。
结果写入 codex.json 的 mapDetail，并把各场地游戏内截图并入 codex_icons.json 的 mapfield:<#no>:<fieldIndex>。
用法：python build_map_details.py   （页面缓存在 E:\\DSH\\_tmp\\sess\\map_pages）
"""
import io, json, os, re, sys, time, base64, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
PAGES = os.environ.get('CODEX_MAPPAGES', r'E:\DSH\_tmp\sess\map_pages')
os.makedirs(PAGES, exist_ok=True)
sys.path.insert(0, os.environ.get('CODEX_DOM', r'E:\DSH\_tmp\sess'))
from domparse import P, Node
BASE = 'https://prts.luzi66.de'
P_JSON = os.path.join(HERE, 'codex.json')
D = json.load(io.open(P_JSON, encoding='utf-8'))
maps = D['maps']


def load(page, slug):
    p = os.path.join(PAGES, slug + '.html')
    if not (os.path.exists(p) and os.path.getsize(p) > 5000):
        url = BASE + '/regulation-s1/maps/%s/' % slug
        for attempt in range(3):
            try:
                d = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=45).read()
                io.open(p, 'wb').write(d); break
            except Exception:
                time.sleep(1)
    s = io.open(p, encoding='utf-8', errors='ignore').read()
    pr = P(); pr.feed(s); return pr.root


def kv_pairs(dl):
    out = []
    for d in dl.children:
        if isinstance(d, Node) and d.tag == 'div':
            dt = d.findall('dt'); dd = d.findall('dd')
            if dt and dd:
                out.append({'k': dt[0].text(' '), 'v': dd[0].text(' ')})
    return out


details = {}
img_tasks = {}
for m in maps:
    no, slug = m['no'], m.get('id') or ''
    if not slug:
        continue
    root = load('maps', slug)
    h1 = root.findall('h1')
    info = {'no': no, 'slug': slug, 'title': h1[0].text(' ') if h1 else ('战场 ' + no), 'banner': '', 'weights': [], 'prtsNote': '', 'coordNote': '', 'fields': [], 'merge': [], 'source': ''}
    # 12.02 调整提示
    for d in root.findall('p'):
        if d.attrs.get('id') == 'entity-change' or '这次调整改了这里' in d.text(' '):
            t = d.text(' ')
            t = re.sub(r'^\s*12\.02 调整\s*', '', t).strip()
            info['banner'] = (t.split('。')[0] + '。') if '。' in t else t; break
    for d in root.findall('p'):
        t = d.text(' ')
        if t.startswith('坐标写作'):
            info['coordNote'] = t; break
    for h in root.findall('h2'):
        sec = h.parent.parent
        title = h.text(' ')
        if title == '可出现的模式':
            for li in sec.findall('li'):
                parts = re.split(r'\s*·\s*', li.text(' '), maxsplit=1)
                if len(parts) == 2:
                    info['weights'].append({'pct': parts[0].strip(), 'modes': parts[1].strip()})
            for p in sec.findall('p'):
                t = p.text(' ')
                if 'PRTS' in t or '坐标写作' in t:
                    if '坐标写作' in t:
                        a, b = t.split('坐标写作', 1)
                        if a.strip(): info['prtsNote'] = (info['prtsNote'] + ' ' + a.strip()).strip()
                        info['coordNote'] = ('坐标写作' + b).strip()
                    else:
                        info['prtsNote'] = (info['prtsNote'] + ' ' + t).strip()
        elif title.startswith('场地'):
            sub = h.parent.findall('small')
            f = {'title': title, 'size': sub[0].text(' ') if sub else '', 'img': '', 'caption': '', 'stats': [], 'extra': ''}
            fig = sec.findall('figure')
            if fig:
                imgs = fig[0].findall('img')
                if imgs: f['img'] = imgs[0].attrs.get('src') or ''
                caps = fig[0].findall('figcaption')
                if caps: f['caption'] = caps[0].text(' ')
            for dl in sec.findall('dl'):
                f['stats'] += kv_pairs(dl)
            info['fields'].append(f)
            if f['img']:
                img_tasks['mapfield:%s:%d' % (no, len(info['fields']))] = f['img']
        elif title == '合成关卡':
            for c in sec.children:
                if not isinstance(c, Node) or 'sec-h' in (c.attrs.get('class') or ''):
                    continue
                if c.tag in ('p', 'li'):
                    t = c.text(' ')
                    if t: info['merge'].append(t)
                elif c.tag in ('ul', 'ol'):
                    for li in c.findall('li'):
                        t = li.text(' ')
                        if t: info['merge'].append(t)
                else:
                    t = c.text(' ')
                    if t: info['merge'].append(t)
        elif title == '来源':
            info['source'] = ' '.join(sec.text(' ').split())[:400]
    details[no] = info

D['mapDetail'] = details
json.dump(D, io.open(P_JSON, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('maps detail:', len(details), '| fields:', {k: len(v['fields']) for k, v in details.items()})
for no in ('#01', '#06'):
    v = details.get(no, {})
    print(no, 'banner:', v.get('banner', '')[:60]); print('  weights:', v.get('weights')); print('  prts:', v.get('prtsNote', '')[:80]); print('  coord:', v.get('coordNote', '')[:50])
    for f in v.get('fields', [])[:1]: print('  field1:', f['title'], f['size'], f['img'], [(s['k'], s['v'][:30]) for s in f['stats']])
    print('  merge:', v.get('merge'))

# 下载场地截图并并入 codex_icons.json
IC_P = os.path.join(HERE, 'codex_icons.json')
ICONS = json.load(io.open(IC_P, encoding='utf-8'))
todo = [(k, u) for k, u in img_tasks.items() if k not in ICONS]


def fetch(item):
    k, u = item
    url = u if u.startswith('http') else BASE + u
    for attempt in range(3):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Referer': BASE + '/'}), timeout=45).read()
            return k, data
        except Exception:
            time.sleep(1)
    return k, None

ok = 0; raw = 0
if todo:
    with ThreadPoolExecutor(max_workers=8) as ex:
        for k, data in ex.map(fetch, todo):
            if data:
                ICONS[k] = 'data:image/webp;base64,' + base64.b64encode(data).decode(); ok += 1; raw += len(data)
    json.dump(ICONS, io.open(IC_P, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('field images downloaded:', ok, '/', len(todo), 'raw %.0f KB' % (raw / 1024), '| codex_icons %.1f MB' % (os.path.getsize(IC_P) / 1048576))
