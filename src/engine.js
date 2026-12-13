import M from '@kobalab/majiang-core'

export const winds = '東南西北'
export const defaults = (n = 4) => ({
  n, length: 1, levels: [1, 1, 1], points: n === 3 ? 35000 : 25000, random: false,
  red: 1, open: true, ippatsu: true, ura: true, kandora: true, kiriage: false,
  double: true, kazoe: true, ron: 2, renchan: 2, stop: true, bust: true,
  noten: true, nagashi: true, abort: true, wheel: false, renho: false,
  north: true, loss: true,
})
export const norm = p => p.slice(0, 2).replace('0','5')
export const terminal = p => p[0] === 'z' || '19'.includes(p[1])
export const meldTiles = m => m.match(/\d/g).map(n=>m[0]+n)
export const shanten = M.Util.xiangting
export function tiles(hand) {
  const list = []
  for (const group of hand.toString().split(',')[0].match(/[mpsz]\d+/g) || []) {
    for (const n of group.slice(1)) list.push(group[0]+n)
  }
  return list
}
const unique = list => [...new Set(list)]
const ceil100 = x => Math.ceil(x / 100) * 100
const makeWall = (cfg, random) => {
  const wall = []
  for (const s of 'mpsz') {
    for (let k=1; k <= (s === 'z' ? 7 : 9); k++) {
      if (cfg.n === 3 && s === 'm' && k !== 1 && k !== 9) continue
      for (let c=0; c<4; c++) wall.push(s + (s !== 'z' && k === 5 && c < cfg.red ? 0 : k))
    }
  }
  for (let i = wall.length - 1; i>0; i--) {
    const j = Math.floor(random() * (i+1))
    ;[wall[i],wall[j]] = [wall[j],wall[i]]
  }
  return wall
}

// 三麻の抜きドラとローカル役を含む手の基本点
function basePoints(score, cfg) {
  if (score.damanguan) return 8000 * score.damanguan
  const f = score.fanshu
  if (f >= 13 && cfg.kazoe) return 8000
  if (f >= 11) return 6000
  if (f >= 8) return 4000
  if (f >= 6) return 3000
  const raw = score.fu * 2 ** (f+2)
  return cfg.kiriage && raw === 1920 ? 2000 : Math.min(raw, 2000)
}

