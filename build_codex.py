# -*- coding: utf-8 -*-
"""构建图鉴数据 codex.json。

数据来源：
  * 盟约 / 干员 / 装备 / 领袖数据 —— 本仓库 data.json、stack_rules.json（来自 PRTS）
  * 策略 / 机变 / 地图 / 模式 / 自选 / 敌人名单 / 版本变化 —— 抓取自「卫戍协议研究所」图鉴页面（该站与 PRTS 逐条比对，12.02 调整版）
用法：python build_codex.py   （抓取缓存目录默认 E:\\DSH\\_tmp\\sess\\luzi，可用环境变量 CODEX_SRC 覆盖）
"""
import io, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ.get('CODEX_SRC', r'E:\DSH\_tmp\sess\luzi')
sys.path.insert(0, os.environ.get('CODEX_DOM', r'E:\DSH\_tmp\sess'))
from domparse import parse, Node


def kids(n, tags=('td', 'th')):
    return [c for c in n.children if isinstance(c, Node) and c.tag in tags]


def rows_of(table):
    out = []
    for r in table.findall('tr'):
        cells = kids(r)
        if cells:
            out.append(cells)
    return out


D = json.load(io.open(os.path.join(HERE, 'data.json'), encoding='utf-8'))
R = json.load(io.open(os.path.join(HERE, 'stack_rules.json'), encoding='utf-8'))
COVNAMES = [c['n'] for c in D['cov']]
COVNAMES_SORTED = sorted(COVNAMES, key=len, reverse=True)
OPNAMES_SORTED = sorted([o['n'] for o in D['ops']], key=len, reverse=True)

codex = {'meta': {'source': '卫戍协议研究所图鉴（与 PRTS 比对，12.02 调整版）', 'adjusted': '2026-12-02'}}


def split_covs(text):
    """把粘连的盟约名拆开（按已知 26 个盟约名最长匹配）。"""
    text = (text or '').strip()
    if not text or text in ('—', '-', '全部'):
        return []
    out, rest = [], text
    while rest:
        hit = next((c for c in COVNAMES_SORTED if rest.startswith(c)), None)
        if hit:
            out.append(hit); rest = rest[len(hit):]
        else:
            # 跳过未知字符
            rest = rest[1:]
    return out


# ---------------- 策略 ----------------
root = parse('strategies')
table = root.findall('table')[0]
strategies = []
for cells in rows_of(table)[1:]:
    txt = [c.text() for c in cells]
    if len(txt) < 8:
        continue
    name_cell = cells[0]
    href = next((a.attrs.get('href') for a in name_cell.findall('a') if a.attrs.get('href')), '')
    banned = []
    for sp in name_cell.findall('span'):
        ttl = sp.attrs.get('title') or ''
        if '禁用' in ttl:
            banned.append(ttl)
    skill_raw = txt[4]
    skill = skill_raw.split('每回合')[0].strip()
    usage = ('每回合' + skill_raw.split('每回合', 1)[1]) if '每回合' in skill_raw else ''
    covs = [s.text() for s in cells[7].findall('span', 'bchip')]
    strategies.append({'n': txt[0], 'by': txt[1], 'hp': txt[2], 'type': txt[3], 'skill': skill, 'usage': usage,
                       'cost': txt[5], 'eff': txt[6], 'cov': covs, 'ban': banned, 'id': href.rstrip('/').split('/')[-1]})
codex['strategies'] = strategies

# ---------------- 装备（图鉴表，含售价与标记） ----------------
root = parse('equipment')
table = root.findall('table')[0]
equips = []
for cells in rows_of(table)[1:]:
    txt = [c.text() for c in cells]
    if len(txt) < 7:
        continue
    equips.append({'n': txt[0], 'rank': txt[1], 'price': txt[2], 'base': txt[3], 'adv': txt[4], 'cov': txt[5], 'tags': txt[6]})
codex['equips'] = equips

