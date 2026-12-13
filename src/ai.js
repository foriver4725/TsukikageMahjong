import M from '@kobalab/majiang-core'
import { tiles, shanten, norm, terminal, meldTiles } from './engine.js'

export function visible(game,i) {
  const seen={}
  const count=t=>seen[norm(t)]=(seen[norm(t)] || 0)+1
  tiles(game.players[i].hand).forEach(count)
  game.indicators.forEach(count)
  for (const p of game.players) {
    for (const d of p.river) if (!d.called) count(d.tile)
    for (const m of p.hand._fulou) meldTiles(m).forEach(count)
    for (let n=0;n<p.north;n++) count('z4')
  }
  return seen
}

function valueHonor(g,i,t) {
  return t[0]==='z' && (+t[1]>=5 || +t[1]===g.seat(i)+1 || +t[1]===g.wind+1)
}

// 上級は現物、スジ、見えている枚数から立直相手の危険度を推定する
function danger(t,riichis,seen) {
  if (!riichis.length) return 0
  const s=t[0], n=+t[1]
  let risk=0
  for (const enemy of riichis) {
    const discarded = enemy.river.map(d=>norm(d.tile))
    if (discarded.includes(t)) continue
    if (s==='z') risk+=Math.max(0,3-seen[t])*.22
    else {
      const suji = [-3,3].every(d=>n+d<1 || n+d>9 || discarded.includes(s+(n+d)))
      risk+=(suji ? .35 : 1) * (terminal(t) ? .55 : n<4 || n>6 ? .8 : 1)
    }
  }
  return risk
}

export function evaluate(g,i,level,options,random=Math.random) {
  const h = g.players[i].hand
  const seen=visible(g,i)
  const threats = g.players.filter((p,j)=>i!==j && p.riichi)
  const dora=g.indicators.map(t=>g.dora(t))
  const ranked=[...new Set(options.map(t=>t.slice(0,2)))].map(tile=>{
    const t=norm(tile),s=t[0],n=+t[1]
    const next=h.clone().dapai(tile), dist=shanten(next)
    const b=next._bingpai[s]
    let importance=(b[n]? 4 : 0) + (tile[1]==='0' ? 5 : 0) + dora.filter(x=>x===t).length*4
    if (s==='z') importance+=valueHonor(g,i,t)?1.5:0
    else {
      importance+= (5-Math.abs(5-n))*.42
      for (const d of [-1,1,-2,2]) if (n+d>0 && b[n+d]) importance+=Math.abs(d)===1?2.3:1.1
    }
    const risk=level===2 ? danger(t,threats,seen) : 0
    const cost=dist*100 + importance + risk*(dist>1 ? 155 : dist===1 ? 60 : 12) +
      random()*[12,2.4,.025][level]
    return {tile:options.includes(tile+'_')?tile+'_':tile,dist,cost,next}
  })
  const best=Math.min(...ranked.map(r=>r.dist))
  for (const r of ranked) {
    if (level===2 && r.dist===best) {
      const outs=M.Util.tingpai(r.next).filter(t=>g.n===4 || !/^m[2-8]/.test(t))
      const left=outs.reduce((sum,t)=>sum+4-(seen[t]||0),0)
      r.cost-=left*(best===0?3:.67)
      if (!best && (outs.includes(norm(r.tile)) || g.isFuriten(i,outs))) r.cost+=16
    }
  }
  return ranked.sort((a,b)=>a.cost-b.cost)
}

export function decide(g,level,random=Math.random) {
  const i=g.turn, h=g.players[i].hand
  const o = g.turnOptions()
  if (o.tsumo) return {type:'tsumo'}
  if (o.north && M.Util.xiangting_guoshi(h)>2) return {type:'north'}
  if (o.abort && shanten(h)>=4) return {type:'abort'}
  if (o.kans.length && (level===0 || !g.players.some((p,j)=>j!==i && p.riichi))) {
    const m=o.kans.find(m=>shanten(h.clone().gang(m))<=shanten(h))
    if (m && random()<.85) return {type:'kan',meld:m}
  }
  let tile=o.discards[0]
  if (o.discards.length>1) {
    if (level===0 && random()<.26) tile=o.discards[Math.floor(random()*o.discards.length)]
    else tile=evaluate(g,i,level,o.discards,random)[0].tile
  }
  return {type:'discard',tile,riichi:o.riichi.includes(tile) && (level>0 || random()<.67)}
}

export function respond(g,offer,level,random=Math.random) {
  if (offer.ron) return {type:'ron'}
  const {i,calls}=offer, h=g.players[i].hand, before=shanten(h)
  if (level===2 && before>1 && g.players.some(p=>p.riichi)) return
  const yakuhai=m=>valueHonor(g,i,m[0]+m[1])
  const possible = []
  for (const c of calls) {
    const after=h.clone().fulou(c.meld)
    if (c.type==='kan' && (g.players.some(p=>p.riichi) || random()>.45)) continue
    const dist=shanten(after)
    if (dist>=before && !(c.type==='kan' && dist===before)) continue
    const all=tiles(after).concat(after._fulou.flatMap(meldTiles))
    const tanyao=g.cfg.open && all.filter(terminal).length<=1 && !after._fulou.some(m=>meldTiles(m).some(terminal))
    if (!after._fulou.some(yakuhai) && !tanyao) continue
    possible.push({c,dist})
  }
  possible.sort((a,b)=>a.dist-b.dist)
  if (possible.length && random() < [.4,.74,.94][level]) return possible[0].c
}
