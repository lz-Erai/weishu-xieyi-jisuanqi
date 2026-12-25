var STACK = JSON.parse(document.getElementById('STACK').textContent);
var RULES = JSON.parse(document.getElementById('RULES').textContent);
var RN = {}, STACKN = {};
RULES.forEach(function (r) { RN[r.n] = r; });
STACK.forEach(function (x) { STACKN[x.n] = x; });

var GRID = 9, CELLS = GRID * GRID;
var ST_GRADE = { 'Ⅰ': 1, 'Ⅱ': 2, 'Ⅲ': 3, 'Ⅳ': 4, 'Ⅴ': 5, 'Ⅵ': 6 };
var ACT = JSON.parse(document.getElementById('ACT').textContent);
var COVEQ = JSON.parse(document.getElementById('COVEQ').textContent);
var EQST = JSON.parse(document.getElementById('EQST').textContent);
var EQLIST = JSON.parse(document.getElementById('EQLIST').textContent);
var STAGES = ['自由布阵 9×9', '战场 01', '战场 02', '战场 03', '战场 04', '战场 05', '战场 06',
              '战场 09', '战场 10', '战场 11', '战场 12', '战场 07', '战场 08'];

function colOf(i){ return i % GRID; }
function rowOf(i){ return Math.floor(i / GRID); }
function labelOf(i){ return String.fromCharCode(65 + colOf(i)) + (rowOf(i) + 1); }

function stackState(){
  if (!Array.isArray(S.board) || S.board.length !== CELLS) {
    var old = Array.isArray(S.board) ? S.board : [];
    S.board = [];
    for (var i = 0; i < CELLS; i++) {
      var o = old[i] && old[i].op && (STACKN[old[i].op] || RN[old[i].op]) ? old[i] : null;
      S.board.push(o ? { op: o.op, elite: o.elite ? 1 : 0, facing: o.facing || 'right', job: o.job || '', eq1: o.eq1 || '', eq2: o.eq2 || '', t1: o.t1 || 'base', t2: o.t2 || 'base', kills: o.kills || 1, deploys: o.deploys || 1 }
                     : null);
    }
  }
  if (typeof S.stackTurns !== 'number') S.stackTurns = 1;
  if (typeof S.stShopLv !== 'number') S.stShopLv = 3;
  if (typeof S.sel !== 'number') S.sel = -1;
  if (!S.stage) S.stage = STAGES[0];
  return S.board;
}
/* ===== 叠层计算器 · 战场地图（与阿戈尔计算器共用 AG_RAW_MAPS / AG_TERRAIN） ===== */
function stMap(){
  if(!S.stage || S.stage.indexOf('自由布阵')===0) return null;
  for(var i=0;i<AG_RAW_MAPS.length;i++){ if(AG_RAW_MAPS[i].name===S.stage) return AG_RAW_MAPS[i]; }
  return null;
}
function stWhy(i,name){
  var m=stMap(); if(!m) return '';
  var x=colOf(i), y=rowOf(i);
  if(y>=4) return '该格在当前战场地图之外';
  var t=AG_TERRAIN[(m.tiles[y]||'').charAt(x)]||AG_TERRAIN['-'];
  if(!t.deployable) return '该格为'+t.label+'，不可部署';
  if(t.elevated && agIsMelee(name)) return '该格为高台，近战干员无法部署（仅远程可上高台）';
  return '';
}
function stAllowed(i,name){ return !stWhy(i,name); }
function stSetStage(stage){
  S.stage=stage; var board=stackState(), m=stMap(), removed=0;
  if(m){ for(var i=0;i<CELLS;i++){ if(board[i] && (!stAllowed(i,board[i].op))){ board[i]=null; removed++; } } }
  if(S.sel>=0 && !board[S.sel]) S.sel=-1;
  save(); renderStack(); return removed;
}
function stRenderMapModal(){
  var box=$('stMapGrid'); if(!box) return; var cur=stMap()?stMap().id:'';
  var blank='<button type="button" class="agmapcard'+(cur===''?' on':'')+'" data-stmap="">'+agMiniMapHTML('01',false).replace('agmini','agmini stblankmini')+'<b>自由布阵 9×9</b><small>保留原本的 9×9 空白棋盘 · 全 81 格可部署</small></button>';
  box.innerHTML=blank+AG_RAW_MAPS.map(function(m){
    var c={}; m.tiles.join('').split('').forEach(function(ch){ var k=(AG_TERRAIN[ch]||{}).kind||'void'; c[k]=(c[k]||0)+1; });
    return '<button type="button" class="agmapcard'+(cur===m.id?' on':'')+'" data-stmap="'+m.id+'">'+agMiniMapHTML(m.id,false)+'<b>'+cxEsc(m.name)+'</b><small>9 × 4 · 地面 '+(c.ground||0)+' · 高台 '+(c.high||0)+' · 围栏 '+(c.fence||0)+' · 特殊 '+(c.special||0)+' · 障碍 '+(c.obstacle||0)+(m.devices?' · 装置':'')+'</small></button>';
  }).join('');
}

function covsOf(cell){
  if (!cell || !cell.op) return [];
  var r = RN[cell.op], st = STACKN[cell.op];
  var list = (r && r.covs0 ? r.covs0.slice() : (st ? [st.cov] : []));
  if (cell.job && list.indexOf(cell.job) < 0) list.push(cell.job);
  if (cell.elite && list.indexOf('绝技') < 0) list.push('绝技');
  return list;
}