# ---------------- 模式 ----------------
root = parse('modes')
tables = root.findall('table')
modes = []
for cells in rows_of(tables[0])[1:]:
    txt = [c.text() for c in cells]
    if len(txt) < 6:
        continue
    m = re.match(r'\s*(\d+)', txt[4])
    enabled = int(m.group(1)) if m else txt[4]
    all_on = ('全部' in txt[4] + txt[5]) or txt[4].strip().startswith('26')
    disabled = [] if all_on or txt[5] in ('—', '-', '') else split_covs(txt[5])
    modes.append({'n': txt[0], 'code': txt[1], 'type': txt[2], 'unlock': txt[3], 'enabled': enabled, 'disabled': disabled})
for m in modes:
    mm = re.match(r'^规程等级\s*(\d+)\s*[–~-]\s*(\d+)$', m['n'])
    m['span'] = (int(mm.group(2)) - int(mm.group(1)) + 1) if mm else 1
codex['modes'] = modes
codex['modeCount'] = sum(m['span'] for m in modes)
level_table = [[c.text() for c in row] for row in rows_of(tables[1])] if len(tables) > 1 else []
codex['levelTable'] = level_table

# ---------------- 机变阶段 ----------------
root = parse('events')
events = []
for sec in root.findall('section', 'sec'):
    h2 = sec.findall('h2')
    if not h2:
        continue
    group = h2[0].text()
    for d in sec.findall('div', idprefix='event.'):
        nm = d.findall('span', 'font-medium')
        if not nm:
            continue
        prose = d.findall('span', 'prose-game')
        desc = prose[0].text() if prose else ''
        tags = [a.text() for a in d.findall('a', 'chip') if a.text()]
        tags += [s.text() for s in d.findall('span', 'bchip') if s.text()]
        # 同一张卡片里也可能有多个 prose span（数值高亮），拼接
        if len(prose) > 1:
            desc = ' '.join(p.text() for p in prose)
        events.append({'g': group, 'n': nm[0].text(), 'd': desc, 'tags': tags})
codex['events'] = events

# ---------------- 地图 ----------------
root = parse('maps')
maps = []
for a in root.findall('a', 'frame'):
    num = a.findall('span', 'num')
    tg = a.findall('span', 'tg')
    if not num:
        continue
    modes_div = [d for d in a.findall('div') if 'text-xs' in (d.attrs.get('class') or '') and 'mt-1' in (d.attrs.get('class') or '')]
    info_div = [d for d in a.findall('div') if 'text-[11px]' in (d.attrs.get('class') or '')]
    maps.append({'no': num[0].text(), 'n': '·'.join(t.text() for t in tg if t.text()), 'modes': modes_div[0].text() if modes_div else '',
                 'info': info_div[0].text() if info_div else '', 'id': a.attrs.get('href', '').rstrip('/').split('/')[-1]})
codex['maps'] = maps

# ---------------- 敌人 ----------------
root = parse('enemies')
tables = root.findall('table')
leaders = []
for cells in rows_of(tables[0])[1:]:
    txt = [c.text() for c in cells]
    if len(txt) >= 3 and txt[0]:
        leaders.append({'n': txt[0], 'hp': txt[1], 'core': txt[2]})
def enemy_section(title):
    out, seen = [], set()
    for sec in root.findall('section', 'sec'):
        hs = sec.findall('h2')
        if not hs or hs[0].text() != title:
            continue
        for a in sec.findall('a'):
            href = a.attrs.get('href') or ''
            if not href.startswith('/regulation-s1/enemies/'):
                continue
            cl = a.attrs.get('class') or ''
            t = a.text()
            if 'flex min-w-0 items-center gap-2' in cl:
                m = re.match(r'^(.*?)\s*((?:(?:物理|法术|元素|真实)(?:/(?:物理|法术|元素|真实))*|无伤害)(?:\s*·\s*(?:前半|后半))?)\s*$', t)
                if m:
                    name = m.group(1).strip()
                    sub = m.group(2).strip()
                else:
                    name, sub = t.strip(), ''
            elif 'inline-flex items-center gap-1' in cl:
                name, sub = t.strip(), ''
            else:
                continue
            if not name or name in seen:
                continue
            seen.add(name)
            out.append({'n': name, 'sub': sub})
    return out

