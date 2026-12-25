/* ===================== 阿戈尔计算器 v2 · 2D 棋盘 / 朝向 / 标记吞噬 ===================== */
var AG_SAVE = 'wsxy-aegir-v2';
var AG_DIRS = { right:{dx:1,dy:0,ch:'→',n:'朝右'}, left:{dx:-1,dy:0,ch:'←',n:'朝左'}, up:{dx:0,dy:-1,ch:'↑',n:'朝上'}, down:{dx:0,dy:1,ch:'↓',n:'朝下'} };

/* ---- 阿戈尔棋盘 · PRTS 常规战场地图（9×4 地形 / 部署规则 / 设备） ---- */
var AG_TERRAIN={
 '-':{kind:'void',label:'界外',short:'',deployable:false},
 'r':{kind:'ground',label:'地面',short:'',deployable:true},
 'b':{kind:'fence',label:'围栏',short:'围',deployable:true},
 'h':{kind:'high',label:'高台',short:'高',deployable:true,elevated:true},
 'P':{kind:'high',label:'高台',short:'高',deployable:true,elevated:true},
 'D':{kind:'obstacle',label:'阻隔工事',short:'障'},
 'f':{kind:'passage',label:'通道',short:'',deployable:false},
 'E':{kind:'goal',label:'蓝门',short:'蓝门'},
 'S':{kind:'spawn',label:'红门',short:'红门'},
 'v':{kind:'special',label:'排气格栅',mark:'▦',deployable:true},
 'w':{kind:'special',label:'深水区',mark:'≈',deployable:true},
 'x':{kind:'special',label:'活性源石',mark:'◇',deployable:true},
 'a':{kind:'special',label:'气流路径',mark:'↓',deployable:true},
 'm':{kind:'special',label:'沼泽地段',mark:'≋',deployable:true},
 'g':{kind:'special',label:'隐匿模块',mark:'◌',deployable:true},
 'c':{kind:'special',label:'炮击落点',mark:'⊕',deployable:true},
 'u':{kind:'special',label:'优化模块',mark:'»',deployable:true},
 'W':{kind:'device',label:'源石流发生装置',mark:'↻'},
 'C':{kind:'device',label:'盐坨子炮',mark:'⊕'}
};
var AG_RAW_MAPS=[
 ["01","07",["-DrrvrrfS","-DrbbbbD-","-brbvrrf-","Errrr--rS"]],
 ["02","08",["-brrwrrfS","-brrwbbD-","-brbwbbD-","ErrbrrrrS"]],
 ["03","01",["-brrrrrfS","-brDbbrf-","-brDDbrf-","Err---rrS"]],
 ["04","02",["-rrrrrrfS","-rbbrrrf-","-rbbr--f-","Errrr--rS"]],
 ["05","03",["---brrrfS","---DrPPD-","-PPrrbbD-","ErrrrrrrS"]],
 ["06","04",["-DD---DfS","-brrxrrf-","-brrxrrf-","Err---rrS"]],
 ["07","05",["--harr-fS","--habr-f-","--ha-r-f-","Errr-rrrS"],"---W---W-"],
 ["07-boss","05",["--harrbfS","--habrbf-","--ha-rbf-","Errr-rrrS"],"---W---W-"],
 ["08","06",["----hmrfS","---hbmbD-","--hbbmbD-","ErrrrrrrS"]],
 ["09","09",["-rrrrrrfS","-rbrgg-D-","-r-rhg-D-","Errr-grrS"]],
 ["10","10",["-hrrrrrfS","-hrbrrr--","-hrbrbrf-","Errrcb-rS"],"----C----"],
 ["11","11",["-bbbrrrfS","-rrrrbb--","-rh-rrrf-","Errrrb-fS"]],
 ["12","12",["-bbrru-fS","-rrr-urf-","-rrr-b---","ErbrrurrS"]]
].map(function(a){ var id=a[0]; return {id:id, base:id, name:'战场 '+(id==='07-boss'?'07 Boss':id), preview:a[1], tiles:a[2], devices:a[3]||'', cols:9, rows:4}; });
var AG_MAP_BY_ID={}; AG_RAW_MAPS.forEach(function(m){ AG_MAP_BY_ID[m.id]=m; });
function agGetMap(){
  if(!AG.mapId) return null;
  var mir=/-mirror$/.test(AG.mapId), base=AG.mapId.replace(/-mirror$/,''), m=AG_MAP_BY_ID[base]; if(!m) return null;
  var tiles=mir?m.tiles.map(function(r){return r.split('').reverse().join('');}):m.tiles.slice();
  var devices=mir?m.devices.split('').reverse().join(''):m.devices;
  return {id:AG.mapId, base:base, name:m.name+(mir?' · 镜像':''), tiles:tiles, devices:devices, cols:9, rows:4, mirrored:mir};
}
function agTerrainAt(x,y){ var m=agGetMap(); if(!m) return AG_TERRAIN.r; var row=m.tiles[y]||''; return AG_TERRAIN[row.charAt(x)]||AG_TERRAIN['-']; }
function agIsMelee(name){ var p=(opByName[name]||{}).pos||''; return p==='近战'||p==='MELEE'; }
function agCanPlace(name,x,y){
  var m=agGetMap();
  if(!m) return x>=0&&y>=0&&x<AG.cols&&y<AG.rows;
  var t=agTerrainAt(x,y); if(!t.deployable) return false;
  if(t.elevated && agIsMelee(name)) return false;
  return true;
}
function agWhyCannot(name,x,y){
  var m=agGetMap(); if(!m) return '超出棋盘范围';
  var t=agTerrainAt(x,y); if(!t.deployable) return '该格为'+t.label+'，不可部署';
  if(t.elevated && agIsMelee(name)) return '该格为高台，近战干员无法部署（仅远程可上高台）';
  return '';
}
function agMiniMapHTML(mapId, withLegend){
  var mir=/-mirror$/.test(mapId), base=mapId.replace(/-mirror$/,''), m=AG_MAP_BY_ID[base]; if(!m) return '';
  var tiles=mir?m.tiles.map(function(r){return r.split('').reverse().join('');}):m.tiles.slice();
  var devices=mir?m.devices.split('').reverse().join(''):m.devices;
  var h='<div class="agmini" style="--c:9">';
  tiles.forEach(function(row){ row.split('').forEach(function(ch){ var t=AG_TERRAIN[ch]||AG_TERRAIN['-']; h+='<i class="agm '+t.kind+'" title="'+cxEsc(t.label||'')+'">'+(t.mark||'')+'</i>'; }); });
  h+='</div>';
  if(devices){ h+='<div class="agminidev" style="--c:9">'+devices.split('').map(function(ch){ var t=AG_TERRAIN[ch]; return '<i title="'+(t?cxEsc(t.label):'')+'">'+(t&&t.mark?t.mark:'')+'</i>'; }).join('')+'</div>'; }
  if(withLegend){ h+='<div class="aglegend"><span><i class="agm ground"></i>地面</span><span><i class="agm high"></i>高台</span><span><i class="agm fence"></i>围栏</span><span><i class="agm obstacle"></i>阻隔工事</span><span><i class="agm void"></i>界外</span><span><i class="agm goal"></i>蓝门</span><span><i class="agm spawn"></i>红门</span><span><i class="agm special">◌</i>特殊格</span><span><i class="agm device-mark">↻</i>装置</span></div>'; }
  return h;
}