function stepIdx(i, facing, forward){
  var d = 1;
  if (!forward) d = -1;
  if (facing === 'left')  { var c = colOf(i) - d; return (c < 0 || c >= GRID) ? -1 : rowOf(i) * GRID + c; }
  if (facing === 'right') { var c2 = colOf(i) + d; return (c2 < 0 || c2 >= GRID) ? -1 : rowOf(i) * GRID + c2; }
  if (facing === 'up')    { var r = rowOf(i) - d; return (r < 0 || r >= GRID) ? -1 : r * GRID + colOf(i); }
  var r2 = rowOf(i) + d;   return (r2 < 0 || r2 >= GRID) ? -1 : r2 * GRID + colOf(i);
}
function frontIdx(i, facing){ return stepIdx(i, facing, true); }
function near8(i){
  var out = [i], r0 = rowOf(i), c0 = colOf(i);
  for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    var r = r0 + dr, c = c0 + dc;
    if (r >= 0 && r < GRID && c >= 0 && c < GRID) out.push(r * GRID + c);
  }
  return out;
}

function covCounts(){
  var board = stackState(), cnt = {}, names = {};
  board.forEach(function (c) {
    if (!c || !c.op) return;
    covsOf(c).forEach(function (k) {
      names[k] = names[k] || {};
      names[k][c.op] = 1;
    });
  });
  Object.keys(names).forEach(function (k) { cnt[k] = Object.keys(names[k]).length; });
  return cnt;
}

function litMap(){
  var cnt = covCounts(), lit = {};
  var he = (cnt['调和'] || 0) >= (ACT['调和'] || 1);   /* 调和给核心盟约 +1 人 */
  COV.forEach(function (c) {
    var need = ACT[c.n] || 3;
    var have = cnt[c.n] || 0;
    if (c.n === '绝技') have = stackState().filter(function(x){ return x && x.op && x.elite; }).length; /* 精锐均可激活，同名复数也计数 */
    if (he && c.type === '核心') have += 1;
    lit[c.n] = have >= need;
  });
  return lit;
}