trained = enemy_section('特训敌人')
bounty = [x['n'] for x in enemy_section('仅在悬赏中出现的敌人')]

# ---- 特训敌人按「特训类型」分组（主敌人 + 随行） ----
trained_groups = []
for sec in root.findall('section', 'sec'):
    hs = sec.findall('h2')
    if not hs or hs[0].text() != '特训敌人':
        continue
    wraps = [c for c in sec.children if isinstance(c, Node) and 'space-y-5' in (c.attrs.get('class') or '')]
    if not wraps:
        continue
    for g in [c for c in wraps[0].children if isinstance(c, Node)]:
        hdr = [x for x in g.children if isinstance(x, Node) and 'mb-2' in (x.attrs.get('class') or '')]
        if not hdr:
            continue
        hdr = hdr[0]
        h3 = hdr.findall('h3')
        gtype = h3[0].text() if h3 else ''
        spans = [x.text(' ') for x in hdr.findall('span') if x.text(' ')]
        gdesc = spans[0] if spans else ''
        gcount = next((x for x in spans if x.startswith('主')), '')
        gextra = next((x for x in spans if '抽取数' in x), '')
        main = []
        grids = [x for x in g.children if isinstance(x, Node) and 'grid' in (x.attrs.get('class') or '')]
        for a in (grids[0].findall('a') if grids else []):
            href = a.attrs.get('href') or ''
            if not href.startswith('/regulation-s1/enemies/'):
                continue
            t = a.text()
            m = re.match(r'^(.*?)\s*(?:(?:物理|法术|元素|真实)(?:/(?:物理|法术|元素|真实))*|无伤害)(?:\s*·\s*(?:前半|后半))?\s*$', t)
            nm = m.group(1).strip() if m else t.strip()
            sub = t[len(nm):].strip() if m else ''
            if nm:
                main.append({'n': nm, 'sub': sub})
        followers = []
        for p in [x for x in g.children if isinstance(x, Node) and x.tag == 'p']:
            pt = p.text(' ')
            if '随行' in pt:
                body = pt.split('：', 1)[-1]
                for nm in [x.strip() for x in body.split('、') if x.strip()]:
                    followers.append(nm)
        trained_groups.append({'type': gtype, 'desc': gdesc, 'count': gcount, 'extra': gextra, 'main': main, 'followers': followers})

# ---- 仅悬赏敌人按「击倒奖励资金」分组（0 资金 = 特训型，不给钱） ----
bounty_set = set(bounty)
rw_map = {}
for e in events:
    tags = [t for t in (e.get('tags') or []) if t in bounty_set]
    if not tags:
        continue
    mm = re.search(r'获得\s*(\d+)\s*资金', e['d'])
    if mm:
        rw = int(mm.group(1))
    elif '不获得资金' in e['d']:
        rw = 0
    else:
        continue
    for t in tags:
        rw_map.setdefault(rw, {}).setdefault(t, [])
        if e['n'] not in rw_map[rw][t]:
            rw_map[rw][t].append(e['n'])
bounty_groups = [{'reward': rw, 'items': [{'n': nm, 'src': srcs} for nm, srcs in rw_map[rw].items()]} for rw in sorted(rw_map)]
covered = set(nm for g in bounty_groups for nm in [it['n'] for it in g['items']])
codex['enemies'] = {'leaders': leaders, 'trained': trained, 'bounty': bounty, 'trainedGroups': trained_groups, 'bountyGroups': bounty_groups}