var AG_STRATS = [
  { id:'', n:'无策略', short:'默认 6 阿戈尔复活', desc:'6 名不同【阿戈尔】在场时，前 3 名首次被击倒的【阿戈尔】干员立刻原地复活。' },
  { id:'band_egir', n:'猎人战法（歌蕾蒂娅）', short:'6 阿戈尔改为整备区换人', desc:'6 名不同【阿戈尔】在场时，前 3 名首次被击倒的【阿戈尔】干员改为从整备区最右侧召唤干员。' },
  { id:'band_clementia', n:'崇高牺牲（克莱门莎）', short:'阿戈尔阵亡额外叠层', desc:'【阿戈尔】干员被击倒时，使已激活的【阿戈尔】盟约额外叠加等同于该干员等阶的层数。' },
  { id:'band_pith', n:'优等生（Pith）', short:'赠送调和干员', desc:'获得一名盟约·辅助干员，上场后核心盟约人数 +1。' }
];
function agP(units, extra){ return Object.assign({ units:units, egir:60, hp:0, ling:0, skadi:'none', strat:'' }, extra||{}); }
var AG_PRESETS = [
  { n:'一字长蛇阵', badge:'基础教学', desc:'串联吞噬：一列阿戈尔都朝右，每个阿戈尔获得前方整条链上所有干员的基础攻击力与阻挡数，末端放黑键当鱼粮。', cols:5, rows:3, s:agP([{n:'克莱门莎',x:0,y:1,facing:'right'},{n:'歌蕾蒂娅',x:1,y:1,facing:'right'},{n:'斯卡蒂',x:2,y:1,facing:'right'},{n:'乌尔比安',x:3,y:1,facing:'right'},{n:'黑键',x:4,y:1,facing:'right'}]) },
  { n:'Y型岔路', badge:'基础教学', desc:'一鱼两吃：浊心斯卡蒂朝下、克莱门莎朝上，分别从上下支路汇入中间主链；双方各自吃满 乌尔比安 + 斯卡蒂 + 赫德雷，但被标记目标的盟约叠层只算一次。', cols:5, rows:3, s:agP([{n:'浊心斯卡蒂',x:1,y:0,facing:'down'},{n:'乌尔比安',x:1,y:1,facing:'right'},{n:'克莱门莎',x:1,y:2,facing:'up'},{n:'斯卡蒂',x:2,y:1,facing:'right'},{n:'赫德雷',x:3,y:1,facing:'right'}], { egir:60, skadi:'s3' }) },
  { n:'六阿戈尔标准阵', badge:'进阶', desc:'六名不同阿戈尔排成一列都朝右；6 阿戈尔触发前 3 名首次被击倒复活，浊心开 S3 鼓舞 +80%。', cols:6, rows:3, s:agP([{n:'克莱门莎',x:0,y:1,facing:'right'},{n:'歌蕾蒂娅',x:1,y:1,facing:'right'},{n:'斯卡蒂',x:2,y:1,facing:'right'},{n:'乌尔比安',x:3,y:1,facing:'right'},{n:'浊心斯卡蒂',x:4,y:1,facing:'right'},{n:'幽灵鲨',x:5,y:1,facing:'right'}], { egir:120, ling:45, skadi:'s3' }) },
  { n:'浊蒂鼓舞链', badge:'鼓舞', desc:'浊心斯卡蒂提供 S2 鼓舞（+45% 攻击力），后面接阿戈尔主链；把浊心排前面不是必须，但链路上她会成为前排的吞噬来源。', cols:5, rows:3, s:agP([{n:'浊心斯卡蒂',x:0,y:1,facing:'right'},{n:'克莱门莎',x:1,y:1,facing:'right'},{n:'歌蕾蒂娅',x:2,y:1,facing:'right'},{n:'乌尔比安',x:3,y:1,facing:'right'},{n:'斯卡蒂',x:4,y:1,facing:'right'}], { egir:120, ling:45, skadi:'s2' }) },
  { n:'崇高牺牲献祭', badge:'策略', desc:'克莱门莎策略：阿戈尔被击倒时额外叠加等同其等阶的层数；用低阶阿戈尔承担 5000 点吞噬伤害。', cols:5, rows:3, s:agP([{n:'克莱门莎',x:0,y:1,facing:'right'},{n:'歌蕾蒂娅',x:1,y:1,facing:'right'},{n:'斯卡蒂',x:2,y:1,facing:'right'},{n:'浊心斯卡蒂',x:3,y:1,facing:'right'},{n:'幽灵鲨',x:4,y:1,facing:'right'}], { egir:150, ling:45, skadi:'s3', strat:'band_clementia' }) },
  { n:'猎人战法换人', badge:'策略', desc:'歌蕾蒂娅策略：6 阿戈尔时前 3 名首次被击倒改为整备区换人，更偏实战续场。', cols:6, rows:3, s:agP([{n:'歌蕾蒂娅',x:0,y:1,facing:'right'},{n:'克莱门莎',x:1,y:1,facing:'right'},{n:'乌尔比安',x:2,y:1,facing:'right'},{n:'斯卡蒂',x:3,y:1,facing:'right'},{n:'幽灵鲨',x:4,y:1,facing:'right'},{n:'安哲拉',x:5,y:1,facing:'right'}], { egir:120, ling:45, strat:'band_egir' }) }
];
function agDefault(){
  var p=AG_PRESETS[0];
  return { units:p.s.units.map(function(u){return Object.assign({elite:false},u);}), cols:p.cols, rows:p.rows, egir:p.s.egir, hp:p.s.hp, ling:p.s.ling, skadi:p.s.skadi, strat:p.s.strat, pop:8, sel:-1, pending:null, q:'', dirFilter:'阿戈尔', covFilter:'', lastFacing:'right', mapId:'' };
}
function loadAg(){
  try{ var raw=localStorage.getItem(AG_SAVE)||localStorage.getItem('wsxy-aegir-v1'); if(!raw) return agDefault(); var a=JSON.parse(raw); if(!a || !Array.isArray(a.units)) return agDefault(); var d=agDefault(); a=Object.assign(d,a); a.units=a.units.filter(function(u){return u && opByName[u.n] && typeof u.x==='number' && typeof u.y==='number' && u.x<a.cols && u.y<a.rows;}); return a; }catch(e){ return agDefault(); }
}
function agSave(){ try{ localStorage.setItem(AG_SAVE, JSON.stringify(AG)); }catch(e){} }
function agTier(name){ var r=CX.roster.filter(function(x){return x.n===name;})[0]; var i=r?CX_GRADES.indexOf(r.g):-1; return i>=0?i+1:3; }
function agRosterCovs(name){ var r=CX.roster.filter(function(x){return x.n===name;})[0]; if(r) return r.covs||[]; var o=opByName[name]; return o?o.cov||[]:[]; }
function agIsAegir(name){ return agRosterCovs(name).indexOf('阿戈尔')>=0; }
function agForm(name, elite){ var o=opByName[name]||{}; var fs=o.forms||[]; return fs.filter(function(f){return f.k===(elite?'精锐':'普通');})[0]||fs[elite?1:0]||fs[0]||{}; }
function agFmt(n){ n=Number(n||0); return (Math.round(n*10)/10).toLocaleString('zh-CN'); }
function agSkadiBuff(){ if(AG.skadi==='none') return 0; if(!AG.units.some(function(u){return u.n==='浊心斯卡蒂';})) return 0; return AG.skadi==='s2'?45:80; }
var AG = loadAg();

