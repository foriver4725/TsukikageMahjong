import {icon,avatar,frame,title,tile} from './art.js'
import {winds} from './engine.js'

export const names=['あなた','椿','蓮','白音']
export const levels=['初級','中級','上級']
export const speedNames=['ゆっくり','標準','速い','最速']
export const lengths=['一局戦','東風戦','半荘戦']
export const fmt=n=>n.toLocaleString('ja-JP')
export const mode=cfg=>cfg.n===4?'四人麻雀':'三人麻雀'
export const closeBtn=`<button class="close plain" data-act="back" aria-label="閉じる">${icon('close')}</button>`
export const tool=(act,svg,label,show=false,extra='')=>`<button class="tool ${extra}" data-act="${act}" aria-label="${label}" title="${label}">${icon(svg)}${show?'<span>'+label+'</span>':''}</button>`
export const toolbar=(pref,game=false)=>`<nav class="tools" aria-label="操作">
  ${game?tool('speed','fast',speedNames[pref.speed],true,'speed'):tool('help','help','遊び方',true)}
  ${tool('sound',pref.sound?'sound':'mute',pref.sound?'効果音をオフにする':'効果音をオンにする')}
  ${document.fullscreenEnabled?tool('full',document.fullscreenElement?'small':'full',document.fullscreenElement?'全画面を解除':'全画面表示'):''}
  ${game?tool('menu','menu','メニュー'):''}
  </nav>`
export const panel=(label,content,extra='',close=true)=>`<div class="panel ${extra}">${frame}${close?closeBtn:''}${title(label)}${content}</div>`
const seg=(key,list,sel)=>`<div class="segmented">${list.map(([v,name])=>`<button data-act="set" data-key="${key}" data-val="${v}" aria-pressed="${v===sel}">${name}</button>`).join('')}</div>`
const row=(svg,label,body)=>`<div class="row"><div class="field">${icon(svg)}${label}</div>${body}</div>`
export const details=cfg=>`${fmt(cfg.points)}点持ち ・ 赤ドラ${cfg.red?cfg.red*(cfg.n-1)+'枚':'なし'} ・ 喰いタン${cfg.open?'あり':'なし'}`

function opponent(i,cfg){
  return `<div class="opponent">
    <div class="picture">${avatar(i)}<b>${names[i]}</b></div>
    <button class="level" data-act="levels" data-id="${i}" aria-expanded="false" aria-label="${names[i]}の強さ　${levels[cfg.levels[i-1]]}">
      <i class="bars b${cfg.levels[i-1]}"><i></i><i></i><i></i></i>${levels[cfg.levels[i-1]]}${icon('down')}
    </button>
  </div>`
}
export function lobby(cfg,pref,saved){
  return `<div class="lobby">
    <div class="landscape"></div><div class="motes">${Array.from({length:18},(_,i)=>`<i style="--x:${(i*29.4)%98}%;--y:${32+i*17%66}%;--d:${i*1.45}s"></i>`).join('')}</div>
    <div class="brand"><h1>月影麻雀</h1><span class="seal">月影</span></div>
    ${toolbar(pref)}
    <div class="panel setup">${frame}
      ${title('対局設定')}
      <div class="rows">
        ${row('users','対局人数',seg('n',[[4,'四人麻雀'],[3,'三人麻雀']],cfg.n))}
        ${row('flag','対局形式',seg('length',lengths.map((s,k)=>[k,s]),cfg.length))}
        ${row('tiles','ルール',`<button class="rules-button" data-act="rules">${icon('tune')}詳細設定${icon('right')}</button>`)}
      </div>
      <div class="divider"><span>対戦相手</span><small>NPC</small><i></i></div>
      <div class="opponents count${cfg.n}">${cfg.levels.slice(0,cfg.n-1).map((_,i)=>opponent(i+1,cfg)).join('')}</div>
      <button class="primary" data-act="room"><span>部屋を作成</span>${icon('right')}</button>
    </div>
    ${saved?`<button class="resume" data-act="resume">${icon('play')}対局を再開</button>`:''}
  </div>`
}

