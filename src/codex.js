/* ===================== 图鉴（CODEX）v2：缩略卡片 + 独立详情页 + 图标 ===================== */
var CX = JSON.parse(document.getElementById('CODEX').textContent);
CX.changes.unshift({h:'12.23 · 模式平衡调整',sub:'游戏 1.0.2',blocks:[patchSummary,'领袖生命不变。视频说明领袖攻击随轮次加成提高 1%，不参与我方输出计算。']});
var CXI = JSON.parse(document.getElementById('CODEX_ICONS').textContent);
var cx = { cat:'overview', q:'', f1:'', f2:'', gType:'bond', gName:'', gTab:'all', gNode:'', gEdge:'', gSpot:'', detail:null };
var CXCATS = [
  { k:'overview', n:'总览', em:'📖' },
  { k:'cov', n:'盟约', em:'🛡️' },
  { k:'ops', n:'干员', em:'👥' },
  { k:'strat', n:'策略', em:'🎲' },
  { k:'equip', n:'装备', em:'⚙️' },
  { k:'diy', n:'自选干员', em:'⭐' },
  { k:'enemy', n:'敌人', em:'👹' },
  { k:'map', n:'地图', em:'🗺️' },
  { k:'event', n:'机变', em:'🌀' },
  { k:'mode', n:'模式', em:'🎮' },
  { k:'change', n:'版本变化', em:'📝' },
  { k:'graph', n:'关系图', em:'🕸️' }
];
var CX_GRADES = ['Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ','Ⅵ'];
var CX_STACKERS = {};
var CX_STRAT_COV = {};
CX.strategies.forEach(function(s){ (s.cov || []).forEach(function(c){ (CX_STRAT_COV[c] = CX_STRAT_COV[c] || []).push(s.n); }); });
CX.roster.forEach(function(r){
  if(!r.txt || r.txt.indexOf('叠加') < 0) return;
  var seen = {};
  (r.txt.match(/【[^】]+】/g) || []).forEach(function(x){
    var nm = x.slice(1, -1);
    if(covByName[nm] && !seen[nm]){ seen[nm] = 1; CX_STACKERS[nm] = (CX_STACKERS[nm] || 0) + 1; }
  });
});
function cxEsc(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function cxHl(s){
  return cxEsc(s)
    .replace(/&lt;([^&<>]{1,40}?)&gt;/g, '<span class="cxq">‹$1›</span>')
    .replace(/【([^】]{1,30})】/g, '<span class="cxh2">【$1】</span>');
}
function cxHas(text, q){ if(!q) return true; return String(text || '').toLowerCase().indexOf(String(q).toLowerCase()) >= 0; }
function cxHit(arr, q){ return cxHas((arr || []).join(' '), q); }
function cxIcon(type, name, size){
  var u = CXI[type + ':' + name];
  if(u) return '<img class="cxi cxi-' + type + '" src="' + u + '" width="' + size + '" height="' + size + '" alt="" loading="lazy">';
  var ch = type === 'bond' ? '盟' : type === 'strat' ? '策' : type === 'equip' ? '装' : type === 'enemy' ? '敌' : type === 'map' ? '图' : '·';
  return '<span class="cxino" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.max(10, Math.round(size * 0.44)) + 'px" aria-hidden="true">' + ch + '</span>';
}
function cxMapIcon(no){
  var u = CXI['map:' + no];
  if(u) return '<img class="cximg" src="' + u + '" alt="" loading="lazy">';
  return '<span class="cxino cximg" style="aspect-ratio:16/9;height:auto;width:100%">图</span>';
}
function cxEventIcon(e){
  var tags = e.tags || [];
  for(var i = 0; i < tags.length; i++){ if(CXI['enemy:' + tags[i]]) return cxIcon('enemy', tags[i], 30); }
  for(var j = 0; j < tags.length; j++){ if(CXI['bond:' + tags[j]]) return cxIcon('bond', tags[j], 30); }
  return '<span class="cxino" style="width:30px;height:30px;font-size:13px" aria-hidden="true">机</span>';
}
function cxPtag(text, cls){ return '<span class="cxtag ' + (cls || '') + '">' + cxEsc(text) + '</span>'; }
function cxTag(text, cat, q, cls){
  return '<button type="button" class="cxtag ' + (cls || '') + '" data-cx-jump="' + cat + '" data-cx-q="' + cxEsc(q || text) + '">' + cxEsc(text) + '</button>';
}
function cxOpenBtn(type, name, label, cls){
  return '<button type="button" class="cxtag ' + (cls || '') + '" data-cx-open="' + type + '" data-cx-name="' + cxEsc(name) + '">' + cxEsc(label || name) + '</button>';
}
function cxCovTag(n){ return covByName[n] ? cxTag(n, 'cov', n, 'acc') : cxPtag(n); }
function cxSel(id, opts, cur){
  return '<select id="' + id + '" aria-label="筛选"><option value="">' + cxEsc(opts[0][1]) + '</option>' +
    opts.slice(1).map(function(o){ return '<option value="' + cxEsc(o[0]) + '"' + (cur === o[0] ? ' selected' : '') + '>' + cxEsc(o[1]) + '</option>'; }).join('') + '</select>';
}
function cxInput(ph){
  return '<input type="search" id="cxQ" autocomplete="off" spellcheck="false" placeholder="' + cxEsc(ph) + '" value="' + cxEsc(cx.q || '') + '" aria-label="' + cxEsc(ph) + '">';
}
function cxSegBtns(attr, items, cur){
  return '<span class="cxseg">' + items.map(function(it){
    return '<button type="button" class="cxbtn' + (cur === it[0] ? ' on' : '') + '" ' + attr + '="' + cxEsc(it[0]) + '">' + cxEsc(it[1]) + '</button>';
  }).join('') + '</span>';
}
function cxGraphNames(type){
  if(type === 'bond') return D.cov.map(function(c){ return c.n; });
  if(type === 'op') return CX.roster.map(function(r){ return r.n; });
  if(type === 'strat') return CX.strategies.map(function(s){ return s.n; });
  if(type === 'equip') return CX.equips.map(function(e){ return e.n; });
  return [];
}

/* ---- 工具栏 ---- */
function renderCxTools(){
  var box = $('cxTools'), h = '';
  if(cx.cat === 'overview' || cx.cat === 'graph' || cx.detail){ box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  if(cx.cat === 'cov') h = cxInput('搜索盟约名 / 效果 / 成员…') + cxSegBtns('data-cx-covfilter', [['all','全部'],['核心','核心盟约'],['附加','附加盟约']], cx.f1 || 'all');
  else if(cx.cat === 'ops') h = cxInput('搜索干员：名称 / 外号 / 拼音 / 特质…') + cxSel('cxF1', [['','全部等阶']].concat(CX_GRADES.map(function(g){ return [g, g + ' 阶']; })), cx.f1) + cxSel('cxF2', [['','全部盟约']].concat(D.cov.map(function(c){ return [c.n, c.n]; })), cx.f2);
  else if(cx.cat === 'strat') h = cxInput('搜索策略 / 发起人 / 效果…') + cxSel('cxF1', [['','全部类型'],['通用分队','通用分队'],['盟约关联','盟约关联']], cx.f1) + cxSel('cxF2', [['','全部技能'],['被动','被动'],['主动','主动'],['无','无']], cx.f2);
  else if(cx.cat === 'equip'){
    var ranks = [], seenR = {}; CX.equips.forEach(function(e){ if(!seenR[e.rank]){ seenR[e.rank] = 1; ranks.push(e.rank); } });
    var covs = [], seenC = {}; CX.equips.forEach(function(e){ if(e.cov && e.cov !== '—' && !seenC[e.cov]){ seenC[e.cov] = 1; covs.push(e.cov); } });
    h = cxInput('搜索装备 / 效果 / 盟约…') + cxSel('cxF1', [['','全部等阶']].concat(ranks.map(function(r){ return [r, r + ' 阶']; })), cx.f1) + cxSel('cxF2', [['','全部盟约']].concat(covs.map(function(c){ return [c, c]; })), cx.f2);
  }
  else if(cx.cat === 'diy'){
    var clss = [], s1 = {}; CX.diy.forEach(function(d){ if(!s1[d.cls]){ s1[d.cls] = 1; clss.push(d.cls); } });
    h = cxInput('搜索自选干员 / 昵称…') + cxSel('cxF1', [['','全部盟约']].concat(D.cov.map(function(c){ return [c.n, c.n]; })), cx.f1) + cxSel('cxF2', [['','全部职业']].concat(clss.map(function(c){ return [c, c]; })), cx.f2);
  }
  else if(cx.cat === 'enemy') h = cxInput('搜索敌人 / 领袖…') + cxSegBtns('data-cx-enemytab', [['leaders','领袖 ' + CX.enemies.leaders.length],['trained','特训敌人 ' + CX.enemies.trained.length],['bounty','仅悬赏 ' + CX.enemies.bounty.length]], cx.f1 || 'leaders');
  else if(cx.cat === 'map') h = cxInput('搜索地图名 / 出现模式…');
  else if(cx.cat === 'event'){
    var gs = [], sg = {}; CX.events.forEach(function(e){ if(!sg[e.g]){ sg[e.g] = 1; gs.push(e.g); } });
    h = cxInput('搜索引擎 / 效果 / 关联敌人…') + cxSel('cxF1', [['','全部机变']].concat(gs.map(function(g){ return [g, g + '（' + CX.events.filter(function(e){ return e.g === g; }).length + '）']; })), cx.f1);
  }
  else if(cx.cat === 'mode') h = cxInput('搜索模式名 / 代码…');
  else if(cx.cat === 'change') h = cxInput('在版本变化里搜索…');
  else if(cx.cat === 'graph'){
    var names = cxGraphNames(cx.gType);
    if(!cx.gName || names.indexOf(cx.gName) < 0) cx.gName = names[0] || '';
    h = '<label class="cxlab">中心类型 <select id="cxF1" aria-label="中心类型">' +
      [['bond','盟约'],['op','干员'],['strat','策略'],['equip','装备']].map(function(o){ return '<option value="' + o[0] + '"' + (cx.gType === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="cxlab">中心节点 <select id="cxF2" aria-label="中心节点">' + names.map(function(n){ return '<option value="' + cxEsc(n) + '"' + (cx.gName === n ? ' selected' : '') + '>' + cxEsc(n) + '</option>'; }).join('') + '</select></label>';
  }
  h += '<span class="cxmeta" id="cxMeta"></span>';
  box.innerHTML = h;
  var q = $('cxQ');
  if(q) q.addEventListener('input', function(){ cx.q = this.value; renderCxList(); });
  var f1 = $('cxF1'), f2 = $('cxF2');
  if(f1) f1.addEventListener('change', function(){
    if(cx.cat === 'graph'){ cx.gType = this.value; cx.gName = ''; renderCxTools(); renderCxList(); return; }
    cx.f1 = this.value; renderCxList();
  });
  if(f2) f2.addEventListener('change', function(){
    if(cx.cat === 'graph'){ cx.gName = this.value; } else { cx.f2 = this.value; }
    renderCxList();
  });
}

/* ---- 列表（缩略卡片） ---- */
function renderCxList(){
  if(cx.detail){ $('cxTools').hidden = true; $('cxBody').innerHTML = cxDetailHtml(); return; }
  var body = $('cxBody'), html = '', q = (cx.q || '').trim();
  var meta = $('cxMeta'); function setMeta(t){ if(meta) meta.textContent = t; }
  if(cx.cat === 'overview'){ body.innerHTML = cxOverview(); return; }
  if(cx.cat === 'cov'){
    var tf = cx.f1 || 'all';
    var list = D.cov.filter(function(c){
      if(tf !== 'all' && c.type !== tf) return false;
      return cxHit([c.n, c.type, c.eff, (c.mem || []).join(' ')], q);
    });
    body.innerHTML = '<div class="cxgrid">' + list.map(function(c){
      var mem = c.mem || [];
      var names = mem.slice(0, 5).map(function(n){ return '<span class="cxtag">' + cxEsc(n) + '</span>'; }).join('') + (mem.length > 5 ? '<span class="cxdash">+' + (mem.length - 5) + '</span>' : '');
      return '<button type="button" class="cxclick" data-cx-open="cov" data-cx-name="' + cxEsc(c.n) + '"><div class="cxrow"><span class="cxin">' + cxIcon('bond', c.n, 42) + '</span><div class="cxmain">' +
        '<div class="cxhead"><b>' + cxEsc(c.n) + '</b>' + cxPtag(c.type + '盟约', c.type === '核心' ? 'acc' : 'gold') + '<span class="cxsp">' + c.act + ' 人激活 · 成员 ' + mem.length + '</span></div>' +
        '<div class="cxtags">' + names + '</div><div class="cxtxt cxsum">' + cxHl(c.eff) + '</div>' +
        '<div class="cxmore">叠层提名 ' + (CX_STACKERS[c.n] || 0) + ' 人 · 关联策略 ' + ((CX_STRAT_COV[c.n] || []).length) + ' 条 · 查看详情 →</div>' +
        '</div></div></button>';
    }).join('') + '</div>' || '<div class="cxempty">没有匹配的盟约</div>';
    setMeta('显示 ' + list.length + ' / ' + D.cov.length); return;
  }
  if(cx.cat === 'ops'){
    var order = {}; CX_GRADES.forEach(function(g, i){ order[g] = i; });
    var list = CX.roster.filter(function(r){
      if(cx.f1 && r.g !== cx.f1) return false;
      if(cx.f2 && (r.covs || []).indexOf(cx.f2) < 0) return false;
      if(!q) return true;
      var op = opByName[r.n];
      if(op && matchOp(op, q)) return true;
      return cxHit([r.n, r.txt, (r.covs || []).join(' ')], q);
    }).slice().sort(function(a, b){ return (order[a.g] - order[b.g]) || a.n.localeCompare(b.n, 'zh'); });
    body.innerHTML = '<div class="cxgrid">' + list.map(function(r){
      var op = opByName[r.n] || {}, aliases = (ALIAS[r.n] || []).slice(0, 3).join(' / ');
      return '<button type="button" class="cxclick" data-cx-open="ops" data-cx-name="' + cxEsc(r.n) + '"><div class="cxrow"><span class="cxin">' + iconHTML(r.n, 48) + '</span><div class="cxmain">' +
        '<div class="cxhead"><b>' + cxEsc(r.n) + '</b>' + cxPtag(r.g + ' 阶', 'gold') + '<span class="cxsp">' + cxEsc((op.cls || '') + (op.sub ? ' · ' + op.sub : '')) + '</span></div>' +
        '<div class="cxtags">' + (r.covs || []).map(function(n){ return cxPtag(n, covByName[n] ? 'acc' : ''); }).join('') + (aliases ? '<span class="cxalias">外号：' + cxEsc(aliases) + '</span>' : '') + '</div>' +
        '<div class="cxtxt cxsum l2">' + cxHl(r.txt) + '</div>' +
        '<div class="cxmore">点击查看完整特质与关联 →</div></div></div></button>';
    }).join('') + '</div>';
    if(!list.length) body.innerHTML = '<div class="cxempty">没有匹配的干员</div>';
    setMeta('显示 ' + list.length + ' / ' + CX.roster.length); return;
  }
  if(cx.cat === 'strat'){
    var list = CX.strategies.filter(function(s){
      if(cx.f1 && s.type !== cx.f1) return false;
      if(cx.f2 && s.skill !== cx.f2) return false;
      return cxHit([s.n, s.by, s.eff, s.type, s.skill, s.usage, s.cov.join(' ')], q);
    });
    body.innerHTML = '<div class="cxgrid">' + list.map(function(s){
      return '<button type="button" class="cxclick" data-cx-open="strat" data-cx-name="' + cxEsc(s.n) + '"><div class="cxrow"><span class="cxin">' + cxIcon('strat', s.n, 36) + '</span><div class="cxmain">' +
        '<div class="cxhead"><b>' + cxEsc(s.n) + '</b>' + cxPtag(s.type) + cxPtag(s.skill + (s.usage ? ' · ' + s.usage : ''), 'gold') + '<span class="cxsp">' + cxEsc(s.by) + '</span></div>' +
        '<div class="cxtxt cxsum l2">' + cxHl(s.eff) + '</div>' +
        '<div class="cxmore">生命 ' + cxEsc(s.hp) + ' · 消耗 ' + cxEsc(s.cost) + (s.cov.length ? ' · ' + cxEsc(s.cov.join(' / ')) : '') + ' · 查看详情 →</div></div></div></button>';
    }).join('') + '</div>';
    if(!list.length) body.innerHTML = '<div class="cxempty">没有匹配的策略</div>';
    setMeta('显示 ' + list.length + ' / ' + CX.strategies.length); return;
  }
  if(cx.cat === 'equip'){
    var list = CX.equips.filter(function(e){
      if(cx.f1 && e.rank !== cx.f1) return false;
      if(cx.f2 && e.cov !== cx.f2) return false;
      if(eqByName[e.n] && eqHit(eqByName[e.n], q)) return true;
      return cxHit([e.n, e.base, e.adv, e.cov, e.tags, e.cls || ''], q);
    });
    body.innerHTML = '<div class="cxgrid cxeqgrid">' + list.map(function(e){
      return '<button type="button" class="cxclick" data-cx-open="equip" data-cx-name="' + cxEsc(e.n) + '"><div class="cxrow"><span class="cxin">' + cxIcon('equip', e.n, 44) + '</span><div class="cxmain">' +
        '<div class="cxhead"><b>' + cxEsc(e.n) + '</b>' + cxPtag(e.rank + ' 阶', 'gold') + '<span class="cxsp">售价 ' + cxEsc(e.price) + '</span></div>' +
        '<div class="cxtxt cxsum l2"><span class="cxlab2">基础</span>' + cxHl(e.base || '—') + '<br><span class="cxlab2 adv">进阶</span>' + cxHl(e.adv || '—') + '</div>' +
        '<div class="cxtags">' + (e.cov && e.cov !== '—' ? cxPtag(e.cov, covByName[e.cov] ? 'acc' : '') : '') + (e.tags ? cxPtag(e.tags) : '') + '</div></div></div></button>';
    }).join('') + '</div>';
    if(!list.length) body.innerHTML = '<div class="cxempty">没有匹配的装备</div>';
    setMeta('显示 ' + list.length + ' / ' + CX.equips.length); return;
  }
  if(cx.cat === 'diy'){
    var list = CX.diy.filter(function(d){
      if(cx.f1 && d.covs.indexOf(cx.f1) < 0) return false;
      if(cx.f2 && d.cls !== cx.f2) return false;
      var dop = opByName[d.n];
      if(q && dop && matchOp(dop, q)) return true;
      return cxHit([d.n, d.en, d.nick, d.faction, d.note, d.cls, d.pos, d.covs.join(' ')], q);
    });
    body.innerHTML = '<div class="cxhint">自选六星候选：第Ⅴ、Ⅵ阶各有自选槽位，每局每阶最多带 2 名。名单为可能被自选的全部 6★（含系统特派干员），实际可选取决于持有情况。</div>' +
      '<div class="cxgrid">' + list.map(function(d){
      var op = opByName[d.n];
      return '<button type="button" class="cxclick" data-cx-open="diy" data-cx-name="' + cxEsc(d.n) + '"><div class="cxrow"><span class="cxin">' + (op ? iconHTML(d.n, 44) : '<i class="ico" style="width:44px;height:44px"></i>') + '</span><div class="cxmain">' +
        '<div class="cxhead"><b>' + cxEsc(d.n) + '</b>' + cxPtag(d.cls + ' · ' + d.pos) + '<span class="cxsp">' + cxEsc(d.en) + '</span></div>' +
        '<div class="cxtags">' + (d.covs || []).map(function(n){ return cxPtag(n, covByName[n] ? 'acc' : ''); }).join('') + (d.nick && d.nick !== '—' ? '<span class="cxalias">昵称：' + cxEsc(d.nick) + '</span>' : '') + '</div>' +
        '<div class="cxmore">' + cxEsc(d.faction) + ' · 查看详情 →</div></div></div></button>';
    }).join('') + '</div>';
    if(!list.length) body.innerHTML = '<div class="cxempty">没有匹配的自选干员</div>';
    setMeta('显示 ' + list.length + ' / ' + CX.diy.length); return;
  }
  if(cx.cat === 'enemy'){
    var tab = cx.f1 || 'leaders', E = CX.enemies, inner = '', count = 0, total = 0;
    if(tab === 'leaders'){
      var lds = E.leaders.filter(function(l){ return cxHit([l.n, l.hp, l.core], q); });
      total = E.leaders.length; count = lds.length;
      inner = '<div class="cxgrid">' + lds.map(function(l){
        return '<button type="button" class="cxclick" data-cx-open="enemy" data-cx-name="' + cxEsc(l.n) + '"><div class="cxrow"><span class="cxin">' + cxIcon('enemy', l.n, 52) + '</span><div class="cxmain">' +
          '<div class="cxhead"><b>' + cxEsc(l.n) + '</b>' + cxPtag('领袖', 'acc') + '<span class="cxsp">查看机制 →</span></div>' +
          '<div class="cxkv"><span>生命值 <b>' + cxEsc(l.hp) + '</b></span>' + (l.core && l.core !== '—' ? '<span>隐秘核心 <b>' + cxEsc(l.core) + '</b></span>' : '') + '</div>' +
          '<div class="cxmore">能力条目 ' + ((CX.enemyDetail[l.n] || {}).abil || []).length + ' 条 · 点击查看完整机制与属性</div></div></div></button>';
      }).join('') + '</div>';
      if(!lds.length) inner = '<div class="cxempty">没有匹配的领袖</div>';
    } else if(tab === 'trained'){
      /* 按游戏内「特训类型」分组：主敌人卡片 + 随行敌人小标签 */
      total = E.trained.length;
      var matched = {};
      inner = (E.trainedGroups || []).map(function(g){
        var mains = (g.main || []).filter(function(x){ return cxHit([x.n, x.sub, g.type, g.desc], q); });
        var folls = (g.followers || []).filter(function(n){ return !q || cxHas(n, q) || cxHas([g.type, g.desc, g.count, g.extra].join(' '), q) || cxHas(n + g.type, q); });
        if(!mains.length && !folls.length) return '';
        var cards = mains.map(function(x){
          matched[x.n] = 1;
          return '<button type="button" class="cxmcard" data-cx-open="enemy" data-cx-name="' + cxEsc(x.n) + '">' + cxIcon('enemy', x.n, 46) + '<span class="cxmcardtxt"><b>' + cxEsc(x.n) + '</b>' + (x.sub ? '<small>' + cxEsc(x.sub) + '</small>' : '') + '</span></button>';
        }).join('');
        var fchips = folls.map(function(n){
          matched[n] = 1;
          return '<button type="button" class="cxchip cxchipbtn cxfollow" data-cx-open="enemy" data-cx-name="' + cxEsc(n) + '">' + cxIcon('enemy', n, 24) + '<span class="cxchipn">' + cxEsc(n) + '</span></button>';
        }).join('');
        return '<section class="cxgroup"><div class="cxghead"><h3>' + cxEsc(g.type) + '</h3><span>' + cxEsc(g.desc || '') + '</span><small>' + cxEsc(g.count || '') + (g.extra ? ' · ' + cxEsc(g.extra) : '') + '</small></div>' +
          (cards ? '<div class="cxmgrid">' + cards + '</div>' : '') +
          (fchips ? '<div class="cxfollowrow"><span class="cxfollowlab">随行：</span><div class="cxchips">' + fchips + '</div></div>' : '') + '</section>';
      }).join('');
      count = Object.keys(matched).length;
      if(!inner) inner = '<div class="cxempty">没有匹配的敌人</div>';
    } else {
      /* 悬赏敌人：按击倒后获得的资金数量分组（0 资金 = 特训型不给钱） */
      total = E.bounty.length;
      var matchedB = {};
      inner = (E.bountyGroups || []).map(function(g){
        var label = g.reward === 0 ? '0 资金（特训型 · 不给资金）' : ('击倒奖励 ' + g.reward + ' 资金');
        var force = q && (cxHas(label, q) || cxHas(g.reward + '资金', q) || cxHas(g.reward + '块', q));
        var items = (g.items || []).filter(function(it){ return !q || force || cxHit([it.n, (it.src || []).join(' ')], q); });
        if(!items.length) return '';
        var chips = items.map(function(it){
          matchedB[it.n] = 1;
          return '<button type="button" class="cxchip cxchipbtn cxcoinchip" data-cx-open="enemy" data-cx-name="' + cxEsc(it.n) + '" title="' + cxEsc((it.src || []).join(' / ')) + '">' + cxIcon('enemy', it.n, 28) + '<span class="cxchipn">' + cxEsc(it.n) + '</span></button>';
        }).join('');
        return '<section class="cxgroup cxreward"><div class="cxghead"><h3 class="cxcoinh">' + cxEsc(label) + '</h3><small>' + items.length + ' 名敌人</small><span class="cxdim2">按打到后给到的资金数量分类</span></div><div class="cxchips">' + chips + '</div></section>';
      }).join('');
      count = Object.keys(matchedB).length;
      if(!inner) inner = '<div class="cxempty">没有匹配的悬赏敌人</div>';
    }
    body.innerHTML = inner; setMeta('显示 ' + count + ' / ' + total); return;
  }
  if(cx.cat === 'map'){
    var list = CX.maps.filter(function(m){ return cxHit([m.no, m.n, m.modes, m.info], q); });
    body.innerHTML = '<div class="cxgrid cxmapgrid">' + list.map(function(m){
      return '<button type="button" class="cxclick cxmapcard" data-cx-open="map" data-cx-name="' + cxEsc(m.no) + '">' + cxMapIcon(m.no) +
        '<div class="cxmapmeta"><div class="cxhead"><b>' + cxEsc(m.no) + (m.n ? ' · ' + cxEsc(m.n.split('·').join(' · ')) : '') + '</b></div>' +
        '<div class="cxtxt cxsum l2">' + cxHl(m.modes) + '</div><div class="cxmore">点击查看大图与详情 →</div></div></button>';
    }).join('') + '</div>';
    if(!list.length) body.innerHTML = '<div class="cxempty">没有匹配的地图</div>';
    setMeta('显示 ' + list.length + ' / ' + CX.maps.length); return;
  }
  if(cx.cat === 'event'){
    var picked = CX.events.map(function(e, idx){ return {e:e, idx:idx}; }).filter(function(x){
      var e = x.e;
      if(cx.f1 && e.g !== cx.f1) return false;
      return cxHit([e.n, e.d, e.g, (e.tags || []).join(' ')], q);
    });
    var withIcon = picked.filter(function(x){ return x.e.g.indexOf('敌人轮选') >= 0; });
    var plain = picked.filter(function(x){ return x.e.g.indexOf('敌人轮选') < 0; });
    var htm = '';
    if(withIcon.length){
      htm += '<div class="cxevsep"><b>敌人轮选</b><span>带敌人图标的条目 · ' + withIcon.length + ' 条</span></div><div class="cxgrid">' + withIcon.map(function(x){
        var e = x.e;
        return '<button type="button" class="cxclick" data-cx-open="event" data-cx-name="' + x.idx + '"><div class="cxrow"><span class="cxin">' + cxEventIcon(e) + '</span><div class="cxmain">' +
          '<div class="cxhead"><b>' + cxEsc(e.n) + '</b><span class="cxsp">' + cxEsc(e.g.replace('机变阶段·', '')) + '</span></div>' +
          '<div class="cxtxt cxsum l2">' + cxHl(e.d) + '</div><div class="cxmore">点击查看详情 →</div></div></div></button>';
      }).join('') + '</div>';
    }
    if(plain.length){
      htm += '<div class="cxevsep cxevsepplain"><b>联合增益 / 减益</b><span>无图标条目（盟誓、驰援、补给、整备等）· ' + plain.length + ' 条 · 单独成区，不配图标</span></div><div class="cxgrid cxplaingrid">' + plain.map(function(x){
        var e = x.e;
        return '<button type="button" class="cxclick cxplain" data-cx-open="event" data-cx-name="' + x.idx + '">' +
          '<div class="cxhead"><b>' + cxEsc(e.n) + '</b><span class="cxsp">' + cxEsc(e.g.replace('机变阶段·', '')) + '</span></div>' +
          '<div class="cxtxt cxsum l2">' + cxHl(e.d) + '</div><div class="cxmore">点击查看详情 →</div></button>';
      }).join('') + '</div>';
    }
    body.innerHTML = htm || '<div class="cxempty">没有匹配的机变</div>';
    setMeta('显示 ' + picked.length + ' / ' + CX.events.length); return;
  }
  if(cx.cat === 'mode'){
    var list = CX.modes.filter(function(m){ return cxHit([m.n, m.code, m.type, m.unlock, (m.disabled || []).join(' ')], q); });
    body.innerHTML = '<div class="cxhint">游戏里共 <b>' + CX.modeCount + '</b> 个模式（下表按 ' + CX.modes.length + ' 类/段列出）。「未启用的盟约」是与本赛季全部 26 个盟约比较得出。</div>' +
      '<div class="cxgrid">' + list.map(function(m){
      return '<button type="button" class="cxclick" data-cx-open="mode" data-cx-name="' + cxEsc(m.n) + '"><div class="cxhead"><b>' + cxEsc(m.n) + '</b>' + cxPtag(m.code, 'gold') + '<span class="cxsp">' + cxEsc(m.type) + '</span></div>' +
        '<div class="cxkv"><span>启用盟约 <b>' + cxEsc(m.enabled) + ' / 26</b></span>' + (m.span > 1 ? '<span>覆盖 <b>' + m.span + '</b> 个等级</span>' : '') + '</div>' +
        '<div class="cxtxt cxsum l2">解锁：' + cxEsc(m.unlock) + (m.disabled && m.disabled.length ? '　未启用：' + cxEsc(m.disabled.join('、')) : '') + '</div>' +
        '<div class="cxmore">查看详情 →</div></button>';
    }).join('') + '</div>';
    if(!list.length) body.innerHTML = '<div class="cxempty">没有匹配的模式</div>';
    if(!q) body.innerHTML += cxModesExtra();
    setMeta('显示 ' + list.length + ' / ' + CX.modes.length + ' 行 · 共 ' + CX.modeCount + ' 个模式'); return;
  }
  if(cx.cat === 'change'){
    var list = CX.changes.filter(function(c){ return cxHit([c.h, c.sub].concat(c.blocks || []), q); });
    body.innerHTML = '<div class="cxhint">12.23 模式调整 · 详细倍率见伤害计算的回合推演。下方保留 12.02 记录。</div>' +
      list.map(function(c){
        var txt = (c.blocks || []).filter(function(b){ return !q || cxHas(b, q); }).join('\n');
        return '<details class="cxcard cxchange"><summary><b>' + cxEsc(c.h) + '</b>' + (c.sub ? '<span>' + cxEsc(c.sub) + '</span>' : '') + '</summary>' +
          '<div class="cxtxt">' + cxHl(txt) + '</div></details>';
      }).join('');
    if(!list.length) body.innerHTML = '<div class="cxempty">没有匹配的版本变化</div>';
    setMeta('显示 ' + list.length + ' / ' + CX.changes.length + ' 个板块'); return;
  }
  if(cx.cat === 'graph'){ body.innerHTML = cxGraphHtml(); return; }
}

/* ---- 总览 ---- */
function cxOverview(){
  var counts = {
    cov: D.cov.length + ' 项 · 核心 10 / 附加 16',
    ops: CX.roster.length + ' 名 · Ⅰ–Ⅵ 阶',
    strat: CX.strategies.length + ' 条 · 通用分队 / 盟约关联',
    equip: CX.equips.length + ' 件 · 基础 / 进阶',
    diy: CX.diy.length + ' 名 6★ 候选',
    enemy: '领袖 ' + CX.enemies.leaders.length + ' · 特训 ' + CX.enemies.trained.length + ' · 仅悬赏 ' + CX.enemies.bounty.length,
    map: CX.maps.length + ' 张战场 · 每张含 3 个场地',
    event: CX.events.length + ' 条 · 敌人轮选 / 联合增益减益',
    mode: CX.modeCount + ' 个模式 · 按 8 类列出',
    change: '12.23 调整 · ' + CX.changes.length + ' 个板块',
    graph: '点选节点，查看与谁有关'
  };
  var cards = CXCATS.filter(function(c){ return c.k !== 'overview'; }).map(function(c){
    return '<button type="button" class="cxovcard" data-cxcat="' + c.k + '"><span class="em">' + c.em + '</span><b>' + c.n + '</b><span>' + counts[c.k] + '</span></button>';
  }).join('');
  return '<div class="cxovgrid">' + cards + '</div>' +
    '<div class="cxhint">共收录：盟约 ' + D.cov.length + ' · 干员 ' + CX.roster.length + ' · 策略 ' + CX.strategies.length + ' · 装备 ' + CX.equips.length + ' · 自选 ' + CX.diy.length + ' · 领袖 ' + CX.enemies.leaders.length + '（均有独立机制页）· 特训 ' + CX.enemies.trained.length + ' · 仅悬赏 ' + CX.enemies.bounty.length + ' · 地图 ' + CX.maps.length + ' · 机变 ' + CX.events.length + ' · 模式 ' + CX.modeCount + ' 个。点任意卡片进入独立详情页。</div>';
}

/* ---- 关系图：全部盟约全景页（固定不动）+ 单个盟约独立详情页 + 干员图鉴浮窗 ---- */
function cxGraphData(){
  var nodes = D.cov.map(function(c){ return c.n; });
  var order = {}; nodes.forEach(function(n, i){ order[n] = i; });
  var byName = {}; D.cov.forEach(function(c){ byName[c.n] = c; });
  var emap = {};
  CX.roster.forEach(function(r){
    var vs = []; (r.covs || []).forEach(function(v){ if(byName[v] && vs.indexOf(v) < 0) vs.push(v); });
    for(var i=0;i<vs.length;i++) for(var j=i+1;j<vs.length;j++){
      var a = order[vs[i]] < order[vs[j]] ? vs[i] : vs[j], b = order[vs[i]] < order[vs[j]] ? vs[j] : vs[i];
      var key = a + '|' + b;
      if(!emap[key]) emap[key] = { key:key, a:a, b:b, ops:[], hasCore:(byName[a].type === '核心' || byName[b].type === '核心') };
      emap[key].ops.push({ n:r.n, g:r.g, txt:r.txt || '' });
    }
  });
  var edges = Object.keys(emap).map(function(k){ return emap[k]; });
  edges.sort(function(x, y){ return (y.ops.length - x.ops.length) || (order[x.a] - order[y.a]) || (order[x.b] - order[y.b]); });
  return { nodes:nodes, byName:byName, edges:edges, order:order };
}
function cgEffectHtml(txt){
  var raw = String(txt || '').replace(/\s+/g, ' ').trim();
  var lines = raw.split(/(?=<[^>]+>)/).map(function(x){ return x.trim(); }).filter(Boolean);
  if(!lines.length) lines = [raw];
  return lines.map(function(line){ return '<div class="cg-eff-line">' + cxEsc(line).replace(/【([^】]+)】/g, '<span class="cg-bond">【$1】</span>') + '</div>'; }).join('');
}
function cgCardHtml(e, op){
  return '<button type="button" class="cg-card" data-cg-op="' + cxEsc(op.n) + '" title="打开' + cxEsc(op.n) + '的干员图鉴浮窗"><div class="cg-card-pair">' + cxEsc(e.a) + ' <span class="cg-arrow">↔</span> ' + cxEsc(e.b) + '</div><div class="cg-card-op"><span class="cg-op-name">' + cxEsc(op.n) + '</span><span class="cg-op-grade">· ' + cxEsc(op.g) + ' 阶</span></div><div class="cg-card-eff">' + cgEffectHtml(op.txt) + '</div><div class="cg-card-go">打开干员图鉴 <span>→</span></div></button>';
}
function cgRows(edges){ var rows=[]; edges.forEach(function(e){ e.ops.forEach(function(op){ rows.push({ e:e, op:op }); }); }); return rows; }
function cgGroupHtml(title, edges){
  var rows = cgRows(edges), cards = rows.map(function(r){ return cgCardHtml(r.e, r.op); }).join('');
  return '<div class="cg-group"><div class="cg-group-title">' + title + ' <small>' + rows.length + ' 位干员</small></div>' + (cards || '<div class="cg-empty">暂无</div>') + '</div>';
}
function cgAllDetailHtml(G){
  var rows = cgRows(G.edges), cards = rows.map(function(r){ return cgCardHtml(r.e, r.op); }).join('');
  return '<div class="cgraph-dhead">明细（初始）<small>' + rows.length + ' 条</small></div><div class="cgraph-list">' + (cards || '<div class="cg-empty">暂无联系</div>') + '</div>';
}
function cgSpotDetailHtml(G, name){
  var direct = G.edges.filter(function(e){ return e.a === name || e.b === name; });
  var rows = cgRows(direct), cards = rows.map(function(r){ return cgCardHtml(r.e, r.op); }).join('');
  return '<div class="cgraph-dhead">明细（' + cxEsc(name) + '）<small>' + rows.length + ' 条</small></div><div class="cgraph-list">' + (cards || '<div class="cg-empty">该盟约没有由干员原生标签直接连接的盟约。</div>') + '</div>';
}
function cgBondDetailHtml(G, name, inducedEdges){
  var direct = inducedEdges.filter(function(e){ return e.a === name || e.b === name; });
  var secondary = inducedEdges.filter(function(e){ return e.a !== name && e.b !== name; });
  var total = cgRows(direct).length + cgRows(secondary).length;
  var html = '<div class="cgraph-dhead">' + cxEsc(name) + ' · 关联明细<small>' + total + ' 条</small></div><div class="cgraph-list">';
  html += cgGroupHtml('与「' + cxEsc(name) + '」直接相关', direct);
  if(secondary.length) html += cgGroupHtml('关联节点之间', secondary);
  html += '</div>';
  return html;
}
function cgPairDetailHtml(G, key){
  var e = G.edges.filter(function(x){ return x.key === key; })[0]; if(!e) return '<div class="cgraph-dhead">明细<small>0 条</small></div><div class="cgraph-list"><div class="cg-empty">暂无联系</div></div>';
  var rows = cgRows([e]), cards = rows.map(function(r){ return cgCardHtml(r.e, r.op); }).join('');
  return '<div class="cgraph-dhead">联系明细（' + cxEsc(e.a + ' ↔ ' + e.b) + '）<small>' + rows.length + ' 条</small></div><div class="cgraph-list">' + cards + '</div>';
}
/* 干员图鉴浮窗：复用夯拉榜的 tierModal，可点 × / 遮罩 / Esc 关闭；“在图鉴中打开”仍可直达详情页 */
function cxOpModalOpen(name){
  var old = cx.detail; cx.detail = { t:'ops', n:name }; var html = '';
  try{ html = cxDetailHtml(); }catch(e){ html = '<div class="cxempty">图鉴详情读取失败</div>'; }
  cx.detail = old;
  $('tierModalBody').innerHTML = html;
  $('tierOpenCodex').setAttribute('data-open-type', 'ops'); $('tierOpenCodex').setAttribute('data-open-name', name);
  $('tierMask').hidden = false; $('tierModal').hidden = false;
  $('tierModalBody').scrollTop = 0;
}
function cxGraphHtml(){
  var G = cxGraphData(), bondName = (cx.gNode && G.byName[cx.gNode]) ? cx.gNode : '', W = 840, H = 660;
  var selEdge = (cx.gEdge && G.edges.some(function(e){ return e.key === cx.gEdge; })) ? cx.gEdge : '';
  var spot = (!bondName && cx.gSpot && G.byName[cx.gSpot]) ? cx.gSpot : '';
  var spotEdges = {}, spotNear = {};
  if(spot){ G.edges.forEach(function(e){ if(e.a === spot || e.b === spot){ spotEdges[e.key] = true; spotNear[e.a] = true; spotNear[e.b] = true; } }); spotNear[spot] = true; }
  var activeName = bondName || spot;
  var chips = '<button type="button" class="cg-chip' + (!activeName ? ' on' : '') + '" data-cg-chip="all">全部盟约</button>' + G.nodes.map(function(name){ return '<button type="button" class="cg-chip' + (activeName === name ? ' on' : '') + '" data-cg-chip="' + cxEsc(name) + '">' + cxEsc(name) + '</button>'; }).join('');
  var cxm = 420, cym = 330, pos = {}, visibleNodes = [], visibleEdges = [], titleHtml = '<div class="cgraph-title"><span class="cg-title-ic">⌘</span>盟约 · 干员联系图谱</div>';
  var hint = selEdge ? ('当前筛选连线「' + cxEsc(selEdge.replace('|', ' ↔ ')) + '」：右侧只显示这对盟约对应的干员。点其他连线切换，点空白清除筛选。') : spot ? ('当前聚焦「' + cxEsc(spot) + '」：直接相关的连线和节点已亮起，其余淡出。再点它或点空白清除聚焦；点上方盟约标签进入独立详情页。') : '仅按干员原生标签连线，装备授予不计入。点节点原地聚焦，点上方盟约标签进入独立详情页；点连线筛选该对明细；右侧干员卡片打开图鉴浮窗。';
  if(!bondName){
    var n = G.nodes.length, rx = 350, ry = 272;
    visibleNodes = G.nodes; visibleEdges = G.edges;
    visibleNodes.forEach(function(name, i){ var ang = -Math.PI/2 + i * Math.PI * 2 / n; pos[name] = { x: cxm + rx * Math.cos(ang), y: cym + ry * Math.sin(ang) }; });
  } else {
    var neigh = []; G.edges.forEach(function(e){ if(e.a === bondName || e.b === bondName){ var o = e.a === bondName ? e.b : e.a; if(neigh.indexOf(o) < 0) neigh.push(o); } });
    neigh.sort(function(x, y){ return G.order[x] - G.order[y]; });
    visibleNodes = [bondName].concat(neigh);
    var keep = {}; visibleNodes.forEach(function(nm){ keep[nm] = 1; });
    visibleEdges = G.edges.filter(function(e){ return keep[e.a] && keep[e.b]; });
    pos[bondName] = { x: cxm, y: cym };
    var m = neigh.length, rxx = Math.min(300, Math.max(180, 135 + m * 18)), ryy = Math.min(238, Math.max(155, 105 + m * 13));
    neigh.forEach(function(nm, i){ var ang = -Math.PI/2 + i * Math.PI * 2 / Math.max(1, m); pos[nm] = { x: cxm + rxx * Math.cos(ang), y: cym + ryy * Math.sin(ang) }; });
    titleHtml = '<div class="cgraph-title"><button type="button" class="cgraph-back" data-cg-back="1">← 全部盟约</button><span class="cg-title-ic">⌘</span>' + cxEsc(bondName) + ' · 盟约联系</div>';
    hint = selEdge ? ('当前筛选连线「' + cxEsc(selEdge.replace('|', ' ↔ ')) + '」：右侧只显示这对盟约对应的干员。点其他连线切换，点空白清除连线筛选。') : ('这里是「' + cxEsc(bondName) + '」的独立关系详情页。点连线筛选该对明细，点其他节点切换盟约；点「全部盟约」或左上角返回全景。');
  }
  var edgeSvg = '';
  visibleEdges.forEach(function(e){
    var p1 = pos[e.a], p2 = pos[e.b], isDirect = !!bondName && (e.a === bondName || e.b === bondName);
    var isOn = selEdge ? (e.key === selEdge) : (isDirect || (!!spot && !!spotEdges[e.key]));
    var cls = (e.hasCore ? '' : ' aff') + (isOn ? ' on' : '');
    var lineCoords = 'x1="' + p1.x.toFixed(1) + '" y1="' + p1.y.toFixed(1) + '" x2="' + p2.x.toFixed(1) + '" y2="' + p2.y.toFixed(1) + '"';
    edgeSvg += '<line class="cg-edge-hit" ' + lineCoords + ' data-cg-edge="' + cxEsc(e.key) + '"><title>' + cxEsc(e.a + ' ↔ ' + e.b + ' · 点击筛选这对联系') + '</title></line><line class="cg-edge' + cls + '" data-cg-key="' + cxEsc(e.key) + '" ' + lineCoords + '/>';
  });
  var nodeSvg = '';
  visibleNodes.forEach(function(name){
    var p = pos[name], c = G.byName[name], isCore = c.type === '核心', isCenter = name === bondName, isEnd = !!selEdge && (name === selEdge.split('|')[0] || name === selEdge.split('|')[1]);
    var rr = isCenter ? 33 : 25;
    var ncls = (isCore ? 'core' : 'aff') + (isCenter ? ' center' : '') + (selEdge ? (isEnd ? (isCenter ? ' on' : ' near') : '') : (isCenter ? ' on' : (!bondName && spot ? (name === spot ? ' on' : (spotNear[name] ? ' near' : '')) : '')));
    nodeSvg += '<g class="cg-node ' + ncls + '" data-cg-node="' + cxEsc(name) + '" tabindex="0" role="button" aria-label="' + (bondName ? '打开' + cxEsc(name) + '的盟约联系' : '进入' + cxEsc(name) + '的盟约联系详情') + '"><title>' + cxEsc(name + ' · ' + c.type + '盟约 · ' + (c.act || '') + ' 人激活') + '</title><circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + rr + '"/><text x="' + p.x.toFixed(1) + '" y="' + p.y.toFixed(1) + '" dy=".35em" style="font-size:' + (isCenter ? '13px' : '11.5px') + '">' + cxEsc(name) + '</text></g>';
  });
  var detailHtml = selEdge ? cgPairDetailHtml(G, selEdge) : (bondName ? cgBondDetailHtml(G, bondName, visibleEdges) : (spot ? cgSpotDetailHtml(G, spot) : cgAllDetailHtml(G)));
  var shellCls = bondName ? 'cgraph-shell cgraph-detail-page' : 'cgraph-shell cgraph-overview-page';
  return '<div class="' + shellCls + '">' +
    '<div class="cgraph-top"><div class="cgraph-chips">' + chips + '</div></div>' +
    '<div class="cgraph-layout"><div class="cgraph-left">' +
      '<div class="cgraph-titlebar">' + titleHtml + '<div class="cgraph-stat">' + visibleNodes.length + ' 个节点 · ' + visibleEdges.length + ' 组联系</div></div>' +
      '<div class="cgraph-legend"><span class="cg-legend-item"><i class="cg-legend-line"></i>包含核心盟约</span><span class="cg-legend-item"><i class="cg-legend-line aff"></i>附加盟约之间</span></div>' +
      '<div class="cgraph-hint" id="cgHint">' + hint + '</div>' +
      '<div class="cgraph-canvas' + (bondName ? ' is-bond' : ' is-overview') + ((selEdge || spot) ? ' has-sel' : '') + (selEdge ? ' edge-sel' : '') + (spot ? ' spot-sel' : '') + '"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (bondName ? cxEsc(bondName) + ' · 盟约联系' : '全部盟约 · 干员联系图谱') + '"><rect class="cg-bg" data-cg-back="1" x="0" y="0" width="' + W + '" height="' + H + '" fill="transparent"/>' + edgeSvg + nodeSvg + '</svg></div>' +
    '</div><aside class="cgraph-detail">' + detailHtml + '</aside></div>' +
  '</div>';
}
/* 连线筛选：只原地更新高亮与右侧明细，不重排、不跳页、不重建图谱 */
function cxGraphRefreshAll(){
  if(cx.cat !== 'graph' || cx.detail) return;
  var G = cxGraphData(), key = cx.gEdge || '', bondName = (cx.gNode && G.byName[cx.gNode]) ? cx.gNode : '';
  var selEdge = G.edges.filter(function(e){ return e.key === key; })[0] || null; if(!selEdge) key = '';
  var spot = (!bondName && cx.gSpot && G.byName[cx.gSpot]) ? cx.gSpot : '';
  var spotEdges = {}, spotNear = {};
  if(spot){ G.edges.forEach(function(e){ if(e.a === spot || e.b === spot){ spotEdges[e.key] = true; spotNear[e.a] = true; spotNear[e.b] = true; } }); spotNear[spot] = true; }
  var canvas = document.querySelector('.cgraph-canvas'); if(!canvas) return;
  canvas.classList.toggle('has-sel', !!key || !!spot || !!bondName && false);
  canvas.classList.toggle('edge-sel', !!key); canvas.classList.toggle('spot-sel', !!spot);
  var endA = selEdge ? selEdge.a : '', endB = selEdge ? selEdge.b : '';
  var nodes = canvas.querySelectorAll('.cg-node');
  for(var i=0;i<nodes.length;i++){
    var nm = nodes[i].getAttribute('data-cg-node'), isCenter = nm === bondName, isEnd = !!selEdge && (nm === endA || nm === endB);
    var on = false, near = false;
    if(key){ on = isCenter && isEnd; near = isEnd && !isCenter; }
    else if(bondName){ on = isCenter; }
    else if(spot){ on = nm === spot; near = nm !== spot && !!spotNear[nm]; }
    nodes[i].classList.toggle('on', !!on); nodes[i].classList.toggle('near', !!near);
  }
  var edges = canvas.querySelectorAll('.cg-edge');
  for(var j=0;j<edges.length;j++){
    var ek = edges[j].getAttribute('data-cg-key'), on = false;
    if(key) on = ek === key;
    else if(bondName){ var ge = G.edges.filter(function(e){ return e.key === ek; })[0]; on = !!(ge && (ge.a === bondName || ge.b === bondName)); }
    else if(spot) on = !!spotEdges[ek];
    edges[j].classList.toggle('on', !!on);
  }
  var aside = document.querySelector('.cgraph-detail');
  if(aside){
    if(key) aside.innerHTML = cgPairDetailHtml(G, key);
    else if(bondName){
      var keep = {}; var involved = [bondName]; G.edges.forEach(function(e){ if(e.a === bondName || e.b === bondName){ var o = e.a === bondName ? e.b : e.a; if(involved.indexOf(o) < 0) involved.push(o); } }); involved.forEach(function(nm){ keep[nm] = 1; });
      aside.innerHTML = cgBondDetailHtml(G, bondName, G.edges.filter(function(e){ return keep[e.a] && keep[e.b]; }));
    } else if(spot) aside.innerHTML = cgSpotDetailHtml(G, spot);
    else aside.innerHTML = cgAllDetailHtml(G);
    var list = aside.querySelector('.cgraph-list'); if(list) list.scrollTop = 0;
  }
  // chips active sync
  var activeName = bondName || spot, chips = document.querySelectorAll('.cg-chip');
  for(var q=0;q<chips.length;q++){ var ck = chips[q].getAttribute('data-cg-chip'); var active = ck === 'all' ? !activeName : (activeName === ck); chips[q].classList.toggle('on', active); chips[q].setAttribute('aria-pressed', active ? 'true' : 'false'); }
  var hint = $('cgHint');
  if(hint){
    if(key) hint.innerHTML = '当前筛选连线「' + cxEsc(key.replace('|', ' ↔ ')) + '」：右侧只显示这对盟约对应的干员。点其他连线切换，点空白清除筛选。';
    else if(bondName) hint.innerHTML = '这里是「' + cxEsc(bondName) + '」的独立关系详情页。点连线筛选该对明细，点其他节点切换盟约；点「全部盟约」或左上角返回全景。';
    else if(spot) hint.innerHTML = '当前聚焦「' + cxEsc(spot) + '」：直接相关的连线和节点已亮起，其余淡出。再点它或点空白清除聚焦；点上方盟约标签进入独立详情页。';
    else hint.innerHTML = '仅按干员原生标签连线，装备授予不计入。点节点原地聚焦，点上方盟约标签进入独立详情页；点连线筛选该对明细；右侧干员卡片打开图鉴浮窗。';
  }
}
function cxGraphEdgeRefresh(){ cxGraphRefreshAll(); }
function cxGraphSpotRefresh(){ cxGraphRefreshAll(); }
/* 关系图交互：全景页点节点/盟约标签 → 独立详情页；详情页点其他节点 → 切换详情页；全部盟约/返回 → 全景页；干员卡片 → 浮窗 */
document.addEventListener('click', function(ev){
  if(cx.cat !== 'graph' || cx.detail || !ev.target.closest) return;
  var op = ev.target.closest('[data-cg-op]');
  if(op){ cxOpModalOpen(op.getAttribute('data-cg-op')); return; }
  var chip = ev.target.closest('[data-cg-chip]');
  if(chip){ var k = chip.getAttribute('data-cg-chip'); cx.gEdge = ''; cx.gSpot = ''; cx.gNode = k === 'all' ? '' : k; cx.gTab = k === 'all' ? 'all' : k; renderCxList(); return; }
  var edge = ev.target.closest('[data-cg-edge]');
  if(edge){ var key = edge.getAttribute('data-cg-edge'); cx.gEdge = (cx.gEdge === key) ? '' : key; cxGraphEdgeRefresh(); return; }
  var back = ev.target.closest('[data-cg-back]');
  if(back){ if(cx.gEdge){ cx.gEdge = ''; cxGraphEdgeRefresh(); return; } if(cx.gNode){ cx.gNode = ''; cx.gSpot = ''; cx.gTab = 'all'; renderCxList(); return; } if(cx.gSpot){ cx.gSpot = ''; cxGraphSpotRefresh(); return; } return; }
  var node = ev.target.closest('[data-cg-node]');
  if(node){
    var n = node.getAttribute('data-cg-node'); cx.gEdge = '';
    if(cx.gNode){ cx.gNode = n; cx.gTab = n; cx.gSpot = ''; renderCxList(); return; }
    cx.gSpot = (cx.gSpot === n) ? '' : n; cx.gTab = cx.gSpot || 'all'; cxGraphSpotRefresh(); return;
  }
});
document.addEventListener('keydown', function(ev){
  if(cx.cat !== 'graph' || cx.detail || (ev.key !== 'Enter' && ev.key !== ' ')) return;
  var node = ev.target.closest && ev.target.closest('[data-cg-node]'); if(!node) return;
  ev.preventDefault(); node.dispatchEvent(new MouseEvent('click', { bubbles:true }));
});

/* ---- 独立详情页 ---- */
function cxOpenDetail(type, name){ cx.detail = { t:type, n:name }; renderCodex(); }
function cxBackBtn(label){ return '<div class="cxdetailbar"><button type="button" class="cxback" data-cx-back="1">← 返回' + (label || '列表') + '</button><span class="cxdim2">图鉴 / 独立详情页</span></div>'; }
function cxDetailHtml(){
  var d = cx.detail, t = d.t, n = d.n, inner = '';
  if(t === 'cov') inner = cxDetailCov(n);
  else if(t === 'ops') inner = cxDetailOps(n);
  else if(t === 'diy') inner = cxDetailDiy(n);
  else if(t === 'strat') inner = cxDetailStrat(n);
  else if(t === 'equip') inner = cxDetailEquip(n);
  else if(t === 'enemy') inner = cxDetailEnemy(n);
  else if(t === 'map') inner = cxDetailMap(n);
  else if(t === 'event') inner = cxDetailEvent(parseInt(n, 10));
  else if(t === 'mode') inner = cxDetailMode(n);
  if(!inner) inner = '<div class="cxempty">找不到这个条目</div>';
  return '<div class="cxdetail">' + inner + '</div>';
}
function cxDetailHead(iconHtml, name, tagsHtml, sub){
  return '<div class="cxdhead">' + iconHtml + '<div><h3>' + cxEsc(name) + '</h3><div class="cxtags">' + (tagsHtml || '') + '</div>' + (sub ? '<div class="cxfoot">' + sub + '</div>' : '') + '</div></div>';
}
function cxDetailCov(name){
  var c = covByName[name]; if(!c) return '';
  var mem = c.mem || [], rows = mem.map(function(nm){
    var r = CX.roster.filter(function(x){ return x.n === nm; })[0], op = opByName[nm] || {};
    var covs = r ? r.covs : (op.cov || []);
    return '<button type="button" class="cxmrow" data-cx-open="ops" data-cx-name="' + cxEsc(nm) + '">' + iconHTML(nm, 32) + '<b>' + cxEsc(nm) + '</b>' + (r ? cxPtag(r.g + ' 阶', 'gold') : '') + '<span class="cxdim2">' + cxEsc((op.cls || '') + (op.sub ? ' · ' + op.sub : '')) + '</span><span class="cxmrcovs">' + covs.map(function(x){ return cxPtag(x, x === name ? 'acc' : ''); }).join('') + '</span></button>';
  }).join('');
  var strats = (CX_STRAT_COV[name] || []).map(function(sn){ var s = CX.strategies.filter(function(x){ return x.n === sn; })[0]; return s ? '<button type="button" class="cxlinkrow" data-cx-open="strat" data-cx-name="' + cxEsc(s.n) + '">' + cxIcon('strat', s.n, 28) + '<b>' + cxEsc(s.n) + '</b><span class="cxdash">' + cxEsc(s.type + ' · ' + s.by) + '</span></button>' : ''; }).join('');
  var eqs = CX.equips.filter(function(e){ return e.cov === name; }).map(function(e){ return '<button type="button" class="cxlinkrow" data-cx-open="equip" data-cx-name="' + cxEsc(e.n) + '">' + cxIcon('equip', e.n, 28) + '<b>' + cxEsc(e.n) + '</b><span class="cxdash">' + cxEsc(e.rank + ' 阶 · 售价 ' + e.price) + '</span></button>'; }).join('');
  var stackers = CX.roster.filter(function(r){ return r.txt.indexOf('【' + name + '】') >= 0; }).map(function(r){ return '<button type="button" class="cxtag" data-cx-open="ops" data-cx-name="' + cxEsc(r.n) + '">' + cxEsc(r.n) + ' <small>' + cxEsc(r.g) + '</small></button>'; }).join('');
  return cxBackBtn('盟约列表') + cxDetailHead(cxIcon('bond', c.n, 56), c.n, cxPtag(c.type + '盟约', c.type === '核心' ? 'acc' : 'gold') + cxPtag(c.act + ' 人激活') + (c.pow ? cxPtag(c.pow + ' 人强化') : ''), '成员 ' + mem.length + ' 人 · 特质点名叠层 ' + (CX_STACKERS[c.n] || 0) + ' 人 · 关联策略 ' + (CX_STRAT_COV[c.n] || []).length + ' 条') +
    '<section class="cxsec"><h4>效果全文 <small>伤害 / 叠层 / 激活条件原文</small></h4><div class="cxtxt cxlarge">' + cxHl(c.eff) + '</div></section>' +
    '<section class="cxsec"><h4>成员干员 <small>' + mem.length + ' 名 · 点击进详情</small></h4><div class="cxmemlist">' + rows + '</div></section>' +
    (stackers ? '<section class="cxsec"><h4>特质点名该盟约的干员 <small>' + CX_STACKERS[c.n] + ' 名</small></h4><div class="cxtags">' + stackers + '</div></section>' : '') +
    (strats ? '<section class="cxsec"><h4>关联策略 <small>' + ((CX_STRAT_COV[c.n] || []).length) + ' 条</small></h4><div class="cxlinklist">' + strats + '</div></section>' : '') +
    (eqs ? '<section class="cxsec"><h4>可转职到该盟约的装备</h4><div class="cxlinklist">' + eqs + '</div></section>' : '') +
    '<div class="cxdetailfoot"><button type="button" class="cxtag" data-cx-jump="cov" data-cx-q="' + cxEsc(c.n) + '">在盟约列表里筛出它</button></div>';
}
function cxDetailOps(name){
  var r = CX.roster.filter(function(x){ return x.n === name; })[0], op = opByName[name] || {};
  if(!r && !op.n) return '';
  var covs = r ? r.covs : (op.cov || []);
  var aliases = (ALIAS[name] || []).join(' / ');
  var star = op.rank ? (RANK[op.rank - 1] || op.rank) + ' 星' : '';
  var strats = CX.strategies.filter(function(s){ return s.by === name; });
  var peers = CX.roster.filter(function(x){ return x.n !== name && (x.covs || []).some(function(cv){ return covs.indexOf(cv) >= 0; }); });
  var eqs = CX.equips.filter(function(e){ return covs.indexOf(e.cov) >= 0; });
  return cxBackBtn('干员列表') + cxDetailHead(iconHTML(name, 72), name, cxPtag(r ? r.g + ' 阶' : '外援', 'gold') + covs.map(cxCovTag).join(''), cxEsc((star ? star + ' · ' : '') + (op.cls || '') + (op.sub ? ' · ' + op.sub : '') + (op.pos ? ' · ' + op.pos : '')) + (aliases ? '<br>外号：' + cxEsc(aliases) : '')) +
    (r ? '<section class="cxsec"><h4>卫戍协议特质 <small>普通 / 精锐两档原文</small></h4><div class="cxtxt cxlarge">' + cxHl(r.txt) + '</div></section>' : '<section class="cxsec"><div class="cxdash">该干员是自选 / 特派六星，不在 144 名卫戍内援名单里。</div></section>') +
    (covs.length ? '<section class="cxsec"><h4>所属盟约</h4><div class="cxtags">' + covs.map(function(c){ return covOpenTag(c); }).join('') + '</div></section>' : '') +
    (strats.length ? '<section class="cxsec"><h4>由该干员发起的策略 <small>' + strats.length + ' 条</small></h4><div class="cxlinklist">' + strats.map(function(s){ return '<button type="button" class="cxlinkrow" data-cx-open="strat" data-cx-name="' + cxEsc(s.n) + '">' + cxIcon('strat', s.n, 28) + '<b>' + cxEsc(s.n) + '</b><span class="cxdash">' + cxEsc(s.type + ' · ' + s.skill) + '</span></button>'; }).join('') + '</div></section>' : '') +
    (peers.length ? '<section class="cxsec"><h4>同盟约干员 <small>' + peers.length + ' 名</small></h4><div class="cxtags">' + peers.slice(0, 24).map(function(x){ return '<button type="button" class="cxtag" data-cx-open="ops" data-cx-name="' + cxEsc(x.n) + '">' + cxEsc(x.n) + '</button>'; }).join('') + (peers.length > 24 ? '<span class="cxdash">…等 ' + peers.length + ' 名</span>' : '') + '</div></section>' : '') +
    (eqs.length ? '<section class="cxsec"><h4>可转职到其盟约的装备 <small>' + eqs.length + ' 件</small></h4><div class="cxlinklist">' + eqs.slice(0, 12).map(function(e){ return '<button type="button" class="cxlinkrow" data-cx-open="equip" data-cx-name="' + cxEsc(e.n) + '">' + cxIcon('equip', e.n, 28) + '<b>' + cxEsc(e.n) + '</b><span class="cxdash">' + cxEsc(e.rank + ' 阶 · ' + e.base) + '</span></button>'; }).join('') + '</div></section>' : '');
}
function covOpenTag(n){ return covByName[n] ? '<button type="button" class="cxtag acc" data-cx-open="cov" data-cx-name="' + cxEsc(n) + '">' + cxEsc(n) + '</button>' : cxPtag(n); }
function cxDetailDiy(name){
  var d = CX.diy.filter(function(x){ return x.n === name; })[0]; if(!d) return '';
  var op = opByName[name], aliases = (ALIAS[name] || []).join(' / ');
  return cxBackBtn('自选干员列表') + cxDetailHead(op ? iconHTML(name, 72) : '<i class="ico" style="width:72px;height:72px"></i>', name, cxPtag(d.cls + ' · ' + d.pos) + (d.covs || []).map(covOpenTag).join(''), '英文名：' + cxEsc(d.en) + (aliases ? '<br>外号：' + cxEsc(aliases) : '')) +
    '<section class="cxsec"><h4>自选候选信息 <small>6★ · 第Ⅴ / Ⅵ 阶自选槽位</small></h4><dl class="cxdl">' +
    '<div><dt>昵称</dt><dd>' + cxEsc(d.nick || '—') + '</dd></div><div><dt>阵营字段</dt><dd>' + cxEsc(d.faction || '—') + '</dd></div><div><dt>核对备注</dt><dd>' + cxEsc(d.note || '—') + '</dd></div><div><dt>原始标注</dt><dd>' + cxEsc(d.raw || name) + '</dd></div></dl></section>' +
    '<div class="cxhint">规则：第Ⅴ、Ⅵ阶各有自选槽位，玩家把自己持有的 6★ 干员放进去，每局开局时每阶最多带 2 名。名单为可能被自选的全部 6★，实际可选取决于持有情况。</div>';
}
function cxDetailStrat(name){
  var s = CX.strategies.filter(function(x){ return x.n === name; })[0]; if(!s) return '';
  return cxBackBtn('策略列表') + cxDetailHead(cxIcon('strat', s.n, 56), s.n, cxPtag(s.type) + cxPtag(s.skill + (s.usage ? ' · ' + s.usage : ''), 'gold') + (s.cov || []).map(function(c){ return cxPtag(c, covByName[c] ? 'acc' : ''); }).join(''), '发起人：' + (opByName[s.by] ? '<button type="button" class="cxtag" data-cx-open="ops" data-cx-name="' + cxEsc(s.by) + '">' + cxEsc(s.by) + '</button>' : cxEsc(s.by))) +
    '<section class="cxsec"><h4>效果全文</h4><div class="cxtxt cxlarge">' + cxHl(s.eff) + '</div></section>' +
    '<div class="cxstatgrid"><div><span>初始生命</span><b>' + cxEsc(s.hp) + '</b></div><div><span>消耗</span><b>' + cxEsc(s.cost) + '</b></div><div><span>类型</span><b>' + cxEsc(s.type) + '</b></div><div><span>技能</span><b>' + cxEsc(s.skill) + '</b></div><div><span>每回合次数</span><b>' + cxEsc((s.usage || '—').replace('每回合', '')) + '</b></div><div><span>发起人</span><b>' + cxEsc(s.by) + '</b></div></div>' +
    ((s.cov || []).length ? '<section class="cxsec"><h4>关联盟约 <small>点击进入盟约详情</small></h4><div class="cxtags">' + s.cov.map(covOpenTag).join('') + '</div></section>' : '') +
    ((s.ban || []).length ? '<div class="cxhint cxwarnhint">⚠ ' + s.ban.map(cxEsc).join('；') + '</div>' : '') +
    '<div class="cxdetailfoot"><button type="button" class="cxtag" data-cx-jump="strat" data-cx-q="' + cxEsc(s.n) + '">在策略列表里查看同类</button></div>';
}
function cxDetailEquip(name){
  var e = CX.equips.filter(function(x){ return x.n === name; })[0]; if(!e) return '';
  return cxBackBtn('装备列表') + cxDetailHead(cxIcon('equip', e.n, 64), e.n, cxPtag(e.rank + ' 阶', 'gold') + cxPtag('售价 ' + e.price) + ((e.tags || '') ? cxPtag(e.tags) : ''), (e.cov && covByName[e.cov]) ? '主题盟约：<button type="button" class="cxtag acc" data-cx-open="cov" data-cx-name="' + cxEsc(e.cov) + '">' + cxEsc(e.cov) + '</button>' : '') +
    '<section class="cxsec"><h4>基础效果</h4><div class="cxtxt cxlarge"><span class="cxlab2">基础</span>' + cxHl(e.base || '—') + '</div></section>' +
    '<section class="cxsec"><h4>进阶效果 <small>精锐版本</small></h4><div class="cxtxt cxlarge"><span class="cxlab2 adv">进阶</span>' + cxHl(e.adv || '—') + '</div></section>' +
    '<div class="cxdetailfoot"><button type="button" class="cxtag" data-cx-jump="equip" data-cx-q="' + cxEsc(e.n) + '">在装备列表里查看同类</button></div>';
}
function cxDetailEnemy(name){
  var det = (CX.enemyDetail || {})[name], E = CX.enemies;
  var lead = E.leaders.filter(function(x){ return x.n === name; })[0];
  var tr = E.trained.filter(function(x){ return x.n === name; })[0];
  var isB = E.bounty.indexOf(name) >= 0;
  var tags = '';
  if(lead) tags += cxPtag('领袖', 'acc');
  if(tr) tags += cxPtag('特训敌人' + (tr.sub ? ' · ' + tr.sub : ''), 'gold');
  if(isB) tags += cxPtag('仅悬赏', 'gold');
  if(!lead && !tr && !isB) tags += cxPtag('敌人');
  var meta = '';
  if(!det){
    return cxBackBtn('敌人列表') + cxDetailHead(cxIcon('enemy', name, 72), name, tags, '暂无该敌人的详情资料') + '<div class="cxempty">这个敌人还没有抓到机制资料。</div>';
  }
  var abil = (det.abil || []);
  var abilHtml = abil.length ? abil.map(function(a, i){ return '<div class="cxabil"><span class="cxabilno">' + (i + 1) + '</span><div class="cxtxt">' + cxHl(a) + '</div></div>'; }).join('') : '<div class="cxdash">游戏内敌人图鉴没有给这个敌人写特殊能力条目。下面的属性与描述仍可参考。</div>';
  var stats = (det.stats || []).map(function(kv){ return '<div><span>' + cxEsc(kv[0]) + '</span><b>' + cxEsc(kv[1]) + '</b></div>'; }).join('');
  var extras = (det.extras || []).map(function(ex){
    var isLong = ex.items.length > 4 || ex.h === '各模式生命值';
    return '<details class="cxextra"' + (isLong ? '' : ' open') + '><summary><b>' + cxEsc(ex.h) + '</b> <small>' + ex.items.length + ' 条</small></summary><div class="cxtxt">' + ex.items.map(function(x){ return cxHl(x); }).join('\n') + '</div></details>';
  }).join('');
  return cxBackBtn('敌人列表') + cxDetailHead(cxIcon('enemy', name, 76), name, tags, lead ? ('险境模拟生命值 ' + cxEsc(lead.hp) + (lead.core && lead.core !== '—' ? ' · 隐秘核心 ' + cxEsc(lead.core) : '')) : '共 ' + abil.length + ' 条能力 · ' + (det.stats || []).length + ' 项属性') +
    '<section class="cxsec cxsecabil"><h4>能力与机制 <small>' + (lead ? '领袖 / BOSS 攻略要点，含隐秘核心' : '游戏内敌人图鉴 · 卫戍协议专用版本') + '</small></h4>' + abilHtml + '</section>' +
    (det.desc ? '<section class="cxsec"><h4>图鉴描述</h4><div class="cxtxt">' + cxHl(det.desc) + '</div></section>' : '') +
    (stats ? '<section class="cxsec"><h4>属性 <small>敌人数据库 0 级数值</small></h4><div class="cxstatgrid">' + stats + '</div></section>' : '') +
    (extras ? '<section class="cxsec"><h4>特训 / 悬赏 / 出场 <small>点标题展开</small></h4>' + extras + '</section>' : '') +
    '<div class="cxfoot">资料整理自卫戍协议研究所敌人图鉴（能力 / 描述来自游戏内与 PRTS，属性来自解包数据，与 PRTS 逐条核对）。</div>';
}
function cxDetailMap(no){
  var m = CX.maps.filter(function(x){ return x.no === no; })[0]; if(!m) return '';
  var det = (CX.mapDetail || {})[no] || {fields:[],weights:[],merge:[]};
  var banner = det.banner ? '<div class="cxhint cxmapbanner">' + cxEsc(det.banner) + '</div>' : '';
  var weights = (det.weights || []).map(function(w){ return '<li><b class="cxpct">' + cxEsc(w.pct) + '</b><span>' + cxEsc(w.modes) + '</span></li>'; }).join('');
  var modesSec = weights ? '<section class="cxsec"><h4>可出现的模式 <small>百分比是本图在该模式候选战场里的权重占比（假设按权重随机抽，未实测）</small></h4><ul class="cxweightlist">' + weights + '</ul>' +
    (det.prtsNote ? '<div class="cxprtsnote"><span class="cxprtstag">PRTS</span>' + cxEsc(det.prtsNote.replace(/^PRTS：\s*/, '')) + '</div>' : '') +
    (det.coordNote ? '<div class="cxfoot">' + cxEsc(det.coordNote) + '</div>' : '') + '</section>' : '';
  var rawMap = (typeof AG_MAP_BY_ID !== 'undefined') ? AG_MAP_BY_ID[no.replace('#','')] : null;
  var structSec = rawMap ? '<section class="cxsec cxmapstruct"><h4>棋盘结构 <small>9 × 4 · 与阿戈尔计算器共用的地形棋盘</small></h4>' + agMiniMapHTML(rawMap.id,true) + '<div class="cxfoot">地面 / 围栏 / 特殊格可部署；高台仅远程干员可部署；界外、阻隔工事、通道、蓝门、红门不可部署。' + (rawMap.devices ? ' 地图底部装置行：' + rawMap.devices.split('').map(function(ch){ var t=AG_TERRAIN[ch]; return t&&t.label ? t.label : ''; }).filter(Boolean).join('、') + '。' : '') + '</div></section>' : '';
  var fields = (det.fields || []).map(function(f, i){
    var img = CXI['mapfield:' + no + ':' + (i + 1)] || '';
    var stats = (f.stats || []).map(function(st){ return '<div><span>' + cxEsc(st.k) + '</span><b>' + cxEsc(st.v) + '</b></div>'; }).join('');
    return '<section class="cxsec cxfield"><h4><span class="cxfieldtitle">' + cxEsc(f.title) + '</span>' + (f.size ? '<span class="cxfieldsize">' + cxEsc(f.size) + '</span>' : '') + '<small>' + (f.stats || []).length + ' 项场地数据</small></h4>' +
      (img ? '<div class="cxmapshot"><img src="' + img + '" alt="' + cxEsc(m.no + ' ' + f.title + ' 游戏内画面') + '" loading="lazy"></div>' : '') +
      (f.caption ? '<div class="cxfoot">' + cxEsc(f.caption) + '</div>' : '') +
      (stats ? '<div class="cxstatgrid cxmapstats">' + stats + '</div>' : '') + '</section>';
  }).join('');
  var merge = (det.merge || []).length ? '<section class="cxsec"><h4>合成关卡 <small>用途未知 · 解包拼合地图</small></h4><div class="cxmergelist">' + det.merge.map(function(x){ return '<div class="cxline">' + cxHl(x) + '</div>'; }).join('') + '</div></section>' : '';
  return cxBackBtn('地图列表') + '<div class="cxdhead"><div><h3>' + cxEsc(m.no) + (m.n ? ' · ' + cxEsc(m.n.split('·').join(' · ')) : '') + '</h3><div class="cxtags">' + cxPtag('战场 ' + m.no, 'acc') + (m.n ? m.n.split('·').map(function(x){ return cxPtag(x); }).join('') : '') + '</div></div></div>' +
    banner + modesSec + structSec + fields + merge + '<div class="cxfoot">资料整理自参考站战场详情（权重与 PRTS 战场一览对照；场地截图来自 PRTS 战场一览，版权归上海鹰角网络所有；统计由关卡数据整理）。</div>';
}
function cxDetailEvent(idx){
  var e = CX.events[idx]; if(!e) return '';
  var tags = (e.tags || []).map(function(t){
    if(covByName[t]) return covOpenTag(t);
    if(CXI['enemy:' + t]) return '<button type="button" class="cxtag" data-cx-open="enemy" data-cx-name="' + cxEsc(t) + '">' + cxEsc(t) + '</button>';
    return cxPtag(t);
  }).join('');
  var head = e.g.indexOf('敌人轮选') >= 0 ? cxDetailHead(cxEventIcon(e), e.n, cxPtag(e.g.replace('机变阶段·', ''), 'gold'), e.g) : '<div class="cxdhead"><div><h3>' + cxEsc(e.n) + '</h3><div class="cxtags">' + cxPtag(e.g.replace('机变阶段·', ''), 'gold') + '</div><div class="cxfoot">' + cxEsc(e.g) + '</div></div></div>';
  return cxBackBtn('机变列表') + head +
    '<section class="cxsec"><h4>效果全文</h4><div class="cxtxt cxlarge">' + cxHl(e.d) + '</div></section>' +
    (tags ? '<section class="cxsec"><h4>关联敌人 / 盟约</h4><div class="cxtags">' + tags + '</div></section>' : '') +
    '<div class="cxdetailfoot"><button type="button" class="cxtag" data-cx-jump="event" data-cx-q="' + cxEsc(e.n.replace('·悬赏', '').replace('·多轮悬赏', '').replace('·特训', '')) + '">在机变列表里搜索同名条目</button></div>';
}
function cxModesExtra(){
  var md = CX.modeDetail; if(!md) return '';
  var html = '<div class="cxmodesep"><b>模式补充资料</b><span>以下三块与参考站「模式一览」页底部一致：规程等级倍率、联合模拟奖杯、商店等级表</span></div>';
  if(md.levels && md.levels.length){
    html += '<section class="cxsec cxmodesec"><h4>规程等级 1–20 <small>' + cxEsc(md.levelRule || '') + '</small></h4><div class="cxlevelgrid">' + md.levels.map(function(l){
      return '<div class="cxlevelcard' + (l.group ? ' ismark' : '') + '"><b>' + cxEsc(l.lv) + '</b><span>' + cxEsc(l.mult) + '</span>' + (l.group ? '<small>' + cxEsc(l.group) + '</small>' : '') + '</div>';
    }).join('') + '</div>' + ((md.levelNotes || []).length ? '<ul class="cxnotelist">' + md.levelNotes.map(function(x){ return '<li>' + cxHl(x) + '</li>'; }).join('') + '</ul>' : '') + '</section>';
  }
  if(md.trophies && md.trophies.length){
    var tr = md.trophies.map(function(t){ var u = CXI[t.key] || ''; return '<div class="cxtrophy">' + (u ? '<img src="' + u + '" width="64" height="64" alt="" loading="lazy">' : '') + '<b>' + cxEsc(t.points) + '</b><span>' + cxEsc(t.label) + '</span></div>'; }).join('');
    var eff = (md.efficiency || []).map(function(e){ return '<span class="cxefficiency"><b>' + cxEsc(e.n) + '</b>' + cxEsc(e.v) + '</span>'; }).join('');
    html += '<section class="cxsec cxmodesec"><h4>联合模拟奖杯 <small>' + cxEsc(md.trophyDesc || '') + '</small></h4><div class="cxtrophies">' + tr + '</div>' + (eff ? '<div class="cxtroeff"><span class="cxdash">获取效率</span>' + eff + '</div>' : '') + '</section>';
  }
  if(md.shopRows && md.shopRows.length){
    var rows = md.shopRows.map(function(r){ return '<tr><td>' + cxEsc(r.lv) + '</td><td>' + cxEsc(r.std[0]) + '</td><td>' + cxEsc(r.std[1]) + '</td><td>' + cxEsc(r.other[0]) + '</td><td>' + cxEsc(r.other[1]) + '</td><td>' + cxEsc(r.speed[0]) + '</td><td>' + cxEsc(r.speed[1]) + '</td></tr>'; }).join('');
    html += '<section class="cxsec cxmodesec"><h4>商店等级表 <small>' + cxEsc(md.shopDesc || '') + '</small></h4><div class="cxtablewrap"><table class="cxtable"><thead><tr><th rowspan="2">等级</th><th colspan="2">标准模拟</th><th colspan="2">其余 23 个模式</th><th colspan="2">极速模拟</th></tr><tr><th>升级价格</th><th>干员栏位</th><th>升级价格</th><th>干员栏位</th><th>升级价格</th><th>干员栏位</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + ((md.shopNotes || []).length ? '<div class="cxfoot">' + md.shopNotes.map(cxEsc).join(' ') + '</div>' : '') + '</section>';
  }
  return html;
}
function cxDetailMode(name){
  var m = CX.modes.filter(function(x){ return x.n === name; })[0]; if(!m) return '';
  var dis = (m.disabled || []).map(function(c){ return covByName[c] ? '<button type="button" class="cxtag" data-cx-open="cov" data-cx-name="' + cxEsc(c) + '">' + cxEsc(c) + '</button>' : cxPtag(c); }).join('');
  return cxBackBtn('模式列表') + cxDetailHead('<span class="cxino" style="width:56px;height:56px;font-size:24px">模</span>', m.n, cxPtag(m.type) + cxPtag(m.code, 'gold') + (m.span > 1 ? cxPtag('覆盖 ' + m.span + ' 个等级', 'acc') : ''), '启用盟约 ' + m.enabled + ' / 26') +
    '<div class="cxstatgrid"><div><span>模式代码</span><b>' + cxEsc(m.code) + '</b></div><div><span>类型</span><b>' + cxEsc(m.type) + '</b></div><div><span>启用盟约</span><b>' + cxEsc(m.enabled) + ' / 26</b></div><div><span>覆盖模式数</span><b>' + m.span + '</b></div></div>' +
    '<section class="cxsec"><h4>解锁条件</h4><div class="cxtxt cxlarge">' + cxEsc(m.unlock) + '</div></section>' +
    '<section class="cxsec"><h4>未启用的盟约 <small>' + (m.disabled || []).length + ' 个</small></h4><div class="cxtags">' + (dis || '<span class="cxdash">无 · 全部 26 个盟约均可启用</span>') + '</div></section>';
}

/* ---- 入口与事件委托 ---- */
function renderCodex(){
  $('cxCats').innerHTML = CXCATS.map(function(c){
    return '<button type="button" role="tab" aria-selected="' + (cx.cat === c.k) + '" class="cxcat' + (cx.cat === c.k ? ' on' : '') + '" data-cxcat="' + c.k + '"><span>' + c.em + '</span>' + c.n + '</button>';
  }).join('');
  if(cx.detail){ $('cxTools').hidden = true; $('cxBody').innerHTML = cxDetailHtml(); return; }
  renderCxTools();
  renderCxList();
}
function cxJump(cat, q){
  cx.detail = null; cx.cat = cat; cx.q = q || ''; cx.f1 = ''; cx.f2 = '';
  renderCodex();
}
document.addEventListener('click', function(ev){
  var t = ev.target.closest ? ev.target.closest('[data-cxcat]') : null;
  if(t){ var k = t.getAttribute('data-cxcat'); cx.cat = k; cx.q = ''; cx.f1 = ''; cx.f2 = ''; cx.detail = null; if(k === 'enemy') cx.f1 = 'leaders'; if(k === 'graph'){ if(!cx.gType) cx.gType = 'bond'; cx.gTab = 'all'; cx.gNode = ''; cx.gEdge = ''; cx.gSpot = ''; } renderCodex(); return; }
  var bk = ev.target.closest ? ev.target.closest('[data-cx-back]') : null;
  if(bk){ cx.detail = null; renderCodex(); return; }
  var op = ev.target.closest ? ev.target.closest('[data-cx-open]') : null;
  if(op){ cxOpenDetail(op.getAttribute('data-cx-open'), op.getAttribute('data-cx-name')); return; }
  var j = ev.target.closest ? ev.target.closest('[data-cx-jump]') : null;
  if(j){ var cat = j.getAttribute('data-cx-jump'), qq = j.getAttribute('data-cx-q') || j.textContent; cxJump(cat, qq); return; }
  var cf = ev.target.closest ? ev.target.closest('[data-cx-covfilter]') : null;
  if(cf){ cx.f1 = cf.getAttribute('data-cx-covfilter'); renderCxTools(); renderCxList(); return; }
  var et = ev.target.closest ? ev.target.closest('[data-cx-enemytab]') : null;
  if(et){ cx.f1 = et.getAttribute('data-cx-enemytab'); renderCxTools(); renderCxList(); return; }
});