function agSim(){
  var maxPop=Math.max(1,Math.min(12,Number(AG.pop)||8)), sk=agSkadiBuff(), egir=Math.max(0,Math.min(999,Number(AG.egir)||0)), hpB=Math.max(0,Math.min(155,Number(AG.hp)||0)), ling=Math.max(0,Math.min(999,Number(AG.ling)||0));
  var cols=AG.cols, rows=AG.rows, occ={};
  var units=AG.units.slice(0,maxPop).map(function(u,i){
    var elite=!!u.elite, f=agForm(u.n,elite), aegir=agIsAegir(u.n), covs=agRosterCovs(u.n);
    var baseAtk=Number(f.atk)||0, baseHp=Number(f.hp)||0, baseBlk=Number(f.blk)||0, baseAs=Number(f.as)||100, baseDef=Number(f.def)||0;
    var hp=baseHp*(1+hpB/100+(aegir?(0.35+0.01*egir):0));
    var aspdBonus=covs.indexOf('灵巧')>=0?(10+ling):0;
    var o=Object.assign({uid:i,x:u.x,y:u.y,facing:u.facing||'right',elite:elite,n:u.n,tier:agTier(u.n),aegir:aegir,covs:covs,baseAtk:baseAtk,baseHp:baseHp,baseBlk:baseBlk,baseDef:baseDef,baseAs:baseAs,hp:hp,aspd:Math.min(600,Math.max(20,baseAs+aspdBonus)),aspdBonus:aspdBonus,gainAtk:0,gainBlk:0,markN:0,hitN:0,layer:0,devoured:false,dead:false,revive:''},u);
    return o;
  });
  units.forEach(function(u){ occ[u.x+','+u.y]=u; });
  var distinct={}, aegirCount=0; units.forEach(function(u){ if(u.aegir&&!distinct[u.n]){distinct[u.n]=1;aegirCount++;} });
  var hasTiao = units.some(function(u){ return (u.covs||[]).indexOf('调和')>=0; });
  var effectiveAegir = aegirCount + (hasTiao ? 1 : 0);
  var activeAegir = effectiveAegir >= 3;
  /* 阿戈尔需要 3 名不同阿戈尔（调和 +1 核心人数）；未激活时不付与任何吞噬标记 */
  var sources = activeAegir ? units.filter(function(u){return u.aegir;}).sort(function(a,b){return a.x-b.x || a.y-b.y;}) : [];
  var marks=[], given={};
  function key(a,b){ return a+'<'+b; }
  function frontOf(u){ var d=AG_DIRS[u.facing]||AG_DIRS.right; return occ[(u.x+d.dx)+','+(u.y+d.dy)]; }
  sources.forEach(function(S){
    var marked={}, queue=[];
    function add(t){
      if(!t || t.uid===S.uid) return;
      if(marked[t.uid]) return;
      if(given[key(t.uid,S.uid)]) return; /* 目标此前已把标记给过本来源：不再反向付与 */
      marked[t.uid]=1; given[key(S.uid,t.uid)]=1; marks.push({s:S.uid,t:t.uid}); if(t.aegir) queue.push(t);
    }
    var f=frontOf(S); if(f) add(f);
    while(queue.length){ var m=queue.shift(), g=frontOf(m); if(g) add(g); }
  });
  /* 付与来源获得其所有标记目标的基础攻击力与阻挡数 */
  marks.forEach(function(mk){
    var S=units[mk.s], T=units[mk.t]; S.gainAtk+=T.baseAtk; S.gainBlk+=T.baseBlk; S.markN++; T.hitN++;
  });
  /* 标记按付与顺序触发：每个标记造成一次 5000 物理流失；目标首次被击倒后剩余标记取消 */
  var gained=0, deathSeq=0, hitTotal=0;
  marks.forEach(function(mk){
    var T=units[mk.t]; if(T.dead) return;
    T.hp-=5000; hitTotal++;
    if(!T.devoured){ T.devoured=true; T.layer=T.tier; gained+=T.tier; }
    if(T.hp<=0){ T.dead=true; T.deathSeq=++deathSeq; }
  });
  var six=effectiveAegir>=6, aegirDead=units.filter(function(u){return u.aegir&&u.dead;}).sort(function(a,b){return (a.deathSeq||0)-(b.deathSeq||0);});
  if(six) aegirDead.slice(0,3).forEach(function(u){ u.revive=(AG.strat==='band_egir'?'整备区换人':'复活'); });
  var extra=(AG.strat==='band_clementia')?aegirDead.reduce(function(s,u){return s+u.tier;},0):0;
  /* 浊心斯卡蒂鼓舞：按浊心自身攻击力 × 技能系数 固定加算；S2 不作用于自身 */
  var skU = units.filter(function(u){return u.n === '浊心斯卡蒂';})[0];
  var skRatio = AG.skadi === 's2' ? 0.45 : (AG.skadi === 's3' ? 0.80 : 0);
  var skAmt = (skU && skRatio) ? skU.baseAtk * skRatio : 0;
  units.forEach(function(u){
    var buff = (u.aegir && skAmt && !(AG.skadi === 's2' && u.n === '浊心斯卡蒂')) ? skAmt : 0;
    u.skadiBuff = buff;
    u.finalAtk = u.aegir ? u.baseAtk + u.gainAtk + buff : u.baseAtk;
  });
  var strat=AG_STRATS.filter(function(x){return x.id===AG.strat;})[0]||AG_STRATS[0];
  return { units:units, marks:marks, distinctAegir:aegirCount, effectiveAegir:effectiveAegir, hasTiao:hasTiao, activeAegir:activeAegir, gained:gained, finalStacks:egir+gained+extra, extra:extra, hitTotal:hitTotal, fallen:units.filter(function(u){return u.dead;}).length, fallenAegir:aegirDead.length, six:six, strat:strat, skadi:sk, egir:egir, ling:ling, maxPop:maxPop, cols:cols, rows:rows };
}