function stackCalc(){
  var board = stackState(), lit = litMap();
  var covCnt = covCounts();
  var invMult = lit['投资人'] ? ((Number(S.stTouziL) || 0) >= 100 ? 3 : 2) : 1;   /* 投资人：获得时特质触发 2 次 / 初始层数≥100 后 3 次 */
  var tot = {}, detail = [], turns = Math.max(1, Math.min(20, S.stackTurns || 1));
  COV.forEach(function (c) { tot[c.n] = 0; });

  function row(i){ return rowOf(i); }
  function gain(cv, v, ignoreLit, meta){
    if (!cv || NO_LAYER[cv]) return;   /* 协防干员 / 调和 / 绝技 / 独行 / 投资人没有层数，只参与激活或受益 */
    if (!ignoreLit && !lit[cv]) return;
    tot[cv] = (tot[cv] || 0) + v;
    if (meta) detail.push({ cov: cv, v: v, src: meta.src, kind: meta.kind, per: meta.per,
                            trig: meta.trig, amy: meta.amy, phase: meta.phase });
  }

  /* 干员当前售出价格：基准 1；铸铁 2/4、温蒂 3/6；海沫每个休整期结束 +1/+2（上限 4/8 售价） */
  function salePriceOf(u, roundIdx){
    if (!u || !u.op) return 0;
    var over = (u.saleBase !== undefined && u.saleBase !== null && u.saleBase !== '' && isFinite(Number(u.saleBase))) ? Math.max(0, Math.floor(Number(u.saleBase))) : null;
    var base = over !== null ? over : (u.op === '铸铁' ? (u.elite ? 4 : 2) : (u.op === '温蒂' ? (u.elite ? 6 : 3) : 1));
    if (u.op === '海沫') { var grow = u.elite ? 2 : 1; return Math.min((over !== null ? over : 1) + (u.elite ? 7 : 3), base + grow * (roundIdx - 1)); }
    if (u.op === '宴') { var grow2 = u.elite ? 2 : 1; return Math.min((over !== null ? over : 1) + (u.elite ? 5 : 2), base + grow2 * (roundIdx - 1)); }
    return base;
  }
  /* ---- 1. 收集「宿主特质」：自身 + 被授予的 ---- */
  var host = board.map(function () { return []; });
  var granters = [];

  board.forEach(function (cell, i) {
    if (!cell || !cell.op) return;
    var r = RN[cell.op];
    if (!r || r.kind === 'capBoost') return;
    if (cell.op === '铃兰') {
      /* 铃兰：进入休整期时触发身前一格（精锐两格）其他干员的「获得时」特质，相当于再触发一次 */
      var lnCur = i, lnLim = cell.elite ? 2 : 1;
      for (var lnD = 1; lnD <= lnLim; lnD++) {
        lnCur = stepIdx(lnCur, cell.facing, true);
        if (lnCur < 0 || !board[lnCur] || !board[lnCur].op) break;
        var lnTarget = board[lnCur]; if (lnTarget.op === '铃兰') continue;
        var lnR = RN[lnTarget.op]; if (!lnR) continue;
        (lnR.effects || []).forEach(function (fe) {
          if (fe.phase === 'gain' || (fe.trig && fe.trig.indexOf('获得时') >= 0)) host[lnCur].push({ e: fe, src: lnCur, granted: false, merged: 1, extraFrom: '铃兰' });
        });
      }
    }
    if (cell.op === '荒芜拉普兰德' && cell.elite) {
      /* 精锐：使所有【叙拉古】干员获得「每击倒一名敌人 +4 层叙拉古，每场战斗至多 +40」 */
      var lpEff = (RN[cell.op].effects || []).filter(function (x) { return x.tk === 'kill' && (x.onlyCov || []).indexOf('叙拉古') >= 0; })[0];
      if (lpEff) board.forEach(function (c2, j) {
        if (j === i || !c2 || !c2.op) return;
        if (covsOf(c2).indexOf('叙拉古') < 0) return;
        var m = Object.assign({}, lpEff); m.nv = 4; m.ev = 4; m.nc = 40; m.ec = 40;
        host[j].push({ e: m, src: i, granted: true, srcElite: true, merged: 1, fromLappland: true });
      });
    }
    if (cell.op === '塞雷娅') {
      /* 塞雷娅：复制身前一格干员的「休整期结束时」特质（数值按被复制者当前普通/精锐；不递归复制） */
      var fs = stepIdx(i, cell.facing, true);
      if (fs >= 0 && board[fs] && board[fs].op && board[fs].op !== '塞雷娅' && RN[board[fs].op]) {
        (RN[board[fs].op].effects || []).forEach(function (fe) {
          if (fe.trig && fe.trig.indexOf('休整期结束时') >= 0 && fe.kind !== 'grantFront' && fe.kind !== 'grantBehind' && fe.kind !== 'buffFront') {
            host[i].push({ e: fe, src: i, granted: true, srcElite: !!board[fs].elite, merged: 1, copiedFrom: board[fs].op });
          }
        });
      }
      return;
    }
    (r.effects || []).forEach(function (e) {
      if (e.kind === 'grantFront' || e.kind === 'grantBehind') {
        granters.push({ from: i, cell: cell, e: e, dir: e.kind === 'grantFront' ? 1 : -1 });
      } else if (e.kind === 'buffFront') {
        granters.push({ from: i, cell: cell, e: e, buff: true });
      } else {
        host[i].push({ e: e, src: i, granted: false });
      }
    });
  });

  /* ---- 2. 授予型：把效果挂到目标干员身上 ----
     华法琳同品质 bug：同品质多只只把「每次层数」相加，上限仍按单只；
     不同品质（基础 / 进阶）才各自生效。 */
  var gr = [];
  granters.forEach(function (g) {
    if (g.buff) return;
    var j = stepIdx(g.from, g.cell.facing, g.dir > 0);
    if (j < 0 || !board[j] || !board[j].op) return;
    gr.push({ j: j, g: g, used: false });
  });
  gr.forEach(function (x) {
    if (x.used) return;
    var g = x.g;
    if (g.cell.op === '华法琳') {
      var same = gr.filter(function (y) {
        return !y.used && y.j === x.j && y.g.cell.op === '华法琳' &&
               (!!y.g.cell.elite) === (!!g.cell.elite);
      });
      same.forEach(function (y) { y.used = true; });
      var m = {};
      for (var k in g.e) m[k] = g.e[k];
      m.nv = same.reduce(function (a, y) { return a + (y.g.e.nv || 0); }, 0);
      m.ev = same.reduce(function (a, y) { return a + (y.g.e.ev || 0); }, 0);
      m.nc = g.e.nc;                         /* 上限取单只，不随数量叠加 */
      m.ec = g.e.ec;
      host[x.j].push({ e: m, src: g.from, granted: true, srcElite: !!g.cell.elite, merged: same.length });
    } else {
      x.used = true;
      host[x.j].push({ e: g.e, src: g.from, granted: true, srcElite: !!g.cell.elite, merged: 1 });
    }
  });

  /* ---- 3. 上限加成（M3 类）：按宿主周围八格 ---- */
  var capBoost = {}, flatCap = {};
  board.forEach(function (cell, i) {
    if (!cell || !cell.op) return;
    var r = RN[cell.op];
    if (!r || cell.op !== 'Mon3tr') return;   /* 周围八格 +30%/60%，对所有相邻干员生效（不受转职影响） */
    var pct = cell.elite ? 60 : 30;
    near8(i).forEach(function (j) { if (j !== i) capBoost[j] = (capBoost[j] || 0) + pct / 100; });
  });

  /* ---- 3b. 其它上限加成类（非 Mon3tr）：按 PRTS 原文条件指定受益者 ---- */
  board.forEach(function (cell, i) {
    if (!cell || !cell.op) return;
    if (cell.op === '薇薇安娜') {
      /* <战斗中>场上其他与自身拥有相同盟约的干员在本回合战斗期的叠层上限 +7 / +14 */
      var vib = cell.elite ? 14 : 7;   /* 固定层数 +7 / +14，不是百分比 */
      var mineCov = covsOf(cell);
      board.forEach(function (c2, j) {
        if (!c2 || !c2.op) return;
        var hit = covsOf(c2).some(function (cv) { return mineCov.indexOf(cv) >= 0; });
        if (hit) flatCap[j] = (flatCap[j] || 0) + vib;
      });
    } else if (cell.op === '凛御银灰') {
      /* <战斗中>自身及身前一格【谢拉格】【灵巧】干员每场战斗的叠层上限 +75% / +150% */
      var sv = cell.elite ? 1.5 : 0.75;
      capBoost[i] = (capBoost[i] || 0) + sv;
      var ff = stepIdx(i, cell.facing, true);
      if (ff >= 0 && board[ff] && board[ff].op) {
        var fc = covsOf(board[ff]);
        if (fc.indexOf('谢拉格') >= 0 || fc.indexOf('灵巧') >= 0) capBoost[ff] = (capBoost[ff] || 0) + sv;
      }
    }
  });

  /* ---- 4. 逐宿主结算 ---- */
  var equipped = board.filter(function (c) { if (!c || !c.op) return false; for (var ei = 1; ei <= stMaxEq(c); ei++) { if (c['eq' + ei]) return true; } return false; }).length;

  board.forEach(function (cell, i) {
    if (!cell || !cell.op || !host[i].length) return;
    var r = RN[cell.op];

    host[i].forEach(function (h) {
      var e = h.e;
      var el = h.granted ? (h.srcElite ? 1 : 0) : cell.elite;   /* 授予效果按『授予者』的精英化取值 */
      var amt = el ? e.ev : e.nv;
      if (!amt) return;
      var srcOp = h.copiedFrom || cell.op;
      /* ---- 特殊休整期叠层：海沫/棘刺/旅骨/维娜·维多利亚 ---- */
      if (e.kind === 'priceGrowth') return;   /* 海沫/宴只提升自身售价，层数由棘刺/旅骨等按售价受益 */
      if (e.kind === 'convertTempByUrsus') {
        var ucN = 0; board.forEach(function (u) { if (u && u.op && covsOf(u).indexOf('乌萨斯') >= 0) ucN++; });
        var ucV = amt * ucN * turns;
        (e.onlyCov || ['乌萨斯']).forEach(function (cv) { if (lit[cv]) { tot[cv] = (tot[cv] || 0) + ucV; detail.push({ cov: cv, v: ucV, src: srcOp, kind: '转化临时层数为固定（场上 ' + ucN + ' 名乌萨斯）', per: amt, trig: ucN * turns, amy: 0, phase: 'rest' }); } });
        return;
      }
      if (e.kind === 'convertTemp') {
        var ctV = amt * turns;
        (e.onlyCov || ['乌萨斯']).forEach(function (cv) { if (lit[cv]) { tot[cv] = (tot[cv] || 0) + ctV; detail.push({ cov: cv, v: ctV, src: srcOp, kind: '转化临时层数为固定', per: amt, trig: turns, amy: 0, phase: 'rest' }); } });
        return;
      }
      if (e.kind === 'shopLv') {
        var slv = Math.max(1, Math.min(6, Math.floor(Number(S.stShopLv) || 3))), sv = amt * slv * invMult;
        (e.onlyCov || []).forEach(function (cv) { if (lit[cv]) { tot[cv] = (tot[cv] || 0) + sv; detail.push({ cov: cv, v: sv, src: srcOp, kind: '调度中心等级 ' + slv, per: amt, trig: slv * invMult, amy: 0, phase: 'gain' }); } });
        return;
      }
      if (e.kind === 'saleBoard') {
        var sbMulti = el ? (e.multiE || 2) : (e.multiN || 1), sbMax = el ? (e.maxE || 32) : (e.maxN || 16), sbTotal = 0, sbFirst = 0;
        for (var sbr = 1; sbr <= turns; sbr++) {
          var sumPrice = 0; board.forEach(function (u, ui) { if (u && u.op) sumPrice += salePriceOf(u, sbr); });
          var sbGain = Math.min(sbMax, Math.floor(sumPrice * sbMulti)); if (sbr === 1) sbFirst = sbGain; sbTotal += sbGain;
        }
        (e.onlyCov || []).forEach(function (cv) { if (lit[cv]) { tot[cv] = (tot[cv] || 0) + sbTotal; detail.push({ cov: cv, v: sbTotal, src: srcOp, kind: '全场售价叠层（首回合 +' + sbFirst + '，' + turns + ' 回合合计）', per: 0, trig: 1, amy: 0, phase: 'rest' }); } });
        return;
      }
      if (e.kind === 'salePos') {
        var spMulti = el ? (e.multiE || 2) : (e.multiN || 1), spIdx = [i], spFront = stepIdx(i, cell.facing, true);
        if (spFront >= 0 && board[spFront] && board[spFront].op) spIdx.push(spFront);
        spIdx.forEach(function (sj) {
          var su = board[sj], sGain = 0; for (var spr = 1; spr <= turns; spr++) sGain += salePriceOf(su, spr) * spMulti;
          covsOf(su).forEach(function (cv) { if (lit[cv]) { tot[cv] = (tot[cv] || 0) + sGain; detail.push({ cov: cv, v: sGain, src: (sj === i ? srcOp + ' · 自身' : srcOp + ' · 身前 ' + su.op), kind: '按售价叠层（' + turns + ' 回合）', per: 0, trig: 1, amy: 0, phase: 'rest' }); } });
        });
        return;
      }
      if (e.kind === 'diffTier') {
        var dtSet = {}; board.forEach(function (u) { if (u && u.op && covsOf(u).indexOf('维多利亚') >= 0) dtSet[agTier(u.op)] = 1; });
        var dtN = Object.keys(dtSet).length, dtEach = amt * dtN, dtV = dtEach * turns;
        (e.onlyCov || []).forEach(function (cv) { if (lit[cv]) { tot[cv] = (tot[cv] || 0) + dtV; detail.push({ cov: cv, v: dtV, src: srcOp, kind: '不同阶【维多利亚】' + dtN + ' 名', per: dtEach, trig: turns, amy: 0, phase: 'rest' }); } });
        return;
      }

      var cp = el ? (e.ec || 0) : (e.nc || 0);
      var perVal = amt;                       /* 每次叠加的层数（原始） */

      var boost = (e.phase === 'battle') ? (capBoost[i] || 0) : 0;
      var capNow = cp > 0 ? Math.round(cp * (1 + boost) + (flatCap[i] || 0)) : 0;   /* 百分比上限（M3/凛御银灰）+ 固定上限（薇薇安娜 +7/+14） */

      /* 阿米娅类：身前一格干员每次提升 +N（可叠加，多个阿米娅各自 +1） */
      var amy = 0;
      granters.forEach(function (g) {
        if (!g.buff) return;
        var f = stepIdx(g.from, g.cell.facing, true);
        if (f !== i) return;
        amy += (g.cell.elite ? (g.e.ev || 1) : (g.e.nv || 1));
      });
      if (e.phase !== 'battle') amy = 0;      /* 只加战斗中的叠层 */

      var manual = (e.tk === 'kill') ? (cell.kills || 1) : ((e.tk === 'deploy') ? (cell.deploys || 1) : 0);
      var maxTrig = capNow > 0 ? Math.max(1, Math.round(capNow / perVal)) : (manual ? manual : 1);   /* 次数四舍五入：7/2=3.5→4；无上限的手动次数按输入值 */
      /* 未改动过的默认满次数随上限加成自动抬高（M3 / 凛御银灰 / 薇薇安娜）；手动改过则尊重玩家输入 */
      if (manual && capNow > 0 && manual === maxTrigOf(r, cell.elite ? 1 : 0) && maxTrig > manual) manual = maxTrig;
      var trig = manual ? (capNow > 0 ? Math.min(manual, maxTrig) : manual) : maxTrig;

      if (amy > 0) {
        /* 每次 = 原值 + 阿米娅加成；原值部分受上限约束（最后一次可只加剩余量），
           阿米娅的额外层数不受上限影响：总量 = min(每次×次数, 上限) + 阿米娅×次数 */
        var basePart = capNow > 0 ? Math.min(perVal * trig, capNow) : perVal * trig;
        amt = basePart + amy * trig;
      } else if (capNow > 0) {
        amt = Math.min(perVal * trig, capNow);   /* 按实际触发次数计算，不再无条件按满层 */
      }

      var mul = (e.phase === 'gain') ? invMult : ((r.mode === 'turn') ? turns : 1);   /* 获得时按投资人次数（默认1），不随模拟回合倍增 */
      var times = e.times || 1;                 /* 休整期开始+结束 = 2 次 */
      var v = amt * mul * times;
      if(e.scale === 'equipped'){ v = v * equipped; }
      else if(e.scale === 'row'){ var rowN = 0; board.forEach(function(c3, ci3){ if(c3 && c3.op && rowOf(ci3) === rowOf(i)) rowN++; }); v = v * rowN; }
      var ign = e.ignoreLit;

      switch (e.kind) {
        case 'front': {
          var j1 = stepIdx(i, cell.facing, true);
          if (j1 >= 0) covsOf(board[j1]).forEach(function (cv) { gain(cv, v, ign, {src: cell.op, kind: '身前', per: perVal, trig: trig, amy: amy, phase: e.phase}); });
          break;
        }
        case 'behind': {
          var j2 = stepIdx(i, cell.facing, false);
          if (j2 >= 0) covsOf(board[j2]).forEach(function (cv) { gain(cv, v, ign, {src: cell.op, kind: '身后', per: perVal, trig: trig, amy: amy, phase: e.phase}); });
          break;
        }
        case 'selfFront': {
          covsOf(cell).forEach(function (cv) { gain(cv, v, ign, {src: cell.op, kind: '自身', per: perVal, trig: trig, amy: amy, phase: e.phase}); });
          var j3 = stepIdx(i, cell.facing, true);
          if (j3 >= 0) covsOf(board[j3]).forEach(function (cv) {
            gain(cv, v, ign, {src: cell.op, kind: '身前', per: perVal, trig: trig, amy: amy, phase: e.phase});
          });
          break;
        }
        case 'selfBehind': {
          covsOf(cell).forEach(function (cv) { gain(cv, v, ign, {src: cell.op, kind: '自身', per: perVal, trig: trig, amy: amy, phase: e.phase}); });
          var j4 = stepIdx(i, cell.facing, false);
          if (j4 >= 0) covsOf(board[j4]).forEach(function (cv) {
            gain(cv, v, ign, {src: cell.op, kind: '身后', per: perVal, trig: trig, amy: amy, phase: e.phase});
          });
          break;
        }
        case 'near8':
          near8(i).forEach(function (j) {
            if (board[j]) covsOf(board[j]).forEach(function (cv) {
              gain(cv, v, ign, {src: cell.op, kind: '周围八格', per: perVal, trig: trig, amy: amy, phase: e.phase});
            });
          });
          break;
        case 'all':
          board.forEach(function (c2) {
            if (c2) covsOf(c2).forEach(function (cv) { gain(cv, v, ign); });
          });
          break;
        case 'allAddon':
          /* 镜匠：使已激活的『附加』类盟约层数 +N（不含核心盟约） */
          COV.forEach(function (c2) {
            if (c2.type === '附加' && lit[c2.n]) {
              gain(c2.n, v, false, {src: cell.op, kind: '附加盟约', per: perVal, trig: trig, amy: amy, phase: e.phase});
            }
          });
          break;
        default:
          var targets = (e.scope === 'activeCore') ? COV.filter(function(c2){ return c2.type === '核心' && lit[c2.n]; }).map(function(c2){ return c2.n; }) : (e.onlyCov ? e.onlyCov.slice() : covsOf(cell));
          targets.forEach(function (cv) {
            var cvAmt = null;
            if (e.covAmt) { var mp = el ? (e.covAmtElite || e.covAmt) : e.covAmt; cvAmt = (mp && mp[cv] !== undefined) ? Number(mp[cv]) : null; }
            var cvV = cvAmt !== null ? cvAmt * mul * times : v;
            gain(cv, cvV, ign, {src: cell.op, kind: h.granted ? ('被授予' + ((h.merged || 1) > 1 ? '×' + h.merged : '')) : '自身', per: cvAmt !== null ? cvAmt : perVal, trig: cvAmt !== null ? 1 : trig, amy: cvAmt !== null ? 0 : amy, phase: e.phase});
          });
      }
    });
  });

  /* ---- 5. 装备叠层 ---- */
  board.forEach(function (cell, i) {
    if (!cell || !cell.op) return;
    for (var n = 1; n <= stMaxEq(cell); n++) (function (n) {
      var nm = cell['eq' + n] || '';
      var tr = cell['t' + n] || 'base';
      if (!nm) return;
      EQST.forEach(function (x) {
        if (x.n !== nm || x.tier !== (tr === 'adv' ? 'adv' : 'base')) return;
        var v = x.v * ((x.mode === 'turn') ? turns : 1);
        if (x.cap) v = Math.min(v, Math.round(x.cap * (1 + (capBoost[i] || 0))));
        covsOf(cell).forEach(function (cv) {
          if (NO_LAYER[cv]) return;
          if (x.ignoreLit || lit[cv]) {
            tot[cv] = (tot[cv] || 0) + v;
            detail.push({ cov: cv, v: v, src: nm + (tr === 'adv' ? '（进阶）' : '（基础）') + ' · ' + cell.op, kind: '装备', per: x.v, trig: (x.mode === 'turn' ? turns : 1), amy: 0, phase: 'equip' });
          }
        });
      });
    })(n);
  });

  /* ---- 6. 盟约被动：助力（休整期结束时使当前所有已激活盟约 +2，3 名不同助力干员时改为 +4） ---- */
  if(lit['助力']){
    var zhuliN = covCnt['助力'] || 0, zhuliEach = (zhuliN >= 3) ? 4 : 2, zhuliV = zhuliEach * turns;
    COV.forEach(function(c){ if(lit[c.n]){ tot[c.n] = (tot[c.n] || 0) + zhuliV; detail.push({ cov: c.n, v: zhuliV, src: '助力', kind: '盟约效果', per: zhuliEach, trig: turns, amy: 0, phase: 'rest' }); } });
  }

  return { tot: tot, turns: turns, lit: lit, detail: detail, covCnt: covCnt };
}