# ---------------- 自选干员 ----------------
root = parse('diy')
tables = root.findall('table')
diy, seen_d = [], {}
for ti, t in enumerate(tables):
    head = [c.text() for c in rows_of(t)[0]]
    if not head or head[0] != '干员':
        continue  # 槽位与养成状态
    for cells in rows_of(t)[1:]:
        txt = [c.text() for c in cells]
        if len(txt) < 7:
            continue
        raw = txt[0]
        cn = None
        for cand in OPNAMES_SORTED:
            if raw.startswith(cand):
                cn = cand; break
        if cn:
            en = raw[len(cn):].strip()
        else:
            m = re.match(r'^([^\x00-\x7f]+)(.*)$', raw)
            cn = m.group(1) if m else raw
            en = m.group(2).strip() if m else ''
        cov_list = [a.text() for a in cells[3].findall('a') if a.text()] or [txt[3]]
        if cn in seen_d:
            for c in cov_list:
                if c not in seen_d[cn]['covs']:
                    seen_d[cn]['covs'].append(c)
            continue
        item = {'n': cn, 'en': en, 'raw': raw, 'cls': txt[1], 'pos': txt[2], 'covs': cov_list, 'faction': txt[4], 'nick': txt[5], 'note': txt[6], 'group': ti}
        seen_d[cn] = item; diy.append(item)
codex['diy'] = diy

# ---------------- 版本变化 ----------------
root = parse('changes')
h1 = root.findall('h1')[0]
cont = h1
while cont is not None and not (cont.tag == 'div' and cont.findall('section')):
    cont = cont.parent
    if cont is None or cont.tag in ('body',):
        break
changes = []
if cont is not None:
    for sec in cont.findall('section'):
        h2 = sec.findall('h2')
        if not h2:
            continue
        sub = sec.findall('small')
        blocks = []
        def emit_blocks(node, out):
            for c in node.children:
                if not isinstance(c, Node):
                    continue
                cl = c.attrs.get('class') or ''
                if c.tag == 'h2' or 'sec-h' in cl:
                    continue
                if c.tag in ('p', 'li', 'summary'):
                    t = c.text(' ')
                    if t: out.append(t)
                elif c.tag == 'table':
                    for tr in c.findall('tr'):
                        cells = [x.text(' ') for x in kids(tr, ('td', 'th'))]
                        cells = [x for x in cells if x]
                        if cells: out.append(' ｜ '.join(cells))
                elif c.tag in ('ul', 'ol'):
                    emit_blocks(c, out)
                else:
                    has_block = any(isinstance(x, Node) and x.tag in ('div', 'p', 'ul', 'ol', 'table', 'section', 'details') for x in c.children)
                    if has_block:
                        emit_blocks(c, out)
                    else:
                        t = c.text(' ')
                        if t: out.append(t)
        emit_blocks(sec, blocks)
        # 清洗内部字段名（对玩家而言是乱码）：去掉原始 key：旧 → 新 行及其「数值变化（N 项）」标题
        cleaned = []
        for b in blocks:
            if re.match(r'^[A-Za-z0-9_\.\[\] ]+[：:]\s*.*→', b):
                continue
            if re.match(r'^数值变化（\d+\s*项）$', b):
                continue
            cleaned.append(b)
        changes.append({'h': h2[0].text(), 'sub': sub[0].text() if sub else '', 'blocks': cleaned})
codex['changes'] = changes

# ---------------- 干员索引（144 名叠层名单 + data.json 头像/技能） ----------------
ops_by_name = {o['n']: o for o in D['ops']}
codex['roster'] = [{'n': r['n'], 'g': r.get('g', ''), 'covs': r.get('covs0') or [], 'txt': r.get('txt', '')} for r in R]

out = os.path.join(HERE, 'codex.json')
json.dump(codex, io.open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('codex.json written: %.1f KB' % (os.path.getsize(out) / 1024))
for k in ('strategies', 'equips', 'modes', 'events', 'maps', 'diy', 'changes'):
    print('  %-11s %d' % (k, len(codex[k])))
print('  enemies leaders=%d trained=%d bounty=%d' % (len(leaders), len(trained), len(bounty)))
print('  levelTable rows', len(level_table))
print('  trainedGroups:', [(g['type'], len(g['main']), len(g['followers'])) for g in trained_groups])
print('  bountyGroups:', [(g['reward'], len(g['items'])) for g in bounty_groups], 'covered', len(covered), 'missing', sorted(bounty_set - covered))
print('  changes blocks:', [(c['h'], len(c['blocks'])) for c in changes])
