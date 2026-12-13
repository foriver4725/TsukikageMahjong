import { test } from 'node:test'
import assert from 'node:assert/strict'
import M from '@kobalab/majiang-core'
import {Game,defaults,tiles,norm,meldTiles} from '../src/engine.js'
import {decide,respond} from '../src/ai.js'

function seeded(seed) {
  return ()=> ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

test('三麻と四麻の配牌、赤牌、王牌、ドラ表示',()=>{
  for(const n of [3,4]){
    const g=new Game(defaults(n))
    assert.equal(g.dead.length,14)
    assert.equal(g.wall.length,n===4?69:54)
    assert.equal(g.dora('m1'),n===4?'m2':'m9')
    assert.equal(g.dora('m9'),'m1')
    const all=[...g.wall,...g.dead,...g.players.flatMap(p=>tiles(p.hand))]
    assert.equal(all.filter(t=>t[1]==='0').length,n-1)
    assert.equal(all.filter(t=>/^m[2-8]/.test(norm(t))).length,n===4?28:0)
  }
})

test('三麻の北抜きで手牌を補充し、ツモ損の精算を切り替える',()=>{
  const g=new Game(defaults(3))
  g.players[0].hand=M.Shoupai.fromString('m19p123456s23455z4')
  g.act({type:'north'})
  g.resolve()
  assert.equal(g.players[0].north,1)
  assert.equal(tiles(g.players[0].hand).length,14)
  assert.equal(g.wall.length,53)
  assert.deepEqual(g.payments(1,1,2000),[-4000,6000,-2000])
  g.cfg.loss=false
  assert.deepEqual(g.payments(1,1,2000),[-5000,8000,-3000])
  assert.deepEqual(g.payments(0,0,2000),[12000,-6000,-6000])
})

test('ドラだけの和了を拒否し、フリテンを全待ちに適用する',()=>{
  const g=new Game()
  g.calls++
  const p=g.players[1]
  p.hand=M.Shoupai.fromString('m345p567s24z11,m123-')
  g.dead[4]='m2'
  assert.equal(g.score(1,0,'s3'),null)
  p.hand=M.Shoupai.fromString('m345p567s23z55,z777-')
  assert.ok(g.score(1,0,'s4'))
  p.river.push({tile:'s1'})
  assert.equal(g.score(1,0,'s4'),null)
})
test('立直の成立と宣言牌への放銃',()=>{
  for (const ron of [true,false]){
    const g=new Game()
    g.players[0].hand=M.Shoupai.fromString('m123456p234s23z115')
    g.players[1].hand=M.Shoupai.fromString('m123456789s234z5')
    g.act({type:'discard',tile:'z5_',riichi:true})
    g.resolve(ron?{1:{type:'ron'}}:{})
    assert.equal(g.sticks,ron?0:1)
    assert.equal(g.players[0].riichi,ron?0:2)
    if (ron) assert.equal(g.scores[0],25000-g.result.wins[0].points)
  }
})
test('ローカル役の大車輪',()=>{
  const g=new Game({...defaults(),wheel:true})
  g.calls++
  g.players[0].hand=M.Shoupai.fromString('p22334455667788')
  const score=g.score(0)
  assert.equal(score.points,48000)
  assert.equal(score.yaku[0].name,'大車輪')
})
test('チーよりポンを優先し、鳴いた牌は河から除く',()=>{
  const g=new Game()
  g.players[0].hand=M.Shoupai.fromString('m123456p234s23z11s7')
  g.players[1].hand=M.Shoupai.fromString('m123456p234s56z11')
  g.players[2].hand=M.Shoupai.fromString('m123456p234s77z11')
  g.act({type:'discard',tile:'s7_'})
  g.resolve({1:{type:'chi',meld:'s567-'},2:{type:'pon',meld:'s777='}})
  assert.equal(g.turn,2)
  assert.equal(g.players[0].river[0].called,true)
  assert.deepEqual(g.players[2].hand._fulou,['s777='])
})
function verify(g) {
  assert.equal(g.scores.reduce((a,b)=>a+b,0)+g.sticks*1000,g.n*g.cfg.points)
  const all=[...g.wall,...g.dead]
  for(const [i,p] of g.players.entries()) {
    const concealed=tiles(p.hand)
    assert.equal(concealed.length+p.hand._fulou.length*3,13+Number(!!p.hand._zimo),p.hand.toString()+' '+i)
    all.push(...concealed,...p.hand._fulou.flatMap(meldTiles),...Array(p.north).fill('z4'))
    all.push(...p.river.filter(d=>!d.called).map(d=>d.tile))
  }
  const counts={}
  for(const t of all) counts[norm(t)]=(counts[norm(t)]||0)+1
  assert.equal(Object.keys(counts).length,g.n===3?27:34)
  assert.ok(Object.values(counts).every(c=>c===4))
}
test('連続対局・中断再開のたびに全牌の枚数と持ち点の合計を検証',()=>{
  const runs=Number(process.env.RUNS)||10
  for(let seed=0;seed<runs;seed++) {
    const rand=seeded(seed)
    const cfg={...defaults(seed%2+3),random:true,length:seed%3,red:seed%3,loss:rand()<.5,
      ron:seed%3+1,open:rand()<.5,renchan:seed%3,north:rand()<.8,kandora:rand()<.65}
    let g=new Game(cfg,rand),steps=0
    while(g.phase!=='over'){
      try {
        if (++steps%13===0) g=Game.restore(JSON.stringify(g))
        assert.ok(steps<9000)
        verify(g)
        if(g.phase==='turn') g.act(decide(g,(seed+g.turn)%3,rand))
        else if(g.phase==='response') g.resolve(Object.fromEntries(g.pending.offers.map(o=>[o.i,respond(g,o,(seed+o.i)%3,rand)])))
        else g.next(rand)
      } catch (err) {
        console.error({seed,steps,phase:g.phase,turn:g.turn,hands:g.players.map(p=>p.hand.toString())})
        throw err
      }
    }
    verify(g)
  }
})

test('片和了での同巡内フリテンと自摸による解除',()=>{
  const g=new Game()
  g.players[0].hand=M.Shoupai.fromString('m123456p123s34z11s1')
  const p=g.players[1]
  p.hand=M.Shoupai.fromString('m234p34577s23,m456-')
  assert.equal(g.score(1,0,'s1'),null)
  assert.ok(g.score(1,0,'s4'))
  g.act({type:'discard',tile:'s1_'})
  assert.equal(g.score(1,2,'s4'),null)
  g.resolve()
  assert.equal(p.furiten,false)
})

test('頭ハネとダブロン、供託と積み棒を一度だけ精算',()=>{
  for(const ron of [1,2]) {
    const g=new Game({...defaults(),ron})
    g.players[0].hand=M.Shoupai.fromString('m123456p123s34z115')
    for (const i of [1,2]) g.players[i].hand=M.Shoupai.fromString('m123456789s234z5')
    g.sticks=2
    g.honba=1
    g.act({type:'discard',tile:'z5_'})
    g.resolve({1:{type:'ron'},2:{type:'ron'}})
    assert.equal(g.result.wins.length,ron)
    assert.equal(g.result.delta[1],g.result.wins[0].points+2300)
    assert.equal(g.result.delta[2],g.result.wins[1]?.points || 0)
    assert.equal(g.result.delta.reduce((a,b)=>a+b,0),2000)
  }
})
test('暗槓は嶺上牌の補充とカンドラを伴う',()=>{
  const g=new Game()
  g.players[0].hand=M.Shoupai.fromString('m1111p456s456z1256')
  const rinshan=g.dead[0]
  g.act({type:'kan',meld:'m1111'})
  g.resolve()
  assert.equal(g.players[0].hand._zimo,rinshan)
  assert.equal(g.indicators.length,2)
  assert.equal(g.wall.length,68)
  assert.equal(g.players[0].hand.menqian,true)
})

test('三麻ではチーを許可せず、北抜きのドラと表示牌による加算は重複する',()=>{
  const g=new Game(defaults(3))
  g.players[0].hand=M.Shoupai.fromString('m111p123s123456z22')
  g.players[1].hand=M.Shoupai.fromString('p123s12356z11777')
  g.act({type:'discard',tile:'s4'})
  assert.equal(g.pending.offers.flatMap(o=>o.calls).some(c=>c.type==='chi'),false)
  g.players[1].north=1
  g.dead[4]='z3'
  const score=g.score(1,0,'s4')
  assert.equal(score.yaku.find(y=>y.name==='抜きドラ').fanshu,2)
})
