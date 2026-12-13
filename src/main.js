import {defaults,Game,norm} from './engine.js'
import {decide,respond,evaluate} from './ai.js'
import {lobby,levelList,room,rules,help,names,panel,speedNames,toolbar} from './lobby.js'
import {table,menu,results,waitPreview,humanTurn,humanOffer,chooseMeld,callNames} from './table.js'

const app=document.querySelector('#app')
const dialog=document.querySelector('#modal')
const message=document.querySelector('#message')
const mem=new Map()
function load(key) {
  try { return localStorage.getItem('tsukikage1.'+key) || mem.get(key) } catch { return mem.get(key) }
}
function save(key,value) {
  const data=value==null?null:JSON.stringify(value)
  mem.set(key,data)
  try {
    if (data) localStorage.setItem('tsukikage1.'+key,data)
    else localStorage.removeItem('tsukikage1.'+key)
  } catch {}
}
let cfg=JSON.parse(load('config')||'null') || defaults()
const pref={sound:true,speed:1,skip:false,...JSON.parse(load('prefs')||'{}')}
const clearState=()=>({selected:null,hint:null,riichi:false})
let game=null, state=clearState(), timer, msgTimer, audio, draft, tab, popups=[]
function play(type='tap'){
  if (!pref.sound) return
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)()
    if (audio.state==='suspended') audio.resume()
    const tone=(hz,dur,offset,volume,shape='sine')=>{
      const a=audio.createOscillator(), v=audio.createGain()
      const start=audio.currentTime+offset
      a.type=shape
      a.frequency.setValueAtTime(hz,start)
      a.frequency.exponentialRampToValueAtTime(hz*(type==='tile'?.6:.98),start+dur)
      v.gain.setValueAtTime(.001,start)
      v.gain.exponentialRampToValueAtTime(volume,start+.003)
      v.gain.exponentialRampToValueAtTime(.0001,start+dur)
      a.connect(v).connect(audio.destination)
      a.start(start); a.stop(start+dur)
    }
    if (type==='tile') { tone(1150,.045,0,.14,'triangle'); tone(690,.065,.01,.12,'triangle'); tone(2950,.02,0,.055) }
    else if (type==='start' || type==='win') (type==='win'?[523,659,784,1047]:[330,494,659]).forEach((f,k)=>tone(f,.7,k*.1,.1))
    else if (type==='call') { tone(587,.2,0,.11); tone(880,.32,.09,.09) }
    else tone(690,.08,0,.058)
  } catch {}
}
function toast(text,ms=1250) {
  clearTimeout(msgTimer)
  message.textContent=text
  msgTimer=setTimeout(()=>message.textContent='',ms)
}
function showLobby(){
  game=null
  clearTimeout(timer)
  app.innerHTML=lobby(cfg,pref,!!load('match'))
}
function pop(body,replace=false) {
  clearTimeout(timer)
  if (replace) popups.pop()
  popups.push(body)
  dialog.innerHTML=body
  if (!dialog.open) dialog.showModal()
  dialog.querySelector('.scroll')?.scrollTo(0,0)
}
function closeDialog(){
  popups=[]
  dialog.close()
  dialog.innerHTML=''
}
function back(){
  if (dialog.querySelector('.results')) return
  popups.pop()
  if(popups.length) dialog.innerHTML=popups.at(-1)
  else {
    closeDialog()
    if (game) run()
  }
}
function clearLevels(){
  document.querySelector('.choices')?.remove()
  document.querySelector('.level[aria-expanded=true]')?.setAttribute('aria-expanded','false')
}
function start(g){
  closeDialog()
  game=g
  state=clearState()
  play('start')
  render()
}
function render(){
  clearTimeout(timer)
  save('match',game.phase==='over'?null:game)
  app.innerHTML=table(game,pref,state)
  if (game.result) {
    if (game.result.wins && game.phase==='result') play('win')
    pop(results(game),true)
  }
  else run()
}
function run(){
  clearTimeout(timer)
  if (!game || dialog.open || game.result) return
  const speed=[1.7,1,.5,.14][pref.speed]
  if (game.phase==='turn'){
    if (humanTurn(game)){
      const p=game.players[0], opts=game.turnOptions()
      if (!p.riichi || opts.tsumo || opts.north || opts.kans.length) return
      timer=setTimeout(()=>act({type:'discard',tile:opts.discards[0]}),500*speed)
    } else {
      timer=setTimeout(()=>act(decide(game,game.cfg.levels[game.turn-1])),
        (game.drawKind?670:440)*speed)
    }
  } else {
    const o=humanOffer(game)
    if (o && (o.ron||!pref.skip)) return
    timer=setTimeout(()=>resolve(),(game.pending.kind||game.pending.declaration?630:260)*speed)
  }
}
function act(a){
  const i=game.turn
  game.act(a)
  if (a.riichi || ['kan','north'].includes(a.type)) {
    toast(names[i]+'　'+callNames[a.riichi?'riichi':a.type]+'！',920)
    play('call')
  } else if (a.type==='discard') play('tile')
  state=clearState()
  render()
}
function resolve(answer){
  const pending=game.pending, replies={0:answer}
  for(const o of pending.offers) if(o.i) replies[o.i]=respond(game,o,game.cfg.levels[o.i-1])
  game.resolve(replies)
  if (!game.result && !pending.kind && ['call','kan'].includes(game.drawKind)){
    toast(names[game.turn]+'　'+callNames[replies[game.turn].type]+'！',940)
    play('call')
  }
  state=clearState()
  render()
}
function doMeld(type,meld) {
  if(humanTurn(game)) act({type,meld})
  else resolve({type,meld})
}
function refreshTools() {
  app.querySelector('.tools').outerHTML=toolbar(pref,!!game)
}
function handle(btn,event){
  const {act:name,key,val,id,type}=btn.dataset
  const v=Number(val), i=Number(id)
  const expanded=btn.getAttribute('aria-expanded')==='true'
  clearLevels()
  if (!['discard','sound','start','next','tsumo','ron'].includes(name)) play()
  switch(name){
    case 'set':
      if (cfg[key]!==v) {
        if (key==='n') cfg.points=defaults(v).points
        cfg[key]=v
        if (cfg.n===3 && cfg.ron===3) cfg.ron=2
        save('config',cfg)
        showLobby()
      }
      break
    case 'levels':
      if (!expanded) {
        btn.setAttribute('aria-expanded','true')
        btn.insertAdjacentHTML('afterend',levelList(cfg,i))
      }
      break
    case 'level':
      cfg.levels[i-1]=v
      save('config',cfg)
      showLobby()
      break
    case 'sound':
      pref.sound=!pref.sound
      save('prefs',pref)
      play()
      refreshTools()
      break
    case 'full':
      if(document.fullscreenElement) document.exitFullscreen()
      else document.documentElement.requestFullscreen().catch(()=>toast('全画面表示を利用できません'))
      break
    case 'rules': case 'read':
      draft=structuredClone(game?game.cfg:cfg)
      tab=0
      pop(rules(draft,tab,!!game))
      break
    case 'tab':
      tab=v
      pop(rules(draft,tab,!!game),true)
      break
    case 'reset':
      draft={...defaults(cfg.n),length:cfg.length,levels:[...cfg.levels]}
      pop(rules(draft,tab),true)
      break
    case 'apply':
      cfg=draft
      save('config',cfg)
      back()
      showLobby()
      toast('ルールを保存しました')
      break
    case 'help': pop(help()); break
    case 'back': back(); break
    case 'room': pop(room(cfg,!!load('match'))); break
    case 'start': start(new Game(cfg)); break
    case 'resume': start(Game.restore(load('match'))); break
    case 'speed':
      pref.speed=(pref.speed+1)%speedNames.length
      toast('対局速度　'+speedNames[pref.speed],800)
      save('prefs',pref)
      refreshTools()
      run()
      break
    case 'menu': pop(menu(game)); break
    case 'suspend':
      save('match',game)
      closeDialog()
      showLobby()
      break
    case 'quit':
      pop(panel('対局を終了',`<div class="summary"><p>この対局の記録を消して部屋作成に戻りますか？</p></div><div class="actions"><button class="secondary" data-act="back">キャンセル</button><button class="primary" data-act="home">終了する</button></div>`))
      break
    case 'home': save('match',null); closeDialog(); showLobby(); break
    case 'again': start(new Game(game.cfg)); break
    case 'next': closeDialog(); game.next(); render(); break
    case 'skip':
      pref.skip=!pref.skip
      save('prefs',pref)
      render()
      break
    case 'hint': {
      const opts=game.turnOptions()
      state.hint=evaluate(game,0,2,opts.discards,()=>0)[0].tile
      state.selected=null
      render()
      break
    }
    case 'riichi': case 'cancel':
      state=clearState()
      state.riichi=name==='riichi'
      render()
      break
    case 'discard':
      if (!humanTurn(game)) break
      if ((event.pointerType==='touch'||event.sourceCapabilities?.firesTouchEvents) && state.selected!==i){
        state.selected=i
        state.hint=null
        render()
      } else act({type:'discard',tile:key,riichi:state.riichi})
      break
    case 'pass': resolve(); break
    case 'ron': resolve({type:name}); break
    case 'tsumo':case 'abort':case 'north':act({type:name}); break
    case 'chi':case 'pon':case 'kan': {
      const ms=humanTurn(game)?game.turnOptions().kans:humanOffer(game).calls.filter(c=>c.type===name).map(c=>c.meld)
      if(ms.length===1) doMeld(name,ms[0])
      else pop(chooseMeld(ms,name))
      break
    }
    case 'meld': closeDialog(); doMeld(type,key); break
  }
}
function inspectTile(btn) {
  if (!game || !humanTurn(game)) return
  const key=btn?.dataset.key
  for (const t of app.querySelectorAll('.river .tile')) {
    t.classList.toggle('same', !!key && norm(t.classList.item(1))===norm(key))
  }
  const preview=app.querySelector('.preview')
  if (preview && state.selected===null) preview.innerHTML=waitPreview(game,key || state.hint)
}
app.addEventListener('pointerover',e=>{
  if (e.pointerType!=='mouse') return
  const btn=e.target.closest('.hand-tile:enabled')
  if (btn) inspectTile(btn)
})
app.addEventListener('pointerout',e=>{
  if (e.pointerType==='mouse' && e.target.closest('.hand-tile')) inspectTile(null)
})
app.addEventListener('focusin',e=>{
  if (e.target.matches('.hand-tile:enabled')) inspectTile(e.target)
})
app.addEventListener('focusout',e=>{
  if (e.target.matches('.hand-tile')) inspectTile(null)
})
document.addEventListener('fullscreenchange',refreshTools)
document.addEventListener('click',event=>{
  const btn=event.target.closest('[data-act]')
  if(btn && !btn.disabled) handle(btn,event)
  else if(event.target===dialog) back()
  else clearLevels()
})
dialog.addEventListener('cancel',e=>{e.preventDefault(); back()})
dialog.addEventListener('change',e=>{
  const el=e.target
  if(el.dataset.key) draft[el.dataset.key]=el.type==='checkbox'?el.checked:JSON.parse(el.value)
})
document.addEventListener('keydown',e=>{
  if(dialog.open || e.key!=='Escape') return
  if (document.querySelector('.choices')) clearLevels()
  else if (game && (state.riichi || state.selected!==null)) {state=clearState();render()}
  else if (game) pop(menu(game))
})
showLobby()
