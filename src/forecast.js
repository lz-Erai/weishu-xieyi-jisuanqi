var rounds = __ROUNDS_JSON__;
var patchSummary = '绝境模拟 R11–15 敌人生命上调。终极模拟 R3–4 生命下调、R5–15 上调，R7 起攻击提高，全程攻速提高，R3 起移速提高。';
$('restoreBoss').onclick = function(){ applyBoss(); renderOut(); save(); };
function showRound(){
  var i = Number($('wave').value)-1;
  var base = Number($('waveHp').value);
  var hp = Math.round(base * rounds.hp[i]);
  $('waveResult').textContent = '生命 ×'+rounds.hp[i].toFixed(2)+'　攻击 ×'+rounds.atk[i].toFixed(2)+
    '　攻速 +'+rounds.speed[i]+'　移速 +'+rounds.move[i]+'%';
  $('waveApply').disabled = !Number.isInteger(base) || base<1 || hp>99999999;
  $('waveApply').textContent = $('waveApply').disabled ? '请输入有效基础生命' : '填入目标生命 '+hp.toLocaleString('zh-CN');
  return hp;
}
rounds.hp.forEach(function(_,i){ $('wave').add(new Option('R'+(i+1),i+1)); });
$('wave').value = '14';
$('wave').onchange = $('waveHp').oninput = showRound;
$('waveApply').onclick = function(){
  var hp = showRound();
  if($('waveApply').disabled) return;
  S.enemy.hp = hp;
  $('eHp').value = hp;
  $('bossNote').textContent = '普通敌人 · 终极模拟 R'+$('wave').value+' · 仅应用生命，防御和法抗请按目标调整';
  renderOut(); save();
};
showRound();

function renderPlan(){
  var count = covCounts(), active = litMap(), board = stackState();
  var box = $('squadPlan');
  box.replaceChildren();
  function action(label, fn){
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.onclick = fn; box.appendChild(b);
  }
  var selected = board[S.sel];
  if(selected && opByName[selected.op]){
    action('试算 '+selected.op+' →',function(){
      S.op = selected.op; S.skill=0; S.mod=false; S.elite=!!selected.elite;
      setView('dmg'); renderAll(); $('hero').scrollIntoView({block:'center'});
    });
  }
  var near = COV.filter(function(c){
    var have = count[c.n] || 0;
    if(active['调和'] && c.type==='核心') have++;
    return have>0 && c.n!=='绝技' && !active[c.n] && have+1===(ACT[c.n]||3);
  });
  box.append(document.createTextNode(near.length ? ' 再上场一人可激活' : ' 选择干员试算，或部署后查看差一人激活的盟约。'));
  near.forEach(function(c){
    var row=document.createElement('div');box.appendChild(row);
    var candidates=RULES.filter(function(r){
      return (r.covs0||[]).includes(c.n) && !board.some(function(x){return x && x.op===r.n;});
    });
    var parent=box; box=row;
    action(c.n+' · 关系图',function(){
      Object.assign(cx,{cat:'graph',detail:null,gNode:c.n,gTab:c.n,gEdge:'',gSpot:'',q:'',gType:'bond'});
      setView('codex'); $('cxBody').scrollIntoView({block:'start'});
    });
    candidates.slice(0,4).forEach(function(r){ action('＋ '+r.n,function(){placeOp(r.n);}); });
    box=parent;
  });
}
