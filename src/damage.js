/* ---------- 伤害（按 PRTS 游戏数据基础）----------
   物理 = max(5%·A, A − (1−穿透%)·max(0, 防御−穿透点))
   法术 = max(5%·A, A × (100 − max(0, (1−穿透%)·max(0, 法抗−穿透点)))/100)
   法抗为负时按 0 处理，不给额外增伤 */
function hit(atkVal, type, def, res, penDef, penRes){
  if(type === '真实') return atkVal;
  if(type === '法术'){
    var er = Math.max(0, Math.min(100, (1 - penRes) * Math.max(0, res)));
    return Math.max(atkVal * 0.05, atkVal * (1 - er/100));
  }
  var ed = Math.max(0, (1 - penDef) * Math.max(0, def));
  return Math.max(atkVal * 0.05, atkVal - ed);
}
function calc(){
  var op = curOp(), A = attributes();
  var B = A.buff || { atkPct:0, flat:0, as:0, defFlat:0, defPct:0, resFlat:0, resPct:0, flatAdd:0, weakAll:0, weakPhys:0, weakMag:0, list:[] };
  var def = Math.max(0, ((Number(S.enemy.def) || 0) - B.defFlat) * (1 - B.defPct));
  var res = Math.max(0, ((Number(S.enemy.res) || 0) + A.enemyResDown - B.resFlat) * (1 - B.resPct));
  var hp = Number(S.enemy.hp) || 0;
  var type = op.dt || '物理';

  var list = op.sk || [];
  var idx = Math.min(S.skill, list.length - 1);
  var selS = (idx >= 0 && list[idx]) ? list[idx] : null;
  var selD = (selS && selS.d) || {};
  /* 治疗位：只有选到带「伤害类型 / 倍率」的输出技能时才算出伤 */
  var offensive = !!(selD['伤害类型'] || selD['倍率']);
  if(type === '治疗' && !offensive) return { A: A, heal: true, op: op, type: type };
  var healType = (type === '治疗');

  var weak = function(t){
    return 1 + B.weakAll + (t === '法术' ? B.weakMag : t === '物理' ? B.weakPhys : 0);
  };
  /* 弱点伤害：物理与法术各算一次，取较高值（双模机械臂 / 山 / 杰克 / 伺夜 / 水灯心等） */
  var dmgFinal = function(amount, t){
    if(A.weakness && (t === '物理' || t === '法术')){
      var hpWeak = hit(amount, '物理', def, res, A.penDef, A.penRes) * weak('物理');
      var hmWeak = hit(amount, '法术', def, res, A.penDef, A.penRes) * weak('法术');
      return Math.max(hpWeak, hmWeak);   /* 转换后按实际生效类型匹配脆弱 */
    }
    return hit(amount, t, def, res, A.penDef, A.penRes) * weak(t);
  };
  /* 奥术附伤：每一段伤害独立附加一次「攻击力 × (20% + 0.4%×层数)」的法术伤害（附伤本身不再触发） */
  var arcRate = A.arcaneRate || 0;
  var arcOf = function(atkMoment, hits){
    if(!(arcRate > 0) || !(hits > 0)) return 0;
    return dmgFinal(atkMoment * arcRate / 100, '法术') * A.dmgScale * hits;
  };

  /* 攻击附伤：装备 / 模组 / 伊比利亚骨刺刀等的额外法术 / 真实伤害；每个伤害实例触发一次 */
  var extraOf = function(a){
    var z = 0;
    if(A.extraMagic) z += dmgFinal(a * A.extraMagic/100, '法术') * A.dmgScale;
    if(A.extraTrue) z += a * A.extraTrue/100;
    return z;
  };
  var noNormal = (op.sub === '解放者' || op.sub === '吟游者');
  var per = 0;
  if(!healType && !noNormal){
    per = dmgFinal(A.atk, type) * A.dmgScale;
    per += extraOf(A.atk);
    if(B.flatAdd && type === '法术') per += B.flatAdd;
    per += arcOf(A.atk, 1);
  } else if(noNormal){
    A.notes.push('职业特性｜' + op.sub + '通常不进行普通攻击，普攻 DPS 记 0；只计算技能期伤害');
  } else {
    A.notes.push('治疗位｜普通攻击为治疗，不计输出；下面只算所选输出技能的伤害');
  }
  /* 伊比利亚盟约持续伤害：干员在场时为法术流失，不吃脆弱等伤害增减益（不受 weak() 影响） */
  var dot = A.dotPct ? hit(A.atk * A.dotPct/100, '法术', def, res, A.penDef, A.penRes) * A.dmgScale : 0;
  /* 塑灵循环（白铁 3 技能装置）：每次撞击 50% 攻击力法术伤害 + 固定法抗穿透 */
  var morphDps = 0;
  if(B.morph){
    var mres = Math.max(0, res - (B.morphPen || 0));
    var mhit = hit(A.atk * (B.morphScale || 0.5), '法术', def, mres, A.penDef, A.penRes) * A.dmgScale * weak('法术');
    morphDps = mhit * (B.morphPerSec || 2);
  }
  var dps = noNormal ? 0 : per / A.interval + dot + morphDps;

  var sk = null;
  if(idx >= 0 && list[idx]){
    var s = list[idx], d = s.d || {};
    var eqNames = []; for(var qi = 0; qi < maxEq(op, S.elite); qi++){ var qE = eqOf(qi); if(qE) eqNames.push(qE.n); }
    var hasScythe = eqNames.indexOf('汲取者之镰') >= 0 || (eqNames.indexOf('汲取者之心') >= 0 && eqNames.indexOf('汲取者之喙') >= 0);
    var hasWatch = eqNames.indexOf('可靠怀表') >= 0;
    var atkGain = Number(d['攻击力']) || 0;
    var eyjaFirst = (op.n === '艾雅法拉' && s.n === '二重咏唱');
    if(eyjaFirst) atkGain = 0;                         /* 第一次开启只加攻速；第二次及以后才追加攻击力 +45% */
    var atkS = A.atk * (1 + atkGain) + (hasScythe ? 0.3 * A.baseAtk * A.atkMul : 0);   /* 镰：技能期再加 30 个百分点（合计 +60%，不乘算装备本身） */
    var mul = d['倍率'] || 1, seg = d['段数'] || 1;
    var huangRamp = (op.n === '煌' && s.n === '沸腾爆裂');
    var atkPeriod = huangRamp ? A.atk * (1 + atkGain * 0.5) : atkS;   /* 煌：攻击力渐增按平均 +30% 估算普通攻击，收尾爆发按满额 */
    var skAS = A.asEff + (Number(d['攻速']) || 0) + (hasScythe ? 30 : 0);
    if(hasWatch) skAS = skAS * 0.75;   /* 可靠怀表：技能期间攻速 ×75%，不是减 25 点 */
    skAS = Math.max(20, Math.min(600, skAS));
    var periodicOnly = (d['持续伤害'] === undefined && d['持续伤害间隔'] !== undefined && d['倍率'] === undefined && d['攻击力'] === undefined && d['段数'] === undefined && d['间隔加'] === undefined && d['间隔乘'] === undefined && d['攻速'] === undefined);
    var itvS = Math.max(0.05, (A.baseItv + (d['间隔加'] || 0)) * (d['间隔乘'] || 1)) / (skAS / 100);
    if(periodicOnly) itvS = Math.max(0.05, Number(d['持续伤害间隔']) || 0.5);
    if(op.n === '塔露拉' && s.n === '日冕重烈'){ itvS = Math.max(0.05, (A.baseItv + (d['间隔加'] || 0)) * (d['间隔乘'] || 1)); }
    var sType = d['伤害类型'] || (healType ? '物理' : type);
    var hasMain = !(d['持续伤害'] !== undefined && d['倍率'] === undefined && d['攻击力'] === undefined && d['段数'] === undefined && d['间隔加'] === undefined && d['间隔乘'] === undefined && d['攻速'] === undefined && d['伤害类型'] === undefined);
    var dotAmt = d['持续伤害'] !== undefined ? Number(d['持续伤害']) : null;
    var dotType = d['持续伤害类型'] || '法术';
    var dotInterval = Math.max(0.05, Number(d['持续伤害间隔']) || 1.0);
    var sustainedDirect = (s.dur > 0) || (s.dur < 0 && s.trig === '手动');
    var windowDur = sustainedDirect ? (s.dur > 0 ? s.dur : 30) : 0;   /* 手动无限持续：按 30 秒窗口预演 */
    var dotOnlySkill = (dotAmt !== null && !hasMain);
    if(dotOnlySkill && d['持续伤害时长']) windowDur = Number(d['持续伤害时长']);
    var hS = 0, perS = 0;
    if(hasMain){
      hS = dmgFinal(atkPeriod * mul, sType) * A.dmgScale * (d['伤害倍增'] || 1);
      hS += extraOf(atkPeriod * mul);
      if(B.flatAdd && sType === '法术') hS += B.flatAdd;
      perS = hS * seg + arcOf(atkPeriod, seg);
    }
    var dotTick = 0, dotTicks = 0;
    if(dotAmt !== null){
      dotTick = dmgFinal(atkS * mul * dotAmt, dotType) * A.dmgScale * (d['伤害倍增'] || 1);
      dotTicks = windowDur > 0 ? Math.max(1, Math.round(windowDur / dotInterval)) : 1;
    }
    var mainTotal = (hasMain && !dotOnlySkill) ? (windowDur > 0 ? perS / itvS * windowDur : perS) : 0;
    var dotTotal = dotTick * dotTicks;
    var addBurst = function(v, atkMoment){
      var bb = dmgFinal(atkMoment * v, sType) * A.dmgScale * (d['伤害倍增'] || 1);
      bb += extraOf(atkMoment * v);
      if(B.flatAdd && sType === '法术') bb += B.flatAdd;
      return bb;
    };
    var openHit = 0, endHit = 0;
    if(Number(d['开局伤害']) > 0) openHit = addBurst(Number(d['开局伤害']), atkS);
    if(Number(d['收尾伤害']) > 0) endHit = addBurst(Number(d['收尾伤害']), atkS);
    var coreTotal = mainTotal + dotTotal + openHit + endHit + morphDps * (windowDur || 1);
    var total = coreTotal + (windowDur > 0 ? dot * windowDur : dot * itvS);
    var skDps = (windowDur > 0 ? coreTotal / windowDur : coreTotal / itvS) + dot;
    var shownPer = hasMain ? perS : (dotAmt !== null ? dotTick : 0);
    var shownItv = (dotOnlySkill || periodicOnly) ? dotInterval : itvS;
    sk = { s: s, idx: idx, per: shownPer, itv: shownItv, dps: skDps, targets: d['目标'] || 1, dur: windowDur,
           total: total, atkS: atkS, seg: seg, sType: sType, healOp: healType, custom: false };
    if(d['攻速'] !== undefined || hasWatch || hasScythe || Math.abs(skAS - A.asEff) > 0.01) A.notes.push('技能｜' + s.n + '：技能攻速 ' + Math.round(skAS) + '（基础 ' + Math.round(A.asEff) + (d['攻速'] ? '，技能 +' + d['攻速'] : '') + (hasWatch ? '，可靠怀表技能期 ×75%' : '') + (hasScythe ? '，汲取者之镰技能期攻击 +30 个百分点 / 攻速 +30' : '') + '）→ 攻击间隔 ' + itvS.toFixed(2) + 's');
    if(huangRamp) A.notes.push('技能｜' + s.n + '：攻击力渐增按平均 +' + (atkGain * 50) + '% 估算普通攻击，收尾爆发按满额 +' + (atkGain * 100) + '% × ' + Math.round(Number(d['收尾伤害']) * 100) + '% 计算');
    if(dotAmt !== null) A.notes.push('技能持续伤害｜' + s.n + '：每 ' + dotInterval + 's 一跳，每跳 ' + Math.round(dotAmt * 1000) / 10 + '% 攻击力（' + dotType + '），共 ' + dotTicks + ' 跳 ≈ ' + n0(dotTotal));
    if(openHit > 0 || endHit > 0) A.notes.push('技能爆发｜' + s.n + (openHit > 0 ? ' 开启瞬间 ' + Math.round(Number(d['开局伤害']) * 100) + '% ≈ ' + n0(openHit) : '') + (endHit > 0 ? ' 结束时 ' + Math.round(Number(d['收尾伤害']) * 100) + '% ≈ ' + n0(endHit) : ''));
    if(eyjaFirst) A.notes.push('技能｜二重咏唱：按首次开启计算 — 仅攻速 +45%；第二次及以后使用才追加攻击力 +45%');
    if(op.n === '逻各斯' && s.n === '提喻'){
      var nTicks = Math.max(1, Math.round(windowDur / itvS));
      var sumM = 0;
      for(var ti = 1; ti <= nTicks; ti++){ sumM += 0.5 + 2.5 * Math.min(1, (ti * itvS) / 5); }
      sk.per = hS * 0.5; sk.total = hS * sumM + dot * windowDur; sk.dps = sk.total / windowDur; sk.custom = true;
      sk.note = '每 ' + itvS + 's 一跳，倍率 50% 线性提升至 300%（锁定 5 秒达上限后保持），' + nTicks + ' 跳合计倍率 ' + sumM.toFixed(2);
      A.notes.push('技能｜提喻：' + sk.note);
    }
    if(op.n === '假日威龙陈' && s.n === '“假日风暴”'){
      var hitG = dmgFinal(atkS, sType) * A.dmgScale + extraOf(atkS); if(B.flatAdd && sType === '法术') hitG += B.flatAdd;
      var attacksG = 16, hitsG = 2, totalG = attacksG * hitsG * hitG, durG = attacksG * itvS;
      sk.per = hitG * hitsG; sk.itv = itvS; sk.dur = durG; sk.dps = totalG / durG + dot; sk.total = totalG + dot * durG; sk.seg = 1; sk.custom = true;
      sk.note = '32 发弹药，每次攻击消耗 2 发 → 16 次攻击 × 每次 2 段 = 32 段';
      A.notes.push('技能｜' + s.n + '：' + sk.note + '；按 32 段完整打完计算（' + n0(durG) + ' 秒）');
    }
  }

  /* ---------- 维什戴尔：投掷手多段 + 余震 + 残影爆炸，每段独立吃护甲并各自触发奥术 ---------- */
  if(op.n === '维什戴尔' && !healType){
    var ewElite = !!S.elite, ewMod = !!(S.mod && ewElite && curForm().mod);
    var ewMain = ewElite ? (ewMod ? 1.25 : 1.15) : 1.0;      /* 好礼：主目标 115% / 模组 3 级 125% */
    var ewBoom = ewElite ? (ewMod ? 1.75 : 1.50) : 0;        /* 残影爆炸 150% / 模组 175%，15% 概率 */
    var ewSeg = ewMod ? 3 : 2;                               /* 模组「祖宗发射器」：后两次为余震 50% */
    var ewRest = ewSeg - 1;
    var ewCnt = ewSeg + 0.15 * ewRest;                       /* 每次攻击触发的奥术段数期望 */
    var ewPhys = function(v){ return dmgFinal(v, '物理') * A.dmgScale; };
    var ewDmg = function(a, sc){
      var main = ewPhys(a * sc * ewMain);
      var aft = ewRest * ewPhys(a * sc * 0.5);
      var boom = ewBoom ? ewRest * 0.15 * ewPhys(a * sc * ewBoom) : 0;
      return main + aft + boom;
    };
    var ewAtk = function(a, sc){ return ewDmg(a, sc) + extraOf(a * sc) + arcOf(a, ewCnt); };
    per = ewAtk(A.atk, 1.0);
    dps = per / A.interval + dot + morphDps;
    A.notes.push('维什戴尔｜投掷手：' + ewSeg + ' 段（主目标 ' + (ewMain*100) + '%' + (ewRest ? ' + 余震 50% ×' + ewRest : '') + '）' +
      (ewBoom ? '；残影爆炸 ' + Math.round(ewBoom*100) + '% × 15% 期望' : '') + '；每段独立吃护甲，未合并减甲');
    if(arcRate > 0) A.notes.push('奥术｜每段伤害独立触发：主 ' + ewSeg + ' 段 + 残影爆炸期望 ' + (0.15*ewRest).toFixed(2) + ' 段 = 每次攻击 ' + ewCnt.toFixed(2) + ' 段附伤');
    if(sk && idx === 1){
      var aS = sk.atkS;
      var half = Math.floor(12.5 / sk.itv);
      var hitsAll = Math.floor(25 / sk.itv);
      var after = Math.max(0, hitsAll - half);
      var p1 = half * ewAtk(aS, 1.0);
      var p2 = after * 4 * ewAtk(aS, 0.70);
      var total = p1 + p2;
      sk.per = ewAtk(aS, 1.0);
      sk.dps = total / 25 + dot + morphDps;
      sk.total = total + dot * 25 + morphDps * 25;
      sk.targets = 3;
      sk.custom = true;
      sk.note = '前 12.5s：' + half + ' 次普通投掷（主 ' + (ewMain*100) + '% + 余震 ×' + ewRest + '）；过载 12.5s：' + after + ' 次 × 4 连发（每发 70% 攻击力，同样带余震）；单目标期望';
      A.notes.push('维什戴尔｜饱和复仇：' + sk.note);
      if(arcRate > 0) A.notes.push('奥术｜过载每发都是独立攻击，每发 ' + ewCnt.toFixed(2) + ' 段附伤；一次过载攻击 4 发 = ' + (4*ewCnt).toFixed(2) + ' 段');
    }
  }

  /* ---------- 莫菲丝：卡尔顿撞击每 0.1s 一跳，每跳独立触发奥术 ---------- */
  if(op.n === '莫菲丝' && !healType){
    var up = (S.mfCrash === undefined || S.mfCrash === null) ? 0.5 : Number(S.mfCrash);
    if(up > 0){
      var crashDps = function(a){
        var perTick = hit(a * 0.10, '法术', def, res, A.penDef, A.penRes) * A.dmgScale * weak('法术') + arcOf(a, 1);
        return 10 * up * perTick;
      };
      var cn = crashDps(A.atk);
      dps += cn;
      A.notes.push('莫菲丝｜卡尔顿撞击：每 0.1 秒 10% 攻击力法伤，' + (up >= 1 ? '一直触发（10 跳/秒）' : '半数触发（5 跳/秒）') + '；每跳独立触发奥术附伤');
      if(sk && sk.dur > 0){
        var cs = crashDps(sk.atkS);
        sk.dps += cs; sk.total += cs * sk.dur;
        A.notes.push('莫菲丝｜技能期撞击改用技能攻击力，已计入技能 DPS 与总伤');
      }
    }
  }

  return { A: A, per: per, dot: dot, dps: dps, morph: morphDps, skill: sk, type: type, op: op, hp: hp, def: def, res: res };
}