/* ---- 预设 / 控件 ---- */
function agRenderPresets(){
  $('agPresets').innerHTML=AG_PRESETS.map(function(p,i){ return '<button type="button" class="agpreset" data-agpreset="'+i+'" title="'+cxEsc(p.desc)+'"><span class="agpbadge">'+cxEsc(p.badge)+'</span><b>'+cxEsc(p.n)+'</b></button>'; }).join('');
  if($('agPresetDesc') && !$('agPresetDesc').textContent) $('agPresetDesc').textContent=AG_PRESETS[0].desc;
}
function agRenderControls(){
  var r=agSim();
  var stratOpts=AG_STRATS.map(function(s){ return '<option value="'+s.id+'"'+(AG.strat===s.id?' selected':'')+'>'+cxEsc(s.n)+'</option>'; }).join('');
  var skOpts=[['none','无（浊心未在棋盘 / 不开鼓舞）'],['s2','S2 · 同葬无光之愿 +45%'],['s3','S3 · 潮涌潮枯 +80%']].map(function(o){ return '<option value="'+o[0]+'"'+(AG.skadi===o[0]?' selected':'')+'>'+o[1]+'</option>'; }).join('');
  $('agControls').innerHTML =
    '<div class="agctl"><label for="agPop">人口上限</label><div class="agnum"><button type="button" data-agstep="pop:-1">−</button><input id="agPop" type="number" min="1" max="12" value="'+r.maxPop+'"><button type="button" data-agstep="pop:1">＋</button></div></div>' +
    '<div class="agctl agslider"><label for="agEgirRange">阿戈尔层数 <small>0–999</small></label><input id="agEgirRange" type="range" min="0" max="999" value="'+r.egir+'"><input id="agEgirNum" type="number" min="0" max="999" value="'+r.egir+'"></div>' +
    '<div class="agctl agslider"><label for="agHpRange">全局生命加成 <small>+%</small></label><input id="agHpRange" type="range" min="0" max="155" value="'+Math.max(0,Number(AG.hp)||0)+'"><input id="agHpNum" type="number" min="0" max="155" value="'+Math.max(0,Number(AG.hp)||0)+'"></div>' +
    '<div class="agctl agslider"><label for="agLingRange">灵巧层数 <small>0–999</small></label><input id="agLingRange" type="range" min="0" max="999" value="'+Math.max(0,Number(AG.ling)||0)+'"><input id="agLingNum" type="number" min="0" max="999" value="'+Math.max(0,Number(AG.ling)||0)+'"></div>' +
    '<div class="agctl"><label for="agStrat">开局策略</label><select id="agStrat">'+stratOpts+'</select></div>' +
    '<div class="agctl"><label for="agSkadi">浊心斯卡蒂鼓舞</label><select id="agSkadi">'+skOpts+'</select></div>';
}

/* ---- 干员目录（阿戈尔 / 灵巧 / 高攻鱼粮 / 调和 / 全部干员 + 搜索 + 盟约筛选） ---- */
function agDirList(){
  var q=(AG.q||'').trim(), filt=AG.dirFilter||'全部干员', cov=AG.covFilter||'';
  var list=CX.roster.filter(function(r){
    if(q){ var o=opByName[r.n]; if(!(o&&matchOp(o,q)) && !cxHit([r.n,r.txt,(r.covs||[]).join(' ')],q)) return false; }
    if(cov && (r.covs||[]).indexOf(cov)<0) return false;
    if(filt==='阿戈尔') return (r.covs||[]).indexOf('阿戈尔')>=0;
    if(filt==='灵巧') return (r.covs||[]).indexOf('灵巧')>=0;
    if(filt==='调和') return (r.covs||[]).indexOf('调和')>=0;
    if(filt==='高攻鱼粮') return (r.covs||[]).indexOf('阿戈尔')<0;
    return true;
  });
  if(filt==='高攻鱼粮'){ list=list.slice().sort(function(a,b){ return (Number(agForm(b.n,false).atk)||0)-(Number(agForm(a.n,false).atk)||0); }).slice(0,16); }
  return list;
}
function agRenderDirectory(){
  var sel0=$('agCovFilter'); if(sel0 && sel0.options.length<=1){ D.cov.forEach(function(c){ var o=document.createElement('option'); o.value=c.n; o.textContent=c.n+'（'+c.type+'）'; sel0.appendChild(o); }); }
  var list=agDirList();
  var items=list.map(function(r){
    var onBoard=AG.units.some(function(u){return u.n===r.n;}), pend=AG.pending===r.n;
    return '<button type="button" draggable="true" class="agdcard'+(pend?' pend':'')+(onBoard?' in':'')+'" data-agop="'+cxEsc(r.n)+'" title="'+cxEsc(r.n+' · '+r.g+' 阶 · '+(r.covs||[]).join(' · '))+'">'+iconHTML(r.n,40)+'<span class="agdt"><span class="agdn"><b>'+cxEsc(r.n)+'</b><span>'+agTier(r.n)+'阶</span></span><small>'+cxEsc((r.covs||[]).join(' · '))+'</small></span></button>';
  }).join('');
  $('agRoster').innerHTML=items||'<div class="cxempty">没有匹配的干员</div>';
  $('agDirCount').textContent=list.length+' 名干员';
  $('agDirFilters').querySelectorAll('[data-agfilter]').forEach(function(b){ b.classList.toggle('on',b.getAttribute('data-agfilter')===AG.dirFilter); });
  var sel=$('agCovFilter'); if(sel && sel.value!==(AG.covFilter||'')) sel.value=AG.covFilter||'';
}