function renderBoard(){
  var board = stackState(), map=stMap(), rows=map?4:GRID, shown=rows*GRID;
  var axis = '<div class="axis">' + Array.from({ length: GRID }, function (_, c) {
    return '<span>' + String.fromCharCode(65 + c) + '</span>'; }).join('') + '</div>';
  var cells = board.slice(0,shown).map(function (cell, i) {
    var t=map?(AG_TERRAIN[(map.tiles[rowOf(i)]||'').charAt(colOf(i))]||AG_TERRAIN['-']):null;
    var tc=t?(' t-'+t.kind+(t.elevated?' t-elev':'')):'';
    var cls = 'bc'+tc + (cell && cell.op ? ' has' : '') + (S.sel === i ? ' sel' : '');
    if (!cell || !cell.op) return '<div class="' + cls + '" data-cell="' + i + '" title="'+(t?cxEsc((t.label||'')+(t.deployable?(t.elevated?'（仅远程可部署）':'（可部署）'):'（不可部署）')):'')+'">'+(t&&t.short?'<span class="stterr">'+cxEsc(t.short)+'</span>':'')+(t&&t.mark?'<span class="sttmark">'+t.mark+'</span>':'')+'</div>';
    return '<div class="' + cls + '" data-cell="' + i + '" draggable="true" title="'+(t?cxEsc(cell.op+' · '+t.label):cxEsc(cell.op))+'">' +
      iconHTML(cell.op, 40) +
      '<span class="fa">' + ({left:'◀', right:'▶', up:'▲', down:'▼'}[cell.facing] || '▶') + '</span>' +
      (cell.elite ? '<span class="el">精</span>' : '') + '</div>';
  }).join('');
  var grid=$('boardGrid'); grid.classList.toggle('mapped',!!map); grid.innerHTML = axis + cells;
  var n = board.slice(0,shown).filter(function (x) { return x; }).length;
  $('boardCount').textContent = n + ' / ' + shown + (map?'（'+map.name+'）':'');
  $('selHint').textContent = S.sel >= 0 ? '已选 ' + labelOf(S.sel) + '（拖到下方垃圾桶可移除）'
                                        : (map?'点格子查看 / 拖目录或名单到可部署格 · 拖到下方垃圾桶移除':'点格子查看 / 拖到格子外可移除');
  var btn=$('stMapBtn'); if(btn) btn.textContent='地图：'+(map?map.name:'自由布阵 9×9');
}