export class Game {
  constructor(cfg = defaults(), random = Math.random) {
    this.cfg = structuredClone(cfg)
    this.n = cfg.n
    this.first = cfg.random ? Math.floor(random()*this.n) : 0
    this.scores = Array(this.n).fill(cfg.points)
    this.round = this.honba = this.sticks = 0
    this.rule = M.rule({ 'クイタンあり':cfg.open, 'ダブル役満あり':cfg.double,
      '数え役満あり':cfg.kazoe, '切り上げ満貫あり':cfg.kiriage, '役満パオあり':this.n===4 })
    this.deal(random)
  }
  static restore(json) {
    const g = Object.assign(Object.create(Game.prototype), JSON.parse(json))
    for (const p of g.players) p.hand = Object.assign(new M.Shoupai(), p.hand)
    return g
  }
  get dealer() { return (this.first + this.round) % this.n }
  get wind() { return Math.floor(this.round / this.n) }
  get title() { return winds[this.wind] + '一二三四'[this.round % this.n] + '局' }
  get last() { return this.round + 1 >= (this.cfg.length ? this.n * this.cfg.length : 1) }
  seat(i) { return (i + this.n - this.dealer) % this.n }
  direction(i,from) { return (this.n === 3 ? ['','+','-'] : ['','+','=','-'])[(from+this.n-i)%this.n] }
  get indicators() { return this.dead.slice(4,5+(this.cfg.kandora ? this.kans : 0)) }
  get reverse() { return this.dead.slice(9,9+this.indicators.length) }
  indicator(p) { return this.n === 3 && p === 'm1' ? 'm8' : p }
  dora(p) { return M.Shan.zhenbaopai(this.indicator(p)) }
  ranking() {
    return this.scores.map((_,i)=>i).sort((a,b)=>this.scores[b]-this.scores[a]
      || (a+this.n-this.first)%this.n - (b+this.n-this.first)%this.n)
  }
  deal(random = Math.random) {
    this.wall = makeWall(this.cfg,random)
    this.dead = this.wall.splice(0,14)
    this.players = this.scores.map(()=>({
      hand:new M.Shoupai(this.wall.splice(0,13)), river:[], riichi:0, ippatsu:false,
      furiten:false, north:0, kans:0
    }))
    this.calls = this.kans = 0
    this.pending = this.result = this.recent = null
    this.draw(this.dealer)
  }
  draw(i, kind = '') {
    this.phase = 'turn'
    this.turn = i
    this.drawKind = kind
    const p = this.players[i]
    const tile = kind === 'kan' ? this.dead.splice(this.kans-1,1,this.wall.shift())[0] : this.wall.pop()
    p.hand.zimo(tile)
    if (!p.riichi) p.furiten = false
  }
  waits(hand) {
    if (hand._zimo || shanten(hand) !== 0) return []
    return M.Util.tingpai(hand).filter(t=>this.n===4 || !/^m[2-8]/.test(t))
  }
  isFuriten(i, waits = this.waits(this.players[i].hand)) {
    const p = this.players[i]
    return p.furiten || p.river.some(d=>waits.includes(norm(d.tile)))
  }
  score(i, from = i, tile = null, kind = '') {
    const {cfg} = this, p = this.players[i], h = p.hand
    const self = i === from
    if (self && (!h._zimo || h._zimo.length > 2 || shanten(h) !== -1)) return null
    if (!self && (p.furiten || shanten(h)!==0)) return null
    if (!self) {
      const waits = this.waits(h)
      if (!waits.includes(norm(tile)) || this.isFuriten(i, waits)) return null
    }
    const first = this.calls===0 && !p.river.length
    const ura = p.riichi && cfg.ura ? this.reverse : []
    const param = M.Util.hule_param({
      rule:this.rule, zhuangfeng:this.wind, menfeng:this.seat(i),
      lizhi:p.riichi, yifa:cfg.ippatsu && p.ippatsu,
      lingshang:self && this.drawKind==='kan', qianggang:kind==='add',
      haidi:this.wall.length || (self && this.drawKind==='kan') || kind ? 0 : self ? 1 : 2,
      tianhu:self && first ? (i===this.dealer ? 1 : 2) : 0,
      baopai:this.indicators.map(t=>this.indicator(t)), fubaopai:ura.map(t=>this.indicator(t)),
    })
    const result = M.Util.hule(h, self ? null : tile+this.direction(i,from), param)
    if (!result) return null
    if (kind==='closed' && !result.hupai?.some(y=>y.name.startsWith('国士'))) return null
    const locals = []
    if (cfg.renho && !self && first && i!==this.dealer) locals.push('人和')
    if (cfg.wheel && !h._fulou.length && tiles(h).concat(self?[]:[tile]).map(norm).sort().join('') ===
        'p2p2p3p3p4p4p5p5p6p6p7p7p8p8') locals.push('大車輪')
    if (locals.length) {
      if (!result.damanguan) result.hupai = []
      result.damanguan = (result.damanguan||0) + locals.length
      result.hupai.push(...locals.map(name=>({name, fanshu:'*'})))
      result.fu = result.fanshu = undefined
    }
    if (!result.hupai?.length) return null
    if (p.north && !result.damanguan) {
      const bonus = p.north * (1 + [...this.indicators,...ura].filter(t=>this.dora(t)==='z4').length)
      result.hupai.push({name:'抜きドラ',fanshu:bonus})
      result.fanshu += bonus
    }
    const base = basePoints(result,cfg)
    const delta = this.payments(i, from, base)
    // 四麻の責任払いはライブラリの座順別配分を利用
    if (this.n===4 && !locals.length && result.hupai.some(y=>y.baojia)) {
      for (let j=0;j<4;j++) delta[j] = result.fenpei[this.seat(j)]
    }
    return {i,from,tile,ura,delta,base,points:delta[i],yaku:result.hupai,
      fu:result.fu,han:result.fanshu,yakuman:result.damanguan}
  }
  payments(i,from,base) {
    const delta = this.scores.map(()=>0)
    if (i!==from) delta[from] = -ceil100(base*(i===this.dealer ? 6 : 4))
    else {
      for (let j=0;j<this.n;j++) {
        if (i===j) continue
        let factor = i===this.dealer || j===this.dealer ? 2 : 1
        if (this.n===3 && !this.cfg.loss) factor += i===this.dealer ? 1 : .5
        delta[j] = -ceil100(base*factor)
      }
    }
    delta[i] = -delta.reduce((a,b)=>a+b,0)
    return delta
  }
  turnOptions() {
    const i = this.turn, p = this.players[i], h = p.hand
    const discards = h.get_dapai()
    const drawn = h._zimo.length === 2
    let riichi = [], kans = []
    if (drawn && h.menqian && !p.riichi && this.scores[i]>=1000 && this.wall.length>=this.n && shanten(h)<=0) {
      riichi = discards.filter(t=>this.waits(h.clone().dapai(t)).length)
    }
    if (drawn && this.wall.length && this.kans < 4) {
      kans = h.get_gang_mianzi()
      if (p.riichi && kans.length) {
        const before = this.waits(h.clone().dapai(h._zimo)).join()
        kans = kans.filter(m=>this.waits(h.clone().gang(m)).join()===before)
      }
    }
    const north = !!(this.n===3 && this.cfg.north && this.wall.length && drawn &&
      (p.riichi ? h._zimo==='z4' : h._bingpai.z[4]))
    const abort = this.cfg.abort && !this.calls && !p.river.length &&
      unique(tiles(h).filter(terminal)).length>=9
    return {discards,riichi,kans,north,abort,tsumo:this.score(i)}
  }
  // 宣言牌へのロンが成立しなかった時点で立直料を支払う
  act(action) {
    if (this.phase!=='turn') throw Error('手番外の操作')
    const i = this.turn, p = this.players[i], h = p.hand
    const opts = this.turnOptions()
    if (action.type==='tsumo' && opts.tsumo) return this.win([opts.tsumo])
    if (action.type==='abort' && opts.abort) return this.exhaust('九種九牌')
    if (action.type==='north' && opts.north) return this.ask('z4','north')
    if (action.type==='kan' && opts.kans.includes(action.meld)) {
      const m = action.meld
      return this.ask(m[0]+m.at(-1), /[+=-]/.test(m)?'add':'closed',m)
    }
    const t = action.tile
    if (action.type!=='discard' || !(action.riichi ? opts.riichi : opts.discards).includes(t)) throw Error('打牌できません '+t)
    h.dapai(t + (action.riichi?'*':''))
    p.ippatsu = false
    const declaration = action.riichi ? (!this.calls && !p.river.length ? 2 : 1) : 0
    const d = {tile:t.slice(0,2),riichi:!!declaration,called:false,drawn:t.endsWith('_')}
    p.river.push(d)
    this.recent = {i, index:p.river.length-1}
    this.ask(d.tile,'',null,declaration)
  }
  ask(tile,kind,meld=null,declaration=0) {
    this.phase = 'response'
    const from = this.turn, offers = []
    for (let offset=1;offset<this.n;offset++) {
      const i=(from+offset)%this.n, h=this.players[i].hand, target=tile+this.direction(i,from)
      const ron = this.score(i,from,tile,kind)
      // 片和了で役のない側が出ても、次の自摸までは同巡内フリテン
      if (!kind && !ron && !this.players[i].furiten && this.waits(h).includes(norm(tile))) {
        this.players[i].furiten = true
      }
      const calls = []
      if (!kind && this.wall.length && !h.lizhi) {
        const add = (type,ms)=>ms.forEach(meld=>calls.push({type,meld}))
        if (this.kans<4) add('kan',h.get_gang_mianzi(target))
        add('pon',h.get_peng_mianzi(target))
        if (this.n===4 && offset===1) add('chi',h.get_chi_mianzi(target))
      }
      if (ron || calls.length) offers.push({i,ron,calls})
    }
    this.pending = {from,tile,kind,meld,declaration,offers}
  }
  interrupt() {
    this.calls++
    this.players.forEach(p=>p.ippatsu=false)
    this.recent = null
  }
  resolve(answers={}) {
    if (this.phase!=='response') throw Error('応答待ちではありません')
    const {from,tile,kind,meld,declaration,offers} = this.pending
    this.pending = null
    const wins = [], claims = []
    for (const offer of offers) {
      const {i,ron,calls} = offer
      const choice = answers[i]
      if (ron && choice?.type==='ron') wins.push(ron)
      else {
        if (ron) this.players[i].furiten=true
        const call=calls.find(c=>c.type===choice?.type && c.meld===choice?.meld)
        if (call) claims.push({i,...call})
      }
    }
    if (wins.length) {
      if (wins.length===3 && this.cfg.ron===2) return this.exhaust('三家和')
      return this.win(wins.slice(0,this.cfg.ron))
    }
    const p = this.players[from]
    if (kind) {
      this.interrupt()
      if (kind==='north') {
        p.hand.dapai(tile)
        p.north++
        this.draw(from,'north')
      } else {
        p.hand.gang(meld)
        this.kanDraw(from)
      }
      return
    }
    if (declaration) {
      p.riichi = declaration
      p.ippatsu = true
      this.scores[from]-=1000
      this.sticks++
    }
    if (this.cfg.abort && this.n===4) {
      if (this.players.every(x=>x.riichi)) return this.exhaust('四家立直')
      if (!this.calls && /^z[1234]$/.test(tile) && this.players.every(x=>x.river.length===1 && x.river[0].tile===tile))
        return this.exhaust('四風連打')
    }
    if (this.cfg.abort && this.kans===4 && !this.players.some(x=>x.kans===4)) return this.exhaust('四開槓')
    const claim = claims.find(c=>c.type!=='chi') || claims[0]
    if (claim) {
      this.interrupt()
      p.river.at(-1).called=true
      this.turn=claim.i
      this.phase='turn'
      this.drawKind='call'
      this.players[claim.i].hand.fulou(claim.meld)
      if (claim.type==='kan') this.kanDraw(claim.i)
      return
    }
    if (this.wall.length===0) return this.exhaust()
    this.draw((from+1)%this.n)
  }
  kanDraw(i) {
    this.kans++
    this.players[i].kans++
    this.draw(i,'kan')
  }
  win(wins) {
    const delta=this.scores.map(()=>0)
    for (const [idx,w] of wins.entries()) {
      w.delta.forEach((v,j)=>delta[j]+=v)
      if (!idx) {
        if (w.from===w.i) {
          for (let j=0;j<this.n;j++) if (j!==w.i) {
            delta[j]-=100*this.honba
            delta[w.i]+=100*this.honba
          }
        } else {
          delta[w.from]-=300*this.honba
          delta[w.i]+=300*this.honba
        }
        delta[w.i]+=this.sticks*1000
        this.sticks=0
      }
    }
    this.finish({wins,delta,reason:wins[0].from===wins[0].i?'ツモ':'ロン'},
      this.cfg.renchan>0 && wins.some(w=>w.i===this.dealer))
  }
  exhaust(reason='') {
    const ready = this.players.map(p=>this.waits(p.hand).length>0)
    const delta = this.scores.map(()=>0)
    const count = ready.filter(Boolean).length
    const nagashi = []
    if (!reason && this.cfg.nagashi) {
      this.players.forEach((p,i)=>{
        if (p.river.length && p.river.every(d=>!d.called && terminal(d.tile))) {
          nagashi.push(i)
          this.payments(i,i,2000).forEach((v,j)=>delta[j]+=v)
        }
      })
    }
    if (!reason && !nagashi.length && this.cfg.noten && count && count<this.n) {
      const pot = (this.n-1)*1000
      ready.forEach((r,i)=>delta[i]=r ? pot/count : -pot/(this.n-count))
    }
    this.finish({reason:reason || (nagashi.length?'流し満貫':'流局'),delta,ready,nagashi,abort:!!reason},
      !!reason || (this.cfg.renchan===2 && ready[this.dealer]))
  }
  finish(result,repeat) {
    result.delta.forEach((d,i)=>this.scores[i]+=d)
    const stop = this.cfg.stop && !result.abort && this.ranking()[0]===this.dealer
    const end = !this.cfg.length || (this.cfg.bust && this.scores.some(x=>x<0)) || (this.last && (!repeat || stop))
    if (end && this.sticks) {
      const leader = this.ranking()[0]
      this.scores[leader]+=this.sticks*1000
      result.delta[leader]+=this.sticks*1000
      this.sticks=0
    }
    this.result = {...result,repeat,end}
    this.phase = 'result'
  }
  next(random) {
    if (this.phase!=='result') return
    if (this.result.end) { this.phase='over'; return }
    this.honba = this.result.repeat || !this.result.wins ? this.honba+1 : 0
    if (!this.result.repeat) this.round++
    this.deal(random)
  }
}