/* ---- 选中干员配置 ---- */
function agRenderCfg(){
  var box=$('agCfg'); var idx=AG.sel, u=AG.units[idx];
  if(!u){ box.innerHTML=AG.pending?'<div class="agpendhint">待放置：<b>'+cxEsc(AG.pending)+'</b> → 点棋盘任意空格部署；再点一次目录卡片可取消。</div>':'<div class="cxempty">点目录卡片选干员，再点棋盘格子部署（可直接替换）；拖动目录卡片到棋盘也能放置 / 替换。点棋盘干员可改朝向；<b>Backspace / Delete</b> 移除选中，右键棋盘干员直接移除。</div>'; return; }
  var s=agSim().units.filter(function(x){return x.uid===idx;})[0]||{};
  var op=opByName[u.n]||{}, covs=agRosterCovs(u.n);
  box.innerHTML='<div class="agcfghead">'+iconHTML(u.n,60)+'<div><b>'+cxEsc(u.n)+'</b><div class="cxtags">'+cxPtag((AG_GRADE(u.n))+' 阶','gold')+cxPtag(s.aegir?'阿戈尔':'鱼粮',s.aegir?'acc':'')+cxPtag('坐标 ('+u.x+','+u.y+')')+'</div><div class="cxfoot">'+cxEsc((op.cls||'')+(op.sub?' · '+op.sub:''))+' · '+cxEsc(covs.join(' · '))+'</div></div></div>'+
    '<div class="agstatrow"><div><span>基础攻击</span><b>'+agFmt(s.baseAtk)+'</b></div><div><span>基础生命</span><b>'+agFmt(s.baseHp)+'</b></div><div><span>防御</span><b>'+agFmt(s.baseDef)+'</b></div><div><span>阻挡数</span><b>'+agFmt(s.baseBlk)+'</b></div></div>'+
    '<div class="agfacerow"><span class="cxdim2">朝向</span>'+['right','down','left','up'].map(function(d){ return '<button type="button" class="agbtn agfacebtn'+( (u.facing||'right')===d?' on':'')+'" data-agface="'+d+'">'+AG_DIRS[d].ch+' '+AG_DIRS[d].n+'</button>'; }).join('')+'</div>'+
    '<div class="agcfgactions"><button type="button" class="agbtn'+(u.elite?' on':'')+'" data-agelite="'+(u.elite?'1':'0')+'">精英化：'+(u.elite?'精锐':'普通')+'（点击切换）</button><button type="button" class="agbtn danger" data-agremove="1">移除该干员</button></div>'+(s.aegir?'<div class="cxfoot">吞噬标记 '+s.markN+' 个 · 继承攻击 +'+agFmt(s.gainAtk)+' · 继承阻挡 +'+agFmt(s.gainBlk)+(s.revive?' · '+s.revive:'')+'</div>':'');
}
function AG_GRADE(n){ var r=CX.roster.filter(function(x){return x.n===n;})[0]; return r?r.g:'?'; }