function renderStage(){ /* 只用 9×9 自由布阵，无战场选择 */ }

function stMaxEq(cell){ return (cell && cell.op === '“暴躁铁皮”') ? (cell.elite ? 6 : 4) : 2; }
function eqSelect(n, cell){
  var cur = cell['eq' + n] || '';
  var opts = '<option value="">（空）</option>' + EQLIST.map(function (x) {
    return '<option value="' + x + '"' + (cur === x ? ' selected' : '') + '>' + x + '</option>'; }).join('');
  return '<select data-eqslot="' + n + '">' + opts + '</select>';
}

function traitText(r, elite){
  if (!r) return '（无特质数据）';
  var t = r.txt || '';
  var m = t.match(/<[^>]{1,24}>/);
  var head = m ? m[0] : '';
  if (head) {
    var i1 = t.indexOf(head);
    var i2 = t.indexOf(head, i1 + head.length);
    if (i2 > 0) t = elite ? t.slice(i2) : t.slice(0, i2);
  }
  return t.replace(/<([^>]{1,24})>/g, '【$1】').trim();
}

/* 计算用的摘要（不影响原文展示） */
function traitSummary(r, elite){
  if (!r) return '';
  if (r.kind === 'capBoost') {
    var e0 = (r.effects && r.effects[0]) || {};
    var n0v = (e0.nv !== undefined) ? e0.nv : (r.nv || 0);
    var e0v = (e0.ev !== undefined) ? e0.ev : (r.ev || 0);
    return '计算：只改「叠层上限」（基础 +' + n0v + '%，进阶 +' + e0v + '%），不产生层数';
  }
  var effs = r.effects || [];
  if (!effs.length) return '';
  return '计算：' + effs.map(function (e) {
    var v = elite ? e.ev : e.nv;
    var cp = elite ? e.ec : e.nc;
    var ph = e.phase === 'rest' ? '休整期' : (e.phase === 'gain' ? '获得时' : '战斗中');
    var tm = (e.times && e.times > 1) ? ' ×' + e.times : '';
    return ph + tm + ' +' + v + (cp ? '（上限 ' + cp + '）' : '') + (e.ignoreLit ? '（无需激活）' : '');
  }).join('　');
}