export function levelList(cfg,i) {
  return `<div class="choices" role="group" aria-label="強さを選択">${levels.map((v,k)=>
    `<button data-act="level" data-id="${i}" data-val="${k}" aria-pressed="${cfg.levels[i-1]===k}">${v}${cfg.levels[i-1]===k?icon('check'):''}</button>`).join('')}</div>`
}

export function room(cfg,saved) {
  const seats=names.slice(0,cfg.n).map((name,i)=>`<div class="person">
      ${avatar(i)}<span class="room-name">${name}</span>
      <span class="sub">${i?'NPC ・ '+levels[cfg.levels[i-1]]:'プレイヤー'}</span>
      ${cfg.random?'':`<b class="wind ${i===0?'east':''}">${winds[i]}</b>`}
    </div>`).join('')
  return panel('対局室',`<div class="summary">
    <h3>${mode(cfg)}　${lengths[cfg.length]}</h3>
    <p>${details(cfg)}</p>
    ${cfg.n===3?`<p>チーなし ・ 北抜き${cfg.north?'あり':'なし'} ・ ツモ損${cfg.loss?'あり':'なし'}</p>`:''}
    ${cfg.random?'<p>席順は対局開始時に決まります</p>':''}
    </div><div class="roster">${seats}</div>
    ${saved?'<p class="warn">開始すると中断中の対局は上書きされます。</p>':''}
    <div class="actions"><button class="secondary" data-act="back">設定に戻る</button><button class="primary" data-act="start">対局開始${icon('right')}</button></div>`,'room')
}

const general=cfg=>[
  ['points','持ち点',[20000,25000,30000,35000,40000,50000,100000].map(v=>[v,fmt(v)+'点'])],
  ['random','起家',[[false,'あなた'],[true,'ランダム']]],
  ['renchan','連荘',[[0,'なし'],[1,'和了連荘'],[2,'テンパイ連荘']]],
  ['ron','同時ロン',cfg.n===3?[[1,'頭ハネ'],[2,'ダブロン']]:[[1,'頭ハネ'],[2,'ダブロン・三家和流局'],[3,'トリプルロン']]],
  ['stop','オーラス止め','最終局で親が首位なら連荘せず終了'],
  ['bust','トビ終了','持ち点がマイナスになると終了'],
  ['noten','ノーテン罰符',cfg.n===4?'場に3,000点':'場に2,000点'],
  ['abort','途中流局',cfg.n===3?'九種九牌・四開槓':'九種九牌・四風連打・四家立直・四開槓'],
]
const scoring=cfg=>[
  ['red','赤ドラ',[[0,'なし'],[1,'各1枚（計'+(cfg.n-1)+'枚）'],[2,'各2枚（計'+(cfg.n-1)*2+'枚）']]],
  ['open','喰いタン','鳴いても断幺九が成立'],
  ['ippatsu','一発','立直後、鳴きのない一巡以内の和了'],
  ['ura','裏ドラ','立直で和了すると裏ドラも有効'],
  ['kandora','カンドラ','カンの成立時にドラ表示牌を追加'],
  ['kiriage','切り上げ満貫','30符4翻と60符3翻を満貫にする'],
  ['kazoe','数え役満','13翻以上を役満にする'],
  ['double','ダブル役満','国士無双十三面待ち・四暗刻単騎など'],
]
const local=cfg=>[
  ...(cfg.n===3?[
    ['north','北抜き','北を抜くとドラが1枚増え、補充牌を引く'],
    ['loss','ツモ損','子1人分の支払いを省く。オフなら残る2人で折半'],
  ]:[]),
  ['nagashi','流し満貫','流局時、捨て牌がすべて一九字牌で鳴かれていなければ満貫払い'],
  ['wheel','大車輪','筒子の2から8までをすべて対子にすると役満'],
  ['renho','人和','鳴きのない第一ツモより前のロン和了を役満にする'],
]
export function rules(cfg,tab,readonly=false) {
  const controls=[general,scoring,local][tab](cfg).map(([key,label,opts])=>{
    const isSelect=Array.isArray(opts)
    const attrs=`data-key="${key}" aria-label="${label}" ${readonly?'disabled':''}`
    return `<label class="rule-row"><span>${label}${isSelect?'':'<small>'+opts+'</small>'}</span>
    ${isSelect?`<span class="selectbox"><select ${attrs}>${opts.map(([v,text])=>`<option value="${v}" ${cfg[key]===v?'selected':''}>${text}</option>`).join('')}</select>${icon('down')}</span>`:
      `<input type="checkbox" role="switch" ${attrs} ${cfg[key]?'checked':''}>`}</label>`
  }).join('')
  return panel(readonly?'対局ルール':'ルール詳細設定',`
    <div class="tabs">${['基本・進行','役・ドラ','ローカル'].map((s,i)=>`<button data-act="tab" data-val="${i}" aria-pressed="${tab===i}">${s}</button>`).join('')}</div>
    <div class="scroll">${tab===2?`<p class="notice">${cfg.n===4?'四人麻雀':'三人麻雀は二萬〜八萬を除き、チーなし'}。一局戦は連荘なしで終了します。</p>`:''}${controls}</div>
    <div class="actions">${readonly?'<button class="primary" data-act="back">戻る</button>':
      `<button class="secondary" data-act="reset">${icon('reset')}初期設定</button><button class="primary" data-act="apply">設定を保存</button>`}</div>`,'rules')
}

