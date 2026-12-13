import {tiles, winds, norm} from './engine.js'
import {visible} from './ai.js'
import {tile, tileName, icon, avatar, meld} from './art.js'
import {fmt, toolbar, levels, names, mode, lengths, panel, tool} from './lobby.js'

const sides = ['self','right','top','left']
const side=(g,i)=>g.n===3 && i===2?'left':sides[i]
const scoreText=n=>n===0?'±0':(n>0?'+':'')+fmt(n)
const wind=(g,i)=>`<b class="wind ${g.dealer===i?'east':''}">${winds[g.seat(i)]}</b>`
const bonus=p=>p.north?`<span class="north">北 ×${p.north}</span>`:''
const combine = (arr,fn)=>arr.map(fn).join('')
function identity(g,p,i){
  return `<div class="identity ${side(g,i)} ${i===g.turn?'active':''}">
    ${avatar(i)}<div class="meta"><div>${names[i]}${i?`<small>${levels[g.cfg.levels[i-1]]}</small>`:''}</div><strong>${fmt(g.scores[i])}</strong></div>${wind(g,i)}
    <div class="flags">${p.riichi?'<b>立直</b>':''}${bonus(p)}</div>
  </div>`
}
function river(g,p,i) {
  let turn=false
  const ds=[]
  p.river.forEach((d,k)=>{
    turn ||= d.riichi
    if (d.called) return
    const recent=g.recent?.i===i && g.recent.index===k
    ds.push(tile(d.tile,(turn?'sideways ':'')+(recent?'recent':'')))
    turn=false
  })
  const lines=[]
  while(ds.length) lines.push('<div>'+ds.splice(0,6).join('')+'</div>')
  return `<div class="river ${side(g,i)}">${lines.join('')}</div>`
}
function closed(g,p,i){
  const count=tiles(p.hand).length
  return `<div class="concealed ${side(g,i)}">${Array.from({length:count},(_,k)=>tile('back',p.hand._zimo?.length===2 && k===count-1?'drawn':'')).join('')}${combine(p.hand._fulou,meld)}</div>`
}
function center(g) {
  const counters=`<div class="sticks"><i></i>${g.honba}<i class="stick-red"></i>${g.sticks}</div>`
  const remaining=g.wall.length
  return `<div class="center">
    ${g.players.map((_,i)=>`<div class="edge ${side(g,i)} ${g.turn===i?'lit':''}"></div>`).join('')}
    <div class="round">${g.title}</div>
    <div class="remaining ${remaining<10?'few':''}">残り <b>${remaining}</b> 枚</div>
    ${counters}
  </div>`
}
export const humanOffer=g=>g.pending?.offers.find(o=>o.i===0)
export const humanTurn=g=>g.phase==='turn' && g.turn===0

export function waitPreview(g,key){
  if (!humanTurn(g) || !key) return ''
  const next=g.players[0].hand.clone().dapai(key)
  const waits=g.waits(next)
  if (!waits.length) return ''
  const seen=visible(g,0)
  const left=waits.reduce((n,t)=>n+Math.max(0,4-(seen[t]||0)),0)
  const furiten=waits.includes(norm(key)) || g.isFuriten(0,waits)
  const shown=combine(waits.slice(0,6),t=>tile(t))+(waits.length>6?'ほか'+(waits.length-6)+'種':'')
  return `<span class="waits ${furiten?'furiten':''}">${furiten?'フリテン':'待ち'} ${shown}<small>最大${left}枚</small></span>`
}
function hand(g,state) {
  const p=g.players[0], h=p.hand, list=tiles(h)
  const actions=humanTurn(g)?g.turnOptions():null
  const choices=actions?(state.riichi?actions.riichi:actions.discards):[]
  const handTiles=list.map((t,k)=>{
    const draw=h._zimo?.length===2 && k===list.length-1
    const key=t+(draw?'_':'')
    const enabled=choices.includes(key)
    const cls=[draw?'drawn':'',state.selected===k?'selected':'',state.hint===key?'hint':'',actions&&!enabled?'invalid':''].join(' ')
    return `<button class="hand-tile ${cls}" data-act="discard" data-key="${key}" data-id="${k}" aria-label="${tileName(t)}を切る" ${enabled?'':'disabled'}>${tile(t)}</button>`
  }).join('')
  return `<div class="hand ${state.riichi?'declaring':''}">${handTiles}${combine(h._fulou,meld)}</div>`
}

