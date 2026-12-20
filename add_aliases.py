# -*- coding: utf-8 -*-
"""干员 / 装备 外号与拼音补充（2026-12-20）。

来源：B 站别称盘点（BV1Nc5VzcEMq / BV1wA8h6qEqQ）、biligame「你的名字」别称表、社区常用叫法。
生成 data.json 里的 alias（外号）、aliasPy（外号拼音）、eqAlias / eq[i].py（装备别名与拼音）。
可重复运行（幂等）。
"""
import io, json, os, sys, re

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, r'E:\DSH\_tmp\pylib')
try:
    from pypinyin import lazy_pinyin
except Exception:
    lazy_pinyin = None


def py_tokens(s):
    """返回某字符串的拼音 token：全拼 + 首字母（纯字母串原样小写）。"""
    if lazy_pinyin is None:
        return []
    syl = lazy_pinyin(s)
    full = ''.join(syl).lower()
    full = ''.join(ch for ch in full if ch.isalnum())
    ini = ''.join(x[0] for x in syl).lower()
    ini = ''.join(ch for ch in ini if ch.isalnum())
    out = []
    for t in (full, ini):
        if t and t not in out:
            out.append(t)
    return out


ALIAS_EXTRA = {
    '砾': ['石乐', '耗子', '老鼠'],
    '蛇屠箱': ['龟龟', '箱箱'],
    '承曦格雷伊': ['电狗', '小电狗', '异格雷伊', '雷电法王'],
    '“暴躁铁皮”': ['大丑', '铁皮', '暴躁铁皮', '大丑铁皮'],
    '维什戴尔': ['异W', 'EW', '益达', '维什'],
    '史尔特尔': ['42', '42姐', '42t2', '四二', '奶奶'],
    '棘刺': ['鸡翅', '海胆', '刺子哥'],
    '引星棘刺': ['星棘', '异棘'],
    '银灰': ['银老板', '前夫哥', '车灯'],
    '凛御银灰': ['银灰2', '凛银', '银2', '异银灰'],
    '玛恩纳': ['叔叔', '老玛'],
    '菲亚梅塔': ['肥鸭', '菲亚'],
    '提丰': ['799', '吹风机', '台风'],
    '莱伊': ['洗衣机'],
    '维娜·维多利亚': ['维娜', '异推'],
    '推进之王': ['推王', '王维娜', '维娜'],
    '伊内丝': ['伊神', '土豆'],
    '琴柳': ['76', '七六'],
    '伺夜': ['四爷', '四叶', '四页'],
    '嵯峨': ['小僧'],
    '赫拉格': ['老爷子', '将军'],
    '拉普兰德': ['拉狗', '拉普'],
    '荒芜拉普兰德': ['荒拉', '异拉', '荒芜拉'],
    '浊心斯卡蒂': ['红蒂', '浊蒂', '蒂蒂'],
    '归溟幽灵鲨': ['归鲨', '鲨鲨', '异鲨'],
    '幽灵鲨': ['鲨鲨'],
    '安洁莉娜': ['洁哥', '杰哥'],
    '予愿安洁莉娜': ['异洁', '泳洁'],
    '艾雅法拉': ['小羊'],
    '纯烬艾雅法拉': ['奶羊'],
    '伊芙利特': ['小火龙', '火龙'],
    '艾丽妮': ['小鸟'],
    '帕拉斯': ['牛牛'],
    '耀骑士临光': ['174', '耀光', '耀骑士'],
    '百炼嘉维尔': ['百嘉', '百家'],
    '圣约送葬人': ['圣葬', '腰子哥', '圣约'],
    '重岳': ['大哥'],
    '止颂': ['五爷', '大学生'],
    '赫德雷': ['好大雷', '大雷'],
    '乌尔比安': ['52', '五二', '三队', '三队长', '饼干', '乌耳'],
    '涤火杰西卡': ['DJ', '异杰', '火杰', '异杰西卡'],
    '假日威龙陈': ['水陈', '泳装陈', '批脸龙'],
    '赤刃明霄陈': ['火陈'],
    '陈': ['陈sir', '老陈', '陈晖洁'],
    '焰影苇草': ['焰苇', '苇草', '燕尾'],
    '闪灵': ['喜羊羊'],
    '司霆惊蛰': ['小姨', '惊蛰', '雷子'],
    '麦哲伦': ['小企鹅', '麦当劳', '企鹅'],
    '铃兰': ['光', '铃兰小姐'],
    '塑心': ['2226', '图图', '阿尔图罗', '22t6'],
    '澄闪': ['粉毛', '小闪', '闪光'],
    '异客': ['神', '考哥'],
    '卡涅利安': ['卡姐', '卡子姐'],
    '多萝西': ['DLC'],
    '逻各斯': ['logos', 'lgs', '李狗', '罗格斯'],
    '死芒': ['香蕉', '香蕉姐', '阿布拉纳'],
    '薇薇安娜': ['vvan'],
    '缪尔赛思': ['缪缪'],
    '刻俄柏': ['小刻', '氪二百', '傻狗', '很傻的狗'],
    '塞雷娅': ['塞妈', '塞爹'],
    '凯尔希': ['凯太后', '凯爹', '老凯'],
    '凯尔希·思衡托': ['天猫', '思衡托', '异凯'],
    '华法琳': ['ff0', '法法林', '华法林', '吸血鬼'],
    'Mon3tr': ['m3', 'm3tr', '萌三'],
    '阿米娅': ['兔兔', '阿米驴', '驴', '小兔子'],
    '弑君者': ['六爷'],
    '斩业星熊': ['熊二', '异熊'],
    '星熊': ['星熊', '熊'],
    '能天使': ['阿能', '苹果派'],
    '新约能天使': ['新能', '异能', '新能源'],
    'W': ['达不溜', '大W'],
    '玛露西尔': ['马鹿', '马路'],
    '霍尔海雅': ['羽蛇'],
    '煌': ['大猫猫', '猫猫', '煌大猫'],
    '灰烬': ['Ash', 'FBI'],
    '怒潮凛冬': ['草东', '异凛冬', '怒冬'],
    '麒麟R夜刀': ['异刀', '夜刀', '麒麟刀'],
    '艾拉': ['ela'],
    '丰川祥子': ['祥子'],
    '白铁': ['铁子', '铁哥'],
    '山': ['山哥'],
    '刻刀': ['小刀'],
    '阿': ['阿猫', '猫猫头'],
}

