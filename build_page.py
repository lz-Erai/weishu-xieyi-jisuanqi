# -*- coding: utf-8 -*-
"""把 data / icons / brand / stack 注入模板，生成单文件「卫戍协议计算器.html」。"""
import io, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
NAME = '卫戍协议计算器.html'
tpl = io.open(os.path.join(HERE, 'page.template.html'), encoding='utf-8').read()

# Keep the generated page offline. Expand modules before their data slots.
parts = {
    '__THANKS_HTML__': 'src/thanks.html',
    '__THANKS_CSS__': 'src/thanks.css',
    **{'__'+name.upper()+'_JS__': 'src/'+name+'.js'
       for name in ('damage','stack','codex','aegir','forecast','profile')},
    '__DESKTOP_CSS__': 'src/desktop.css',
    '__ROUNDS_JSON__': 'src/rounds.json',
    '__DATA_JSON__': 'data.json',
    '__ICONS_JSON__': 'icons.json',
    '__BRAND_JSON__': 'brand.json',
    '__STACK_JSON__': 'stack.json',
    '__RULES_JSON__': 'stack_rules.json',
    '__ACT_JSON__': 'cov_act.json',
    '__COVEQ_JSON__': 'cov_eq.json',
    '__EQST_JSON__': 'eq_stack.json',
    '__EQLIST_JSON__': 'eq_list.json',
    '__CODEX_JSON__': 'codex.json',
    '__CODEX_ICONS_JSON__': 'codex_icons.json',
    '__LOBBY_ASSETS_JSON__': 'lobby_assets.json',
}

for ph, fn in parts.items():
    blob = io.open(os.path.join(HERE, fn), encoding='utf-8').read()
    if '</script' in blob.lower():
        sys.exit('数据里含有 </script：' + fn)
    tpl = tpl.replace(ph, blob)

path = os.path.join(HERE, NAME)
io.open(path, 'w', encoding='utf-8', newline='\n').write(tpl)
print('写出', path)
# GitHub Pages 根入口直接使用完整页面（SEO：根地址本身包含标题、正文与元数据）
index_path = os.path.join(HERE, 'index.html')
io.open(index_path, 'w', encoding='utf-8', newline='\n').write(tpl)
print('写出', index_path)
print('体积 %.1f KB' % (os.path.getsize(path) / 1024))