export const callNames={chi:'チー',pon:'ポン',kan:'カン',north:'北抜き',ron:'ロン',tsumo:'ツモ',abort:'九種九牌',riichi:'リーチ'}
function action(name,key='',shade='') {
  return `<button class="move ${shade}" data-act="${name}" data-key="${key}">${callNames[name] || (name==='cancel'?'戻る':'パス')}</button>`
}
function movePanel(g,state,pref) {
  const p=g.players[0], o=humanOffer(g)
  let info='', buttons='',extras=''
  if (o && (o.ron || !pref.skip)) {
    const who=names[g.pending.from],what=g.pending.kind==='north'?'の北抜き':g.pending.kind?'のカン':'の捨て牌'
    info=`${who}${what}${tile(g.pending.tile)}`
    if (!pref.skip) for(const type of new Set(o.calls.map(c=>c.type))) buttons+=action(type)
    if (o.ron) buttons+=action('ron','','win')
    buttons+=action('pass','','pass')
  } else if (humanTurn(g)) {
    const opts=g.turnOptions()
    if (state.riichi) {
      info='リーチする牌を選択'
      buttons=action('cancel','','pass')
    } else {
      if (opts.abort) buttons+=action('abort')
      if (opts.north) buttons+=action('north')
      if (opts.kans.length) buttons+=action('kan')
      if (opts.riichi.length) buttons+=action('riichi','','gold')
      if (opts.tsumo) buttons+=action('tsumo','','win')
      if (state.hint) info=tileName(state.hint)+' がおすすめ'
      else if (state.selected!==null) info=tileName(tiles(p.hand)[state.selected])+' をもう一度タップ'
      else if (opts.tsumo) info='ツモ和了できます'
      else if (p.riichi) info='リーチ中'
      else info='捨てる牌を選択'
      if (!p.riichi) extras=tool('hint','light','ヒント',true,'hint-btn')
    }
  } else {
    const waits=g.waits(p.hand)
    if (waits.length) info=(g.isFuriten(0,waits)?'フリテン':'テンパイ')+combine(waits.slice(0,7),t=>tile(t))
    else info=names[g.turn]+(g.phase==='response'?' が打牌':' の手番')
  }
  const selected=state.selected===null ? state.hint : tiles(p.hand)[state.selected]
  const preview=waitPreview(g,selected)
  return `<div class="moves"><div class="move-info"><span class="prompt">${info}</span><span class="preview">${preview}</span></div>${buttons}</div>
    <div class="assists">${extras}<button class="no-call ${pref.skip?'on':''}" data-act="skip" aria-pressed="${pref.skip}"><i>${pref.skip?icon('check'):''}</i>鳴きなし</button></div>`
}
export function table(g,pref,state) {
  const dora=g.indicators.concat(Array(5-g.indicators.length).fill('back'))
  return `<div class="table">
    <div class="felt"></div>
    <button class="dora" data-act="read" aria-label="ドラ表示牌・対局ルールを確認" title="対局ルールを確認">
      <span>ドラ表示牌</span><div>${combine(dora,t=>tile(t))}</div>
    </button>
    ${toolbar(pref,true)}
    <div class="arena">${center(g)}${g.players.map((p,i)=>river(g,p,i)).join('')}</div>
    ${g.players.map((p,i)=>identity(g,p,i)+(i?closed(g,p,i):'')).join('')}
    ${movePanel(g,state,pref)}
    ${hand(g,state)}
  </div>`
}