function maxTrigOf(r, elite){
  var best = 0;
  ((r && r.effects) || []).forEach(function (e) {
    var per = elite ? e.ev : e.nv;
    var cp = elite ? (e.ec || 0) : (e.nc || 0);
    if (cp > 0 && per > 0) best = Math.max(best, Math.floor(cp / per));
  });
  return best || 1;
}

function renderOpBox(){
  var board = stackState();
  var i = S.sel, cell = i >= 0 ? board[i] : null;
  if (!cell || !cell.op) {
    $('opTag').textContent = '未选中';
    $('opBox').innerHTML = '<div class="stnote">先在左边点一个已放置的干员。</div>';
    return;
  }
  var r = RN[cell.op], st = STACKN[cell.op];
  var g = (r && r.g) || (st && st.g) || '';
  $('opTag').textContent = labelOf(i) + ' · ' + cell.op;
  $('opBox').innerHTML =
    '<h4>' + cell.op + ' <em>' + labelOf(i) + ' · ' + g + ' 阶 · ' +
      (r && r.kind === 'buffFront' ? '加成型' : '叠层型') + '</em>' +
      (cell.op === '华法琳' ? '<span class="ffbadge" title="游戏内 bug：同品质（都基础或都进阶）的华法琳并存时，每次叠层数相加，但叠层上限仍按单只计算；只有不同品质（基础 + 进阶）才能各自生效。">⚠ 同品质只加速叠层，上限不叠加</span>' : '') + '</h4>' +
    '<p class="optrait">' + traitText(r, cell.elite) + '</p>' +
    (traitSummary(r, cell.elite) ? '<p class="opcalc">' + traitSummary(r, cell.elite) + '</p>' : '') +
    '<div class="optrow"><label>精英化</label>' +
      '<select data-op-elite><option value="0"' + (cell.elite ? '' : ' selected') + '>基础</option>' +
      '<option value="1"' + (cell.elite ? ' selected' : '') + '>进阶</option></select></div>' +
    '<div class="optrow"><label>朝向</label>' +
      '<select data-op-facing>' +
        ['right', 'left', 'up', 'down'].map(function (f) {
          var lab = { right: '朝右 ▶', left: '朝左 ◀', up: '朝上 ▲', down: '朝下 ▼' }[f];
          return '<option value="' + f + '"' + ((cell.facing || 'right') === f ? ' selected' : '') + '>' + lab + '</option>';
        }).join('') + '</select></div>' +
    '<div class="optrow"><label>转职盟约</label>' +
      '<select data-op-job><option value="">（不转职）</option>' +
      COV.map(function (c) { return '<option value="' + c.n + '"' + (cell.job === c.n ? ' selected' : '') + '>' + c.n + '</option>'; }).join('') +
      '</select></div>' +
    (function () {
      var eqHtml = '';
      for (var en = 1; en <= stMaxEq(cell); en++) {
        var et = cell['t' + en] || 'base';
        eqHtml += '<div class="optrow"><label>装备 ' + en + '</label>' + eqSelect(en, cell) +
          '<span class="selite"><button type="button" data-eqtier="' + en + '" data-v="base" class="' + (et !== 'adv' ? 'on' : '') + '">基础</button>' +
          '<button type="button" data-eqtier="' + en + '" data-v="adv" class="' + (et === 'adv' ? 'on' : '') + '">进阶</button></span></div>';
      }
      return eqHtml;
    })() +
    '<div class="optrow"><label>售出价格</label><input class="stimes" type="number" min="0" max="99" data-op-price placeholder="自动（基准售价）" value="' + (cell.saleBase === undefined || cell.saleBase === null ? '' : cell.saleBase) + '" title="经济系统：默认基准售价 1，铸铁/温蒂/海沫/宴按特质自动计算；可手动覆盖基准售价"></div>' +
    (cell.job ? '<p class="optrait" style="border-color:var(--accent)">已自动配装：<b>变形同构体</b>' +
      (COVEQ[cell.job] ? ' + <b>' + COVEQ[cell.job] + '</b>' : '') + '</p>' : '') +
    (function () {
      var effs = (r && r.effects) || [];
      var hasKill = !!r.tkHint && r.tkHint === 'kill' || effs.some(function (x) { return x.tk === 'kill'; });
      var hasDep = !!r.tkHint && r.tkHint === 'deploy' || effs.some(function (x) { return x.tk === 'deploy'; });
      var extra = '';
      var defN = maxTrigOf(r, cell.elite);
      var capHint = defN > 1 ? '（满层 ' + defN + ' 次）' : '（无上限）';
      if (hasKill) extra += '<div class="optrow"><label>击杀数' + capHint + '</label>' +
        '<input class="stimes" type="number" min="1" max="99" value="' + (cell.kills || defN) + '" data-op-kills aria-label="击杀数"></div>';
      if (hasDep) extra += '<div class="optrow"><label>部署次数' + capHint + '</label>' +
        '<input class="stimes" type="number" min="1" max="99" value="' + (cell.deploys || defN) + '" data-op-deploys aria-label="部署次数"></div>';
      return extra + '<div class="optrow"><button class="ghost" data-op-remove type="button">移除</button></div>';
    })();
}

