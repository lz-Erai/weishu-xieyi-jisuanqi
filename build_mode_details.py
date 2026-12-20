# -*- coding: utf-8 -*-
"""解析参考站「模式一览」页面的补充内容：规程等级 1–20、联合模拟奖杯（含图标）、获取效率、商店等级表。
写入 codex.json 的 modeDetail；奖杯图标并入 codex_icons.json 的 trophy:<n>。
"""
import io, json, os, re, sys, time, base64, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ.get('CODEX_SRC', r'E:\DSH\_tmp\sess\luzi')
sys.path.insert(0, os.environ.get('CODEX_DOM', r'E:\DSH\_tmp\sess'))
from domparse import parse, Node
BASE = 'https://prts.luzi66.de'

root = parse('modes')
secs = {}
for h in root.findall('h2'):
    secs[h.text()] = h.parent.parent

md = {}

# ---- 规程等级 1–20 ----
sec = secs['规程等级 1–20']
h2 = sec.findall('h2')[0]
small = h2.parent.findall('small')
md['levelRule'] = small[0].text(' ').replace('游戏数据','').strip() if small else ''
levels = []
ol = sec.findall('ol')[0]
for li in ol.findall('li'):
    divs = [d for d in li.children if isinstance(d, Node) and d.tag == 'div']
    if len(divs) >= 2:
        levels.append({'lv': divs[0].text(' ').strip(), 'mult': divs[1].text(' ').strip(), 'group': divs[2].text(' ').strip() if len(divs) > 2 else ''})
md['levels'] = levels
ul = sec.findall('ul')[0]
md['levelNotes'] = [li.text(' ') for li in ul.findall('li')]

# ---- 联合模拟奖杯 ----
sec = secs['联合模拟奖杯']
h2 = sec.findall('h2')[0]
small = h2.parent.findall('small')
md['trophyDesc'] = small[0].text(' ') if small else ''
trophies = []
for ol in sec.findall('ol'):
    for i, li in enumerate(ol.findall('li')):
        t = li.text(' ')
        m = re.match(r'^\s*(\d+\+?)\s*第\s*(\d+)\s*级\s*$', t)
        if m:
            trophies.append({'points': m.group(1), 'label': '第 ' + m.group(2) + ' 级', 'key': 'trophy:' + m.group(2), 'src': '/img/trophy/regulation-s1/trophy_level%s_icon.webp' % m.group(2)})
md['trophies'] = trophies
eff = []
for d in sec.findall('div'):
    t = d.text(' ')
    if t.startswith('获取效率'):
        for nm, lv in re.findall(r'(标准模拟|险境模拟|绝境模拟|终极模拟)(低|中|高)', t):
            eff.append({'n': nm, 'v': lv})
md['efficiency'] = eff

# ---- 商店等级表 ----
sec = secs['商店等级表']
h2 = sec.findall('h2')[0]
small = h2.parent.findall('small')
md['shopDesc'] = small[0].text(' ') if small else ''
tables = sec.findall('table')
rows = []
if tables:
    for tr in tables[0].findall('tr'):
        cells = [c.text(' ') for c in tr.children if isinstance(c, Node) and c.tag in ('td', 'th')]
        if cells and re.match(r'^\d+$', cells[0].strip()) and len(cells) >= 7:
            rows.append({'lv': cells[0].strip(), 'std': [cells[1], cells[2]], 'other': [cells[3], cells[4]], 'speed': [cells[5], cells[6]]})
md['shopRows'] = rows
md['shopNotes'] = [p.text(' ') for p in sec.findall('p')]

P_JSON = os.path.join(HERE, 'codex.json')
D = json.load(io.open(P_JSON, encoding='utf-8'))
D['modeDetail'] = md
json.dump(D, io.open(P_JSON, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('modeDetail: levels', len(levels), 'notes', len(md['levelNotes']), '| trophies', len(trophies), [(t['points'], t['label']) for t in trophies], '| eff', eff, '| shop rows', len(rows))

# ---- 下载奖杯图标并并入 codex_icons.json ----
IC_P = os.path.join(HERE, 'codex_icons.json')
ICONS = json.load(io.open(IC_P, encoding='utf-8'))
added = 0; fail = []
for t in trophies:
    key = t['key']
    if key in ICONS:
        continue
    url = BASE + t['src']
    data = None
    for attempt in range(3):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Referer': BASE + '/'}), timeout=45).read(); break
        except Exception:
            time.sleep(1)
    if data:
        ICONS[key] = 'data:image/webp;base64,' + base64.b64encode(data).decode(); added += 1
    else:
        fail.append(key)
if added:
    json.dump(ICONS, io.open(IC_P, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('trophy icons added:', added, 'failed:', fail, '| codex_icons %.2f MB' % (os.path.getsize(IC_P) / 1048576))