export function help(){
  return panel('遊び方',`<div class="scroll instructions">
    <h3>部屋を作って対局</h3>
    <p>人数と対局形式を決め、相手の顔の下で強さを選びます。初級はときどき手を崩し、中級は手の進みを、上級は有効牌の枚数や立直への守りも考えます。</p>
    <p>一局戦は1局限り。東風戦は東場、半荘戦は東場と南場を戦い、最後に持ち点の多い人が勝ちです。同点なら起家に近い順です。</p>
    <h3>牌を引いて、1枚切る</h3>
    <p>ツモは自動です。手牌をクリックして1枚捨てます。タッチ操作では一度選び、もう一度タップして捨てます。迷ったら「ヒント」でおすすめの打牌を確認できます。テンパイになる牌にカーソルを合わせるかタップすると、待ち牌と、見えている牌を除いた残りの最大枚数を表示します。</p>
    <div class="sample">${['m1','m2','m3','p3','p4','p5','s6','s7','s8','z7','z7','z7','z1','z1'].map(t=>tile(t)).join('')}</div>
    <p>基本の和了形は、同じ牌3枚または同じ種類の連番3枚を4組と、同じ牌2枚を1組です。例の手には「中」の役があります。七対子や国士無双でも和了できます。</p>
    <h3>立直・鳴き・和了</h3>
    <p>あと1枚で完成するテンパイなら、鳴いていないときに「リーチ」を選んで光る牌を切れます。供託は1,000点。以降の打牌は自動です。</p>
    <p>相手の捨て牌は「ポン」で同じ牌を3枚、「チー」で左の人から連番を作れます。「カン」は同じ牌4枚。自分で引いて和了するのが「ツモ」、相手の牌で和了するのが「ロン」です。和了には役が必要で、ドラだけでは和了できません。</p>
    <p>自分の捨て牌に待ち牌が含まれるとフリテンになり、ロンできません。ロンを見送った場合も次の自分のツモまで、立直後ならその局の最後までフリテンです。</p>
    <h3>三人麻雀</h3><p>二萬〜八萬を除き、チーはありません。一萬が表示牌なら九萬がドラです。北抜きが有効なら「北抜き」で北をドラにし、1枚補充できます。</p>
    <h3>対局中の操作</h3><p>右上で進行速度と効果音を変更できます。「鳴きなし」はチー・ポン・大明槓を自動で見送ります。メニューから中断すると同じブラウザで再開できます。</p>
  </div><button class="primary" data-act="back">閉じる</button>`,'help-panel')
}