function fuzzyHit(q, x){
  /* 与伤害页 matchOp 完全同一套规则：名称 / 名字拼音（首字母+全拼）/ 外号（含外号拼音）/ 错字 */
  if (!q) return true;
  var name = x.n, n = norm(name);
  if (n.indexOf(q) >= 0) return true;
  var toks = (String(x.py || '') + ' ' + String(x.pyf || '')).toLowerCase().split(/\s+/);
  for (var i = 0; i < toks.length; i++) { if (toks[i] && typoHit(toks[i], q)) return true; }
  if (aliasHit(name, q)) return true;
  if ((x.covs0 || []).join('').toLowerCase().indexOf(q) >= 0) return true;
  if (q.length >= 2 && lev(n, q) <= 1) return true;
  return false;
}

function renderRoster(){
  var q = norm($('stq').value), mode = $('stMode').value;
  var list = RULES.filter(function (x) {
    if (mode && x.mode !== mode) return false;
    return fuzzyHit(q, x);
  }).sort(function (a, b) {
    if (q) { var d = nameScore(b, q) - nameScore(a, q); if (d) return d; }
    return (ST_GRADE[a.g] - ST_GRADE[b.g]) || a.n.localeCompare(b.n, 'zh');
  });

  $('stackRoster').innerHTML = list.map(function (x) {
    return '<div class="ritem" draggable="true" data-op="' + x.n + '" title="' + x.n +
      '｜' + (x.covs && x.covs.length ? x.covs.join('、') : (x.covs0 || []).join('、')) +
      '｜普通 +' + x.nv + '｜进阶 +' + x.ev + '">' +
      iconHTML(x.n, 52) + '<span class="rn">' + x.n + '</span>' +
      ((x.effects && x.effects.length) ? '' : '<span class="rnone">·</span>') + '</div>';
  }).join('') || '<div class="stnote">没找到</div>';
  $('stackCount').textContent = list.length + ' / ' + RULES.length + ' 名';
}