/* ---- 2D 棋盘 ---- */
function agRenderBoard(){
  var r=agSim(), box=$('agBoard'), map=agGetMap(), cols=map?9:r.cols, rows=map?4:r.rows;
  box.style.setProperty('--cols',cols);
  var occ={}; r.units.forEach(function(u){occ[u.x+','+u.y]=u;});
  var devBox=$('agDevices');
  if(devBox){ if(map && map.devices){ devBox.hidden=false; devBox.style.setProperty('--cols',9); devBox.innerHTML=map.devices.split('').map(function(ch){ var t=AG_TERRAIN[ch]; return '<div class="agdev'+(t&&t.label?' on':'')+'" title="'+(t?cxEsc(t.label):'')+'">'+(t&&t.mark?t.mark:'')+(t&&t.label?'<span>'+cxEsc(t.label)+'</span>':'')+'</div>'; }).join(''); } else { devBox.hidden=true; devBox.innerHTML=''; } }
  var h='';
  for(var y=0;y<rows;y++){ for(var x=0;x<cols;x++){
    var u=occ[x+','+y], t=map?(AG_TERRAIN[(map.tiles[y]||'').charAt(x)]||AG_TERRAIN['-']):{kind:'ground',label:'地面',short:'',deployable:true};
    var tc=' t-'+t.kind+(t.elevated?' t-elev':'');
    if(!u){ h+='<div class="agcell'+tc+(AG.pending?' can':'')+'" data-agcell="'+x+','+y+'" role="gridcell" title="'+cxEsc((t.label||'')+(t.deployable?(t.elevated?'（仅远程可部署）':'（可部署）'):'（不可部署）'))+'"><span class="agcoord">'+x+','+y+'</span><span class="agterr">'+cxEsc(t.short||'')+'</span>'+(t.mark?'<span class="agtmark">'+t.mark+'</span>':'')+(AG.pending?'<span class="agcellplus">＋</span>':'')+'</div>'; continue; }
    var dir=AG_DIRS[u.facing]||AG_DIRS.right;
    h+='<div class="agcell occ'+tc+(u.aegir?' aeg':'')+(u.dead?' dead':'')+(u.devoured?' victim':'')+(AG.sel===u.uid?' sel':'')+'" draggable="true" data-agcell="'+x+','+y+'" role="gridcell" title="'+cxEsc(u.n+' · '+dir.n+(u.aegir?' · 阿戈尔':' · 鱼粮')+(t.label?' · '+t.label:''))+'">'+iconHTML(u.n,44)+'<b class="agcellnm">'+cxEsc(u.n)+'</b><span class="agdir">'+dir.ch+'</span>'+(u.elite?'<span class="agcelite">精</span>':'')+(u.layer?'<span class="aglayertag">被吞 +'+u.layer+' 层</span>':'')+(u.dead?'<span class="agdeadtag">'+(u.revive||'倒下')+'</span>':'')+'</div>';
  }}
  box.innerHTML=h;
  var mb=$('agMapBtn'); if(mb) mb.textContent=map?('地图：'+map.name):('地图：空白 '+AG.cols+'×'+AG.rows);
  $('agBoardCount').textContent='在场 '+r.units.length+' / '+r.maxPop+' 人 · 棋盘 '+cols+'×'+rows;
  var bySource={}; r.marks.forEach(function(mk){ (bySource[mk.s]=bySource[mk.s]||[]).push(mk.t); });
  var ml=Object.keys(bySource).map(function(sid){ var S=r.units[Number(sid)]; var names=bySource[sid].map(function(tid){return r.units[tid].n;}).join('、'); return '<span class="agmark"><b>'+cxEsc(S.n)+'</b> → '+cxEsc(names)+'</span>'; }).join('');
  $('agBoardInfo').innerHTML=(ml?'<div class="agmarklist"><span class="cxdim2">吞噬标记（付与顺序）：</span>'+ml+'</div>':'<div class="cxfoot">当前没有吞噬标记：需要有阿戈尔干员，且其身前一格（按朝向）有干员。</div>');
}
function agRenderMapModal(){
  var box=$('agMapGrid'); if(!box) return; var cur=(AG.mapId||'').replace(/-mirror$/,'');
  box.innerHTML=AG_RAW_MAPS.map(function(m){
    var c={}; m.tiles.join('').split('').forEach(function(ch){ var k=(AG_TERRAIN[ch]||{}).kind||'void'; c[k]=(c[k]||0)+1; });
    return '<button type="button" class="agmapcard'+(cur===m.id?' on':'')+'" data-agmap="'+m.id+'">'+agMiniMapHTML(m.id,false)+'<b>'+cxEsc(m.name)+'</b><small>9 × 4 · 地面 '+(c.ground||0)+' · 高台 '+(c.high||0)+' · 围栏 '+(c.fence||0)+' · 特殊 '+(c.special||0)+' · 障碍 '+(c.obstacle||0)+(m.devices?' · 装置':'')+'</small></button>';
  }).join('');
}
/* ---- 结果 ---- */
function agRenderOut(){
  var r=agSim();
  var sixTxt = !r.activeAegir ? '未达到 3 名阿戈尔（含调和 +1）：不会触发吞噬' : (r.six ? (AG.strat==='band_egir'?'6 阿戈尔：前 3 名首次被击倒改为整备区换人':'6 阿戈尔：前 3 名首次被击倒立刻复活') : '已激活：可触发吞噬；未达到 6 名（复活阈值）');
  var skShow = r.units.filter(function(u){return u.skadiBuff>0;})[0];
  var kpis=[
    ['预计最终层数',r.finalStacks,'初始 '+r.egir+' + 吞噬 '+r.gained+(r.extra?' + 牺牲 '+r.extra:'')],
    ['本回合吞噬叠层','+'+r.gained,'被吞噬目标等阶之和（每个目标只算一次）'],
    ['阿戈尔人数',r.effectiveAegir+' / 6','原生不同阿戈尔 '+r.distinctAegir+(r.hasTiao?' + 调和 1':'')+'（激活门槛 3）'],
    ['吞噬标记 / 命中',r.marks.length+' / '+r.hitTotal,'付与标记数 / 实际触发的 5000 伤害次数'],
    ['浊心斯卡蒂鼓舞',r.skadi?'+'+r.skadi+'%':'—',r.skadi?(skShow?'每名受益阿戈尔 +'+agFmt(skShow.skadiBuff)+' 攻（按浊心自身攻击力 × '+r.skadi+'%）':'未生效（浊心不在棋盘或未开启）'):'未生效（浊心不在棋盘或未开启）'],
    ['阵亡预演',r.fallen+' 名','阿戈尔阵亡 '+r.fallenAegir+' 名'+(r.strat.id==='band_clementia'?' · 崇高牺牲额外 +'+r.extra+' 层':'')]
  ];
  var h='<div class="agkpis">'+kpis.map(function(k){return '<div class="agkpi"><span>'+k[0]+'</span><b>'+k[1]+'</b><small>'+k[2]+'</small></div>';}).join('')+'</div>';
  h+='<div class="agtablewrap"><table class="agtable"><thead><tr><th>干员</th><th>位置 / 朝向</th><th>定位</th><th>阶</th><th>基础攻</th><th>吞噬加攻</th><th>最终攻</th><th>阻挡</th><th>给层</th><th>标记</th><th>生命 / 结果</th></tr></thead><tbody>';
  r.units.slice().sort(function(a,b){return a.x-b.x || a.y-b.y;}).forEach(function(u){
    var res=u.devoured?(u.dead?(u.revive?'<b class="agplus">'+u.revive+'</b>':'<b class="agdie">倒下</b>'):'存活'):'—';
    h+='<tr class="'+(u.aegir?'isaeg':'')+'"><td><span class="agtn">'+iconHTML(u.n,26)+'<b>'+cxEsc(u.n)+'</b></span></td><td>('+u.x+','+u.y+') '+AG_DIRS[u.facing].ch+'</td><td>'+(u.aegir?'阿戈尔':'鱼粮')+'</td><td>'+u.tier+'</td><td>'+agFmt(u.baseAtk)+'</td><td>'+(u.aegir?'+'+agFmt(u.gainAtk):'—')+'</td><td>'+(u.aegir?agFmt(u.finalAtk):agFmt(u.baseAtk))+'</td><td>'+(u.aegir?agFmt(u.baseBlk)+' +'+agFmt(u.gainBlk):agFmt(u.baseBlk))+'</td><td>'+(u.layer?'<b class="agplus">+'+u.layer+'</b>':'—')+'</td><td>'+(u.hitN||'—')+'</td><td>'+agFmt(u.hp)+' / '+res+'</td></tr>';
  });
  h+='</tbody></table></div>';
  h+='<div class="agstrat"><b>开局策略：'+cxEsc(r.strat.n)+'</b><p>'+cxEsc(r.strat.desc)+'</p></div>';
  h+='<div class="cxhint">预演口径（PRTS 盟约记录）：阿戈尔按「更靠左和更靠上」顺序发起标记；对身前一格付与标记，并沿「已被自己标记的阿戈尔」继续向其身前一格传播（不向自身 / 已标记过 / 已反向标记自己的单位付与）。每个标记令目标承受一次 5000 点物理流失；每个被吞噬目标只叠一次自身等阶；被击倒后剩余标记取消。6 阿戈尔复活 / 换人、崇高牺牲只做触发和阵亡层数提示，不模拟复活后的二次吞噬、技能轴与敌方 DPS。实际以游戏内为准。</div>';
  $('agOut').innerHTML=h;
}
function renderAegir(){ agRenderPresets(); agRenderControls(); agRenderDirectory(); agRenderCfg(); agRenderBoard(); agRenderOut(); save(); }