EQ_ALIAS = {
    '变形同构体': ['蛋', 'dan', 'd'],
}

dp = os.path.join(HERE, 'data.json')
D = json.load(io.open(dp, encoding='utf-8'))
al = D.setdefault('alias', {})
names = set(o['n'] for o in D['ops'])
missing = [k for k in ALIAS_EXTRA if k not in names]
for k, vs in ALIAS_EXTRA.items():
    if k not in names:
        continue
    cur = al.get(k, [])
    for v in vs:
        if v not in cur:
            cur.append(v)
    al[k] = list(dict.fromkeys(cur))

# 外号拼音（全拼 + 首字母），匹配时用
alias_py = {}
for name, vs in al.items():
    toks = []
    for v in vs:
        for t in py_tokens(v):
            if t not in toks:
                toks.append(t)
    if toks:
        alias_py[name] = toks
D['aliasPy'] = alias_py

# 装备：名称拼音 + 别名（含别名拼音）
eq_alias_py = {}
for nm, vs in EQ_ALIAS.items():
    toks = []
    for v in vs:
        for t in py_tokens(v):
            if t not in toks:
                toks.append(t)
    eq_alias_py[nm] = toks
D['eqAliasPy'] = eq_alias_py
for e in D.get('eq', []):
    toks = py_tokens(e['n'])
    e['py'] = toks
D['eqAlias'] = EQ_ALIAS

json.dump(D, io.open(dp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('ops alias keys:', len(al), '| aliasPy:', len(alias_py), '| missing extra keys:', missing)
for k in ('砾', '蛇屠箱', '承曦格雷伊', '“暴躁铁皮”', '维什戴尔', '逻各斯'):
    print(' ', k, '→', al.get(k), '| py:', alias_py.get(k))
print('eq 变形同构体 py:', [e.get('py') for e in D['eq'] if e['n'] == '变形同构体'])
