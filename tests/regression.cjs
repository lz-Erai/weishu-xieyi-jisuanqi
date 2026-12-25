const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict')
process.chdir(__dirname + '/..')
const html = fs.readFileSync('index.html','utf8')
assert.equal(html,fs.readFileSync('卫戍协议计算器.html','utf8'))
function extract(from,to){
  const start = html.indexOf(from), end = html.indexOf(to,start)
  assert(start>=0 && end>start,from)
  return html.slice(start,end)
}
const ctx = { COV:require('../data.json').cov, ACT:require('../cov_act.json'),
  board:[],stackState(){return ctx.board},covsOf(c){return c.tags} }
vm.runInNewContext(extract('function hit(atkVal','function calc()') +
  extract('function covCounts()', 'function stackCalc()'),ctx)
for(const [type,d,r,p,q,v] of [['物理',600,30,0,0,37],['物理',0,30,0,0,637],
 ['物理',2000,0,0,0,31.85],['物理',600,0,.5,0,337],['真实',999,99,0,0,637],
 ['法术',999,30,0,0,445.9],['法术',0,120,0,0,31.85],['法术',0,30,0,.5,541.45]]){
 assert(Math.abs(ctx.hit(637,type,d,r,p,q)-v)<1e-6)
}
ctx.board=['甲','甲','乙'].map(op=>({op,tags:['炎'],elite:true}))
assert.equal(ctx.covCounts()['炎'],2)
assert.equal(ctx.litMap()['炎'],false)
assert.equal(ctx.litMap()['绝技'],true)
ctx.board.push({op:'丙',tags:['调和']})
assert.equal(ctx.litMap()['炎'],true)
console.log('Damage x8, unique names, activation, elite and harmony OK')
const waves = require('../src/rounds.json')
for(const k of ['hp','atk','speed','move']) assert.equal(waves[k].length,15)
assert.equal(Math.round(10000*waves.hp[14]),133400)
assert.equal(waves.atk[13],2.15)
assert.equal(waves.speed[10],15)
assert.equal(waves.move[2],15)
assert.equal(require('../data.json').boss[0].hp['终极'].n,6501000)
assert(!/__\w+_(JS|JSON|CSS)__/.test(html))
console.log('Wave data, leader HP and generated slots OK')