function renderCovChips(){
  renderPlan();
  var r = stackCalc();
  var ti = $('stTurns');
  if (ti && String(ti.value) !== String(r.turns)) ti.value = r.turns;
  var tz = $('stTouziL'); if (tz) tz.value = Number(S.stTouziL) || 0;
  var slvEl = $('stShopLv'); if (slvEl) slvEl.value = Math.max(1, Math.min(6, Math.floor(Number(S.stShopLv) || 3)));

  var det = (r.detail || []).filter(function (d) { return d.v > 0; });
  var dbox = $('stackDetail');
  if (dbox) {
    dbox.innerHTML = det.length ? '<div class="dhead">来源明细</div>' + det.map(function (d) {
      var ph = d.phase === 'rest' ? '休整期' : (d.phase === 'gain' ? '获得时' : (d.phase === 'equip' ? '装备' : '战斗中'));
      return '<div class="drow"><span class="dc">' + d.cov + '</span>' +
        '<span class="ds">' + d.src + ' · ' + d.kind + '</span>' +
        '<span class="dm">' + ph + (d.per ? ' 每次 ' + d.per + (d.amy ? '+' + d.amy : '') : '') +
          (d.trig > 1 ? ' ×' + d.trig : '') + '</span>' +
        '<span class="dv">+' + n0(d.v) + '</span></div>';
    }).join('') + '<div class="drow" style="border-top:1px solid var(--line);margin-top:4px;padding-top:4px">' +
      '<span class="dc"></span><span class="ds">明细合计</span><span class="dm"></span>' +
      '<span class="dv">' + n0(det.reduce(function (a, d) { return a + d.v; }, 0)) + '</span></div>' : '';
  }

  $('covChips').innerHTML = COV.map(function (c) {
    var v = r.tot[c.n] || 0;
    var lit = r.lit[c.n];
    var noStack = !!NO_LAYER[c.n];
    var over = !noStack && c.cap && v > c.cap;
    var need = ACT[c.n] || 3;
    return '<span class="cchip' + (lit ? ' on' : (v ? ' has-unlit' : '')) + (over ? ' over' : '') + (noStack ? ' nostack' : '') + '" title="' +
      c.n + '：需要 ' + need + ' 人' + (lit ? '（已点亮）' : '（未点亮）') + (noStack ? ' · 不可叠层（只参与激活/受益）' : '') + '">' +
      c.n + ' <b>' + (noStack ? '—' : (v ? n0(v) : (lit ? '0' : '—'))) + '</b></span>';
  }).join('');
}

function renderStack(){ renderStage(); renderBoard(); renderOpBox(); renderRoster(); renderCovChips(); }