/* ---- 交互 ---- */
function agFindUnitAt(x,y){ return AG.units.findIndex(function(u){return u.x===x&&u.y===y;}); }
function agPlace(name,x,y){
  var why0=agWhyCannot(name,x,y); if(why0){ alert(why0); return; }
  var maxPop=Math.max(1,Math.min(12,Number(AG.pop)||8));
  if(agFindUnitAt(x,y)>=0){ AG.pending=name; alert('这个格子已有干员，请点空格或先把原干员移走。'); return; }
  if(AG.units.length>=maxPop){ alert('人口上限已满（'+maxPop+'），请先移除干员。'); return; }
  var exist=AG.units.findIndex(function(u){return u.n===name;});
  if(exist>=0){ var eu=AG.units[exist]; eu.x=x; eu.y=y; AG.sel=exist; AG.pending=null; agSave(); renderAegir(); return; }
  AG.units.push({n:name,x:x,y:y,facing:AG.lastFacing||'right',elite:false});
  AG.sel=AG.units.length-1; AG.pending=null; agSave(); renderAegir();
}
function agDropOp(name,x,y){
  var why=agWhyCannot(name,x,y); if(why){ alert(why); return; }
  var maxPop=Math.max(1,Math.min(12,Number(AG.pop)||8));
  var occ=agFindUnitAt(x,y), exist=AG.units.findIndex(function(u){return u.n===name;});
  if(exist>=0){
    var eu=AG.units[exist];
    if(occ>=0 && occ!==exist){ var ou=AG.units[occ], ox=ou.x, oy=ou.y; if(!agCanPlace(ou.n,eu.x,eu.y)){ alert(ou.n+' 无法换到该格：'+agWhyCannot(ou.n,eu.x,eu.y)); return; } ou.x=eu.x; ou.y=eu.y; eu.x=x; eu.y=y; }
    else { eu.x=x; eu.y=y; }
    AG.sel=exist; AG.pending=null; agSave(); renderAegir(); return;
  }
  if(occ>=0){ var old=AG.units[occ]; old.n=name; old.elite=false; AG.sel=occ; }
  else { if(AG.units.length>=maxPop){ alert('人口上限已满（'+maxPop+'），请先移除干员或提高人口上限。'); return; } AG.units.push({n:name,x:x,y:y,facing:AG.lastFacing||'right',elite:false}); AG.sel=AG.units.length-1; }
  AG.pending=null; agSave(); renderAegir();
}
document.addEventListener('dragstart',function(ev){
  var d=ev.target.closest?ev.target.closest('#viewAegir .agdcard'):null;
  if(d){ ev.dataTransfer.setData('text/plain','agop:'+d.getAttribute('data-agop')); ev.dataTransfer.effectAllowed='copyMove'; return; }
  var c=ev.target.closest?ev.target.closest('#viewAegir .agcell.occ'):null;
  if(c){ var xy=c.getAttribute('data-agcell').split(','); var idx=agFindUnitAt(Number(xy[0]),Number(xy[1])); if(idx>=0){ ev.dataTransfer.setData('text/plain','agmove:'+idx); ev.dataTransfer.effectAllowed='copyMove'; } }
});
document.addEventListener('dragover',function(ev){
  var tr=ev.target.closest?ev.target.closest('#viewAegir #agTrash'):null; if(tr){ ev.preventDefault(); try{ev.dataTransfer.dropEffect='move';}catch(e){} document.querySelectorAll('#viewAegir .agcell.dragover').forEach(function(x){x.classList.remove('dragover');}); tr.classList.add('over'); return; }
  var c=ev.target.closest?ev.target.closest('#viewAegir .agcell'):null; if(!c) return;
  ev.preventDefault(); try{ ev.dataTransfer.dropEffect='move'; }catch(e){} var tz=$('agTrash'); if(tz) tz.classList.remove('over');
  document.querySelectorAll('#viewAegir .agcell.dragover').forEach(function(x){ if(x!==c) x.classList.remove('dragover'); });
  c.classList.add('dragover');
});
document.addEventListener('dragleave',function(ev){ var tr=ev.target.closest?ev.target.closest('#viewAegir #agTrash'):null; if(tr){ tr.classList.remove('over'); return; } var c=ev.target.closest?ev.target.closest('#viewAegir .agcell'):null; if(c) c.classList.remove('dragover'); });
document.addEventListener('dragend',function(){ document.querySelectorAll('#viewAegir .agcell.dragover').forEach(function(x){x.classList.remove('dragover');}); var tz=$('agTrash'); if(tz) tz.classList.remove('over'); });
document.addEventListener('drop',function(ev){
  var tr=ev.target.closest?ev.target.closest('#viewAegir #agTrash'):null; if(tr){ ev.preventDefault(); tr.classList.remove('over'); var td=ev.dataTransfer.getData('text/plain')||''; if(td.indexOf('agmove:')===0){ var ti=Number(td.slice(7)); if(AG.units[ti]){ AG.units.splice(ti,1); AG.sel=-1; AG.pending=null; agSave(); renderAegir(); } } return; }
  var c=ev.target.closest?ev.target.closest('#viewAegir .agcell'):null; if(!c) return; ev.preventDefault();
  document.querySelectorAll('#viewAegir .agcell.dragover').forEach(function(x){x.classList.remove('dragover');});
  var data=ev.dataTransfer.getData('text/plain')||'', xy=c.getAttribute('data-agcell').split(','), x=Number(xy[0]), y=Number(xy[1]);
  if(data.indexOf('agop:')===0){ agDropOp(data.slice(5),x,y); }
  else if(data.indexOf('agmove:')===0){
    var idx=Number(data.slice(7)), u=AG.units[idx]; if(!u) return; var occ=agFindUnitAt(x,y);
    if(occ===idx) return;
    var why=agWhyCannot(u.n,x,y); if(why){ alert(why); return; }
    if(occ>=0){ var ou=AG.units[occ], ox=ou.x, oy=ou.y; if(!agCanPlace(ou.n,u.x,u.y)){ alert(ou.n+' 无法换到该格：'+agWhyCannot(ou.n,u.x,u.y)); return; } ou.x=u.x; ou.y=u.y; u.x=x; u.y=y; } else { u.x=x; u.y=y; }
    AG.sel=idx; agSave(); renderAegir();
  }
});
document.addEventListener('contextmenu',function(ev){
  var c=ev.target.closest?ev.target.closest('#viewAegir .agcell.occ'):null; if(!c) return;
  ev.preventDefault(); var xy=c.getAttribute('data-agcell').split(','), idx=agFindUnitAt(Number(xy[0]),Number(xy[1]));
  if(idx>=0){ AG.units.splice(idx,1); AG.sel=-1; AG.pending=null; agSave(); renderAegir(); }
});
document.addEventListener('keydown',function(ev){
  var agv=$('viewAegir'); if(!agv || agv.hidden) return;
  var tag=(ev.target.tagName||'').toLowerCase(); if(tag==='input'||tag==='textarea'||tag==='select'||ev.target.isContentEditable) return;
  var k=ev.key;
  if(k==='Backspace'||k==='Delete'){
    if(AG.sel>=0 && AG.units[AG.sel]){ ev.preventDefault(); AG.units.splice(AG.sel,1); AG.sel=-1; agSave(); renderAegir(); }
    else if(AG.pending){ ev.preventDefault(); AG.pending=null; agSave(); renderAegir(); }
  } else if(k==='Escape'){
    if(AG.pending || AG.sel>=0){ ev.preventDefault(); AG.pending=null; AG.sel=-1; agSave(); renderAegir(); }
  }
});
document.addEventListener('click',function(ev){
  var t=ev.target.closest?ev.target.closest('#viewAegir [data-agpreset]'):null;
  if(t){ var p=AG_PRESETS[Number(t.getAttribute('data-agpreset'))]; if(p){ var d=agDefault(); AG=Object.assign(d,JSON.parse(JSON.stringify(p.s))); AG.units=p.s.units.map(function(u){return Object.assign({elite:false},u);}); AG.cols=p.cols; AG.rows=p.rows; AG.mapId=''; AG.pop=Math.max(8,p.s.units.length); AG.sel=-1; AG.pending=null; $('agPresetDesc').textContent=p.desc; agSave(); renderAegir(); } return; }
  var mb=ev.target.closest?ev.target.closest('#viewAegir #agMapBtn'):null;
  if(mb){ var mm=$('agMapModal'); if(mm){ agRenderMapModal(); mm.hidden=false; } return; }
  var mc=ev.target.closest?ev.target.closest('#viewAegir [data-agmapclose]'):null;
  if(mc){ var mm2=$('agMapModal'); if(mm2) mm2.hidden=true; return; }
  var mp=ev.target.closest?ev.target.closest('#viewAegir [data-agmap]'):null;
  if(mp){ AG.mapId=mp.getAttribute('data-agmap'); AG.cols=9; AG.rows=4; AG.units=AG.units.filter(function(u){return agCanPlace(u.n,u.x,u.y);}); AG.sel=-1; AG.pending=null; var mm3=$('agMapModal'); if(mm3) mm3.hidden=true; agSave(); renderAegir(); return; }
  var bk=ev.target.closest?ev.target.closest('#viewAegir [data-agblank]'):null;
  if(bk){ var bp=bk.getAttribute('data-agblank').split('x'); AG.mapId=''; AG.cols=Number(bp[0]); AG.rows=Number(bp[1]); AG.units=AG.units.filter(function(u){return u.x<AG.cols&&u.y<AG.rows;}); AG.sel=-1; var mm4=$('agMapModal'); if(mm4) mm4.hidden=true; agSave(); renderAegir(); return; }
  var mir=ev.target.closest?ev.target.closest('#viewAegir [data-agmirror]'):null;
  if(mir){ if(AG.mapId){ var base=AG.mapId.replace(/-mirror$/,''); AG.mapId=/-mirror$/.test(AG.mapId)?base:base+'-mirror'; } AG.units.forEach(function(u){ u.x=AG.cols-1-u.x; if(u.facing==='left') u.facing='right'; else if(u.facing==='right') u.facing='left'; }); AG.units=AG.units.filter(function(u){return agCanPlace(u.n,u.x,u.y);}); AG.pending=null; AG.sel=-1; agSave(); renderAegir(); return; }
  var flt=ev.target.closest?ev.target.closest('#viewAegir [data-agfilter]'):null;
  if(flt){ AG.dirFilter=flt.getAttribute('data-agfilter'); AG.pending=null; agSave(); agRenderDirectory(); agRenderCfg(); return; }
  var op=ev.target.closest?ev.target.closest('#viewAegir [data-agop]'):null;
  if(op){ var nm=op.getAttribute('data-agop'), idx=AG.units.findIndex(function(u){return u.n===nm;}); if(idx>=0){ AG.sel=idx; AG.pending=null; } else { AG.pending=(AG.pending===nm?null:nm); AG.sel=-1; } agSave(); agRenderDirectory(); agRenderCfg(); agRenderBoard(); return; }
  var xbtn=ev.target.closest?ev.target.closest('#viewAegir [data-agremovecell]'):null;
  if(xbtn){ ev.stopPropagation(); if(AG.sel>=0){ AG.units.splice(AG.sel,1); AG.sel=-1; agSave(); renderAegir(); } return; }
  var cell=ev.target.closest?ev.target.closest('#viewAegir .agcell'):null;
  if(cell){ var xy=cell.getAttribute('data-agcell').split(','), x=Number(xy[0]), y=Number(xy[1]), occ=agFindUnitAt(x,y); if(AG.pending){ agDropOp(AG.pending,x,y); return; } if(occ>=0){ AG.sel=occ; agSave(); agRenderCfg(); agRenderBoard(); } return; }
  var st=ev.target.closest?ev.target.closest('#viewAegir [data-agstep]'):null;
  if(st){ var pr=st.getAttribute('data-agstep').split(':'), cur=Math.max(1,Math.min(12,Number(AG.pop)||8))+Number(pr[1]); cur=Math.max(1,Math.min(12,cur)); if(AG.units.length>cur){ AG.units=AG.units.slice(0,cur); AG.sel=Math.min(AG.sel,AG.units.length-1); } AG.pop=cur; $('agPop').value=cur; agSave(); agRenderBoard(); agRenderCfg(); agRenderOut(); return; }
  var face=ev.target.closest?ev.target.closest('#viewAegir [data-agface]'):null;
  if(face){ var u=AG.units[AG.sel]; if(u){ u.facing=face.getAttribute('data-agface'); AG.lastFacing=u.facing; agSave(); renderAegir(); } return; }
  var el=ev.target.closest?ev.target.closest('#viewAegir [data-agelite]'):null;
  if(el){ var u2=AG.units[AG.sel]; if(u2){ u2.elite=!u2.elite; agSave(); renderAegir(); } return; }
  var rm=ev.target.closest?ev.target.closest('#viewAegir [data-agremove]'):null;
  if(rm){ if(AG.sel>=0){ AG.units.splice(AG.sel,1); AG.sel=-1; agSave(); renderAegir(); } return; }
  var cl=ev.target.closest?ev.target.closest('#viewAegir [data-agclearb]'):null;
  if(cl){ AG.units=[]; AG.sel=-1; AG.pending=null; agSave(); renderAegir(); return; }
});
document.addEventListener('input',function(ev){
  var id=ev.target&&ev.target.id; if(!id) return;
  if(id==='agSearch'){ AG.q=ev.target.value; agRenderDirectory(); return; }
  var map={agEgirRange:'egir',agEgirNum:'egir',agHpRange:'hp',agHpNum:'hp',agLingRange:'ling',agLingNum:'ling',agPop:'pop'};
  if(map[id]){ var v=Number(ev.target.value); if(!isFinite(v)) return; var k=map[id]; v=Math.max(0,Math.round(v)); if(k==='pop') v=Math.max(1,Math.min(12,v)); else if(k==='hp') v=Math.min(155,v); else v=Math.min(999,v); AG[k]=v; if(k==='pop'&&AG.units.length>v){ AG.units=AG.units.slice(0,v); AG.sel=Math.min(AG.sel,AG.units.length-1); } var pairs={egir:['agEgirRange','agEgirNum'],hp:['agHpRange','agHpNum'],ling:['agLingRange','agLingNum'],pop:['agPop']}; (pairs[k]||[]).forEach(function(id2){ var e2=$(id2); if(e2&&e2!==ev.target) e2.value=v; }); agSave(); agRenderBoard(); agRenderCfg(); agRenderOut(); return; }
});
document.addEventListener('change',function(ev){
  var id=ev.target&&ev.target.id; if(!id) return;
  if(id==='agStrat'){ AG.strat=ev.target.value; agSave(); renderAegir(); }
  else if(id==='agSkadi'){ AG.skadi=ev.target.value; agSave(); renderAegir(); }
  else if(id==='agCovFilter'){ AG.covFilter=ev.target.value; agSave(); agRenderDirectory(); }
  else if(id==='agBoardSize'){ var pr=ev.target.value.split('x'); AG.cols=Number(pr[0]); AG.rows=Number(pr[1]); AG.units=AG.units.filter(function(u){return u.x<AG.cols&&u.y<AG.rows;}); AG.sel=-1; agSave(); renderAegir(); }
});
