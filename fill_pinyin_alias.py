# -*- coding: utf-8 -*-
"""给叠层规则与伤害数据补拼音（全拼 + 首字母），并补常见外号。可重复运行。"""
import io, json, os, sys, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
try:
    from pypinyin import lazy_pinyin
except ImportError:
    sys.exit("需要 pypinyin：请先执行 pip install pypinyin")

EXTRA_ALIAS = {
    '华法琳': ['ff0', '华法林', '吸血鬼'],
    'Mon3tr': ['m3', '萌三', 'm3tr'],
    '维什戴尔': ['ew', '异W', '维什'],
    '阿米娅': ['amiya', '兔兔', '阿米亚'],
}


def pybits(name):
    syl = lazy_pinyin(name)
    full = ''.join(syl).lower()
    full = ''.join(ch for ch in full if ch.isalnum())
    ini = ''.join(s[0] for s in syl).lower()
    ini = ''.join(ch for ch in ini if ch.isalnum())
    if ini == full:          # 纯字母名（Mon3tr）首字母就用全名
        ini = full
    return ini, full


# ---------- stack_rules.json ----------
sp = os.path.join(HERE, 'stack_rules.json')
rules = json.load(io.open(sp, encoding='utf-8'))
for r in rules:
    ini, full = pybits(r['n'])
    r['py'] = ini
    r['pyf'] = full
json.dump(rules, io.open(sp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

# ---------- data.json：从 .bak 原件重建，避免重复运行叠加脏数据 ----------
dp = os.path.join(HERE, 'data.json')
src = dp + '.bak' if os.path.exists(dp + '.bak') else dp
D = json.load(io.open(src, encoding='utf-8'))
al = D.setdefault('alias', {})
for k, vs in EXTRA_ALIAS.items():
    cur = al.get(k, [])
    for v in vs:
        if v not in cur:
            cur.append(v)
    al[k] = list(dict.fromkeys(cur))
for o in D.get('ops', []):
    ini, full = pybits(o['n'])
    olds = (o.get('py') or '').split()
    pool = []
    for tok in olds + [ini, full]:
        if tok and tok not in pool:
            pool.append(tok)
    o['py'] = ' '.join(pool)
json.dump(D, io.open(dp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

print('规则', len(rules), '干员拼音已补')
for r in rules:
    if r['n'] in ('华法琳', 'Mon3tr', '阿米娅'):
        print(' ', r['n'], '| initials:', r['py'], '| full:', r['pyf'])
for o in D['ops']:
    if o['n'] in ('维什戴尔', 'Mon3tr', '华法琳'):
        print('  data', o['n'], '->', o['py'])