export function menu(g) {
  return panel('対局メニュー',`
    <div class="summary"><h3>${mode(g.cfg)}　${lengths[g.cfg.length]}</h3><p>${g.title}　${g.honba}本場　供託 ${g.sticks}本</p></div>
    <div class="menu-list">
      <button data-act="read">${icon('tiles')}対局ルール${icon('right')}</button>
      <button data-act="help">${icon('help')}遊び方${icon('right')}</button>
      <button data-act="suspend">${icon('home')}中断して部屋作成に戻る${icon('right')}</button>
      <button data-act="quit">対局を終了する${icon('right')}</button>
    </div><button class="primary" data-act="back">対局に戻る</button>`)
}

export function chooseMeld(ms,type){
  return panel(callNames[type]+'する牌',`<div class="menu-list">${ms.map(m=>`<button data-act="meld" data-key="${m}" data-type="${type}">${meld(m)}${icon('right')}</button>`).join('')}</div>`)
}
function winBody(g,w){
  const h=g.players[w.i].hand, last=w.tile||h._zimo
  const list=tiles(h)
  if (!w.tile) list.pop()
  const level=w.yakuman?(w.yakuman>1?w.yakuman+'倍役満':'役満'):
    w.base>=8000?'数え役満':w.base>=6000?'三倍満':w.base>=4000?'倍満':w.base>=3000?'跳満':w.base>=2000?'満貫':''
  const yaku=w.yaku.map(y=>y.name+(typeof y.fanshu==='number'?' '+y.fanshu+'翻':'')).join('　')
  return `<section class="win-body">
    <div class="winner">${avatar(w.i)}<b>${names[w.i]}</b>${w.from!==w.i?'<small>放銃　'+names[w.from]+'</small>':''}<strong>${fmt(w.points)} 点</strong></div>
    <div class="hand-line">${combine(list,t=>tile(t))}${combine(h._fulou,meld)}${tile(last,'drawn')}</div>
    <div class="reveal">ドラ ${combine(g.indicators,t=>tile(t))}${w.ura.length?'　裏ドラ '+combine(w.ura,t=>tile(t)):''}</div>
    <p>${yaku}</p><b>${w.han?w.fu+'符 '+w.han+'翻　':''}${level}</b>
  </section>`
}
export function results(g){
  const r=g.result, final=g.phase==='over'
  const rows=g.ranking().map((i,k)=>{
    let sub=''
    if (!final && !r.wins && !r.abort) sub=r.nagashi.length?(r.nagashi.includes(i)?'満貫':''):r.ready[i]?'テンパイ':'ノーテン'
    return `<div class="person ${i===0?'mine':''}">${final?`<span class="rank">${k+1}位</span>`:wind(g,i)}${avatar(i)}
      <span class="room-name">${names[i]}</span><span class="sub">${sub}</span>
      <strong>${fmt(g.scores[i])}</strong>${final?'':`<span class="delta ${r.delta[i]>0?'plus':r.delta[i]<0?'minus':''}">${scoreText(r.delta[i])}</span>`}</div>`
  }).join('')
  return panel(final?'対局結果':r.reason,`<div class="scroll">
    <div class="summary">${final?`<h3>あなたは第${g.ranking().indexOf(0)+1}位です</h3>`:`<p>${g.title}　${g.honba}本場</p>`}</div>
    ${!final && r.wins?combine(r.wins,w=>winBody(g,w)):''}
    ${!final && !r.wins && !r.abort?g.players.map((p,i)=>r.ready[i]?`<div class="ready-line">${names[i]}の手牌<div class="hand-line">${combine(tiles(p.hand),t=>tile(t))}${combine(p.hand._fulou,meld)}</div></div>`:'').join(''):''}
    <div class="roster">${rows}</div></div>
    ${final?`<div class="actions"><button class="secondary" data-act="home">部屋作成へ</button><button class="primary" data-act="again">もう一度対局</button></div>`:
    `<button class="primary" data-act="next">${r.end?'最終結果へ':r.repeat?'次局へ（連荘）':'次局へ'}${icon('right')}</button>`}
  `,'results',false)
}
