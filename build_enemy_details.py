# -*- coding: utf-8 -*-
"""抓取每个敌人的详情页（能力 / 图鉴描述 / 属性 / 特训与悬赏信息），写进 codex.json 的 enemyDetail。

来源：卫戍协议研究所敌人图鉴（能力与描述来自游戏内敌人图鉴 / PRTS；属性来自解包数据）。
用法：python build_enemy_details.py   （页面缓存到 E:\\DSH\\_tmp\\sess\\enemy_pages，可用 CODEX_PAGES 覆盖）
"""
import io, json, os, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ.get('CODEX_SRC', r'E:\DSH\_tmp\sess\luzi')
PAGES = os.environ.get('CODEX_PAGES', r'E:\DSH\_tmp\sess\enemy_pages')
os.makedirs(PAGES, exist_ok=True)
sys.path.insert(0, os.environ.get('CODEX_DOM', r'E:\DSH\_tmp\sess'))
from domparse import parse, Node
BASE = 'https://prts.luzi66.de'


def kids(n, tags=('td', 'th')):
    return [c for c in n.children if isinstance(c, Node) and c.tag in tags]


# 1) 名称 → 详情页 href
s = io.open(os.path.join(SRC, 'enemies.html'), encoding='utf-8', errors='ignore').read()
pr = __import__('domparse').P(); pr.feed(s); root = pr.root
links = {}
for a in root.findall('a'):
    href = a.attrs.get('href') or ''
    if not href.startswith('/regulation-s1/enemies/'):
        continue
    imgs = a.findall('img')
    if not imgs:
        continue
    cl = a.attrs.get('class') or ''
    t = a.text()
    if 'flex min-w-0 items-center gap-2' in cl:
        m = re.match(r'^(.*?)\s*(?:(?:物理|法术|元素|真实)(?:/(?:物理|法术|元素|真实))*|无伤害)(?:\s*·\s*(?:前半|后半))?\s*$', t)
        nm = m.group(1).strip() if m else t.strip()
    else:
        nm = t.strip()
    if nm and nm not in links:
        links[nm] = href
print('enemy links:', len(links))


def fetch(item):
    nm, href = item
    slug = href.rstrip('/').split('/')[-1]
    p = os.path.join(PAGES, slug + '.html')
    if os.path.exists(p) and os.path.getsize(p) > 5000:
        return nm, slug, True
    url = BASE + href
    for attempt in range(3):
        try:
            d = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=45).read()
            io.open(p, 'wb').write(d)
            return nm, slug, True
        except Exception:
            time.sleep(1)
    return nm, slug, False


t0 = time.time(); ok = 0; fails = []
with ThreadPoolExecutor(max_workers=10) as ex:
    for nm, slug, good in ex.map(fetch, list(links.items())):
        if good: ok += 1
        else: fails.append(nm)
print('fetched', ok, 'fails', len(fails), 'in %.0f s' % (time.time() - t0), fails[:5])


def section_items(sec):
    """取一个 section 里除标题外的条目文本（li 逐条；表格转成行；其余取 text）。"""
    out = []
    for c in sec.children:
        if not isinstance(c, Node):
            continue
        cl = c.attrs.get('class') or ''
        if 'sec-h' in cl:
            continue
        if c.tag == 'ul' or c.tag == 'ol':
            for li in c.findall('li'):
                t = li.text(' ')
                if t: out.append(t)
        elif c.tag == 'table':
            for tr in c.findall('tr'):
                cells = [x.text(' ') for x in kids(tr, ('td', 'th'))]
                cells = [x for x in cells if x]
                if cells: out.append(' ｜ '.join(cells))
        else:
            tbls = c.findall('table')
            if tbls:
                for tb in tbls:
                    for tr in tb.findall('tr'):
                        cells = [x.text(' ') for x in kids(tr, ('td', 'th'))]
                        cells = [x for x in cells if x]
                        if cells: out.append(' ｜ '.join(cells))
            else:
                t = c.text(' ')
                if t: out.append(t)
    return out


def parse_page(nm, slug):
    p = os.path.join(PAGES, slug + '.html')
    if not os.path.exists(p):
        return nm, None
    s = io.open(p, encoding='utf-8', errors='ignore').read()
    pr = __import__('domparse').P(); pr.feed(s); r = pr.root
    detail = {'slug': slug, 'href': '/regulation-s1/enemies/' + slug + '/', 'abil': [], 'desc': '', 'stats': [], 'extras': []}
    for h in r.findall('h2'):
        title = h.text()
        sec = h.parent.parent if h.parent and h.parent.parent else None
        if sec is None:
            continue
        if title == '能力':
            for li in sec.findall('li'):
                t = li.text(' ')
                if t: detail['abil'].append(t)
        elif title == '图鉴描述':
            ps = sec.findall('p')
            if ps:
                detail['desc'] = ' '.join(x.text(' ') for x in ps)
            else:
                it = section_items(sec)
                detail['desc'] = ' '.join(it)
        elif title == '属性':
            for dl in sec.findall('dl'):
                dts = [c for c in dl.children if isinstance(c, Node) and c.tag == 'dt']
                dds = [c for c in dl.children if isinstance(c, Node) and c.tag == 'dd']
                # 有的 dl 里可能有包裹层；退化用 findall 顺序
                if not dts or not dds:
                    dts = dl.findall('dt'); dds = dl.findall('dd')
                for i, dt in enumerate(dts):
                    if i < len(dds):
                        detail['stats'].append([dt.text(' '), dds[i].text(' ')])
        elif title == '来源':
            continue
        else:
            items = section_items(sec)
            if title == '特训敌人' and items:
                # 第一项是标题说明（特训敌人·特异 · 主敌人...），保留
                pass
            if items:
                detail['extras'].append({'h': title, 'items': items})
    return nm, detail


details = {}
with ThreadPoolExecutor(max_workers=6) as ex:
    for nm, det in ex.map(lambda x: parse_page(x[0], x[1].rstrip('/').split('/')[-1]), list(links.items())):
        if det and (det['abil'] or det['desc'] or det['stats'] or det['extras']):
            details[nm] = det

P = os.path.join(HERE, 'codex.json')
D = json.load(io.open(P, encoding='utf-8'))
D['enemyDetail'] = details
json.dump(D, io.open(P, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('details:', len(details), '| codex.json %.1f KB' % (os.path.getsize(P) / 1024))
for nm in ['假想敌：胄', '法术大师A2', '重装五十夫长']:
    d = details.get(nm)
    print('---', nm, ':: abil', len(d['abil']) if d else None, 'stats', len(d['stats']) if d else None, 'extras', [x['h'] for x in d['extras']] if d else None)
    if d:
        print('   abil[0]:', d['abil'][0][:140] if d['abil'] else '')
        print('   desc:', d['desc'][:100])
        print('   stats:', d['stats'][:6])
