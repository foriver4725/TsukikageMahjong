import {meldTiles} from './engine.js'

const paths={
  sound:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5zM15 8q4 4 0 8M18.5 4.5q7 7.5 0 15"/>',
  mute:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5zM16 9l6 6m0-6-6 6"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9c0-4.4 6.5-4.4 6.5 0 0 2.6-3.5 2-3.5 5"/><circle cx="12" cy="17.4" r=".55"/>',
  book:'<path d="M2 5q5-2 10 1 5-3 10-1v15q-5-2-10 1-5-3-10-1zM12 6v15M5 9l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1"/>',
  full:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  small:'<path d="M9 3v6H3m12-6v6h6m0 6h-6v6m-6 0v-6H3"/>',
  users:'<circle cx="9" cy="7.5" r="3.3"/><path d="M2 20v-1.5c0-7 14-7 14 0V20zM16 4.5a3.3 3.3 0 0 1 0 6.2m1.5 3.2c4 .5 4.5 3 4.5 6h-3"/>',
  flag:'<path d="M5 22V3m0 1c6-5 9 5 16 0v10c-7 5-10-5-16 0"/>',
  tiles:'<rect x="10" y="6.5" width="11" height="15" rx="2"/><path d="M7 18.5l-1 .2q-1.8.2-2-1.6L2 6a2 2 0 0 1 1.7-2.4L11 2.3q2-.3 2.3 1.8"/><circle cx="15.5" cy="14" r="2"/>',
  tune:'<path d="M3 6h3m4 0h11M3 12h11m4 0h3M3 18h3m4 0h11"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  bot:'<path d="M5 20v-1.5a7 5 0 0 1 14 0V20z"/><circle cx="12" cy="7" r="4.2"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  right:'<path d="m9 5 7 7-7 7"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>',
  check:'<path d="m4 12 5 5 11-11"/>',
  menu:'<path d="M3 5h18M3 12h18M3 19h18"/>',
  light:'<path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 21h4"/>',
  fast:'<path d="m3 5 9 7-9 7zm9 0 9 7-9 7z"/>',
  reset:'<path d="M3.5 10a8.5 8.5 0 1 1 .5 6M3 4v6h6"/>',
  home:'<path d="M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9"/>',
  play:'<path d="m6 4 13 8-13 8z" fill="currentColor"/>',
  flower:'<path d="M12 12C3.5 5 11 0 12 3c1-3 8.5 2 0 9C18 2 24 9 21 10c3 2-3 8-9 2C23 15 18 23 16 20c-1 3-7 0-4-8C15 20 9 23 8 20c-2 3-7-5 4-8C6 18 0 12 3 10 0 9 6 2 12 12z" fill="currentColor"/>',
}
export const icon = name=>`<svg class="icon ${name}" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`
export const flourish = `<svg class="flourish" viewBox="0 0 102 18" aria-hidden="true"><g fill="currentColor"><path d="M0 9 70 8v2zM94 5l4 4-4 4-4-4z"/><path fill="none" stroke="currentColor" d="m66 9 9-5 8 5-8 5zM73 9l9-7 9 7-9 7z"/></g></svg>`
export const corner = `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="M1 35V13h12V1h22M6 27V6h21M1 19h18V1"/><path fill="currentColor" stroke="none" d="m2 2 7 2-5 5zm11 11 4-1-1 4-4 1zM1 38V26l2 5zm37-37H26l5 2z"/></svg>`
export const frame = '<div class="corners">'+corner.repeat(4)+'</div>'
export const title = s=>`<h2 class="headline">${flourish}<span>${s}</span>${flourish}</h2>`
export const avatar = i=>`<span class="portrait face${i}"></span>`
const red='#c21d20',blue='#152e50',green='#006948'
const num='〇一二三四五六七八九'
export function tileName(t) {
  if (t==='back') return '伏せ牌'
  if (t[0]==='z') return ' 東南西北白發中'[t[1]]
  return (t[1]==='0'?'赤':'')+num[+t[1]||5]+({m:'萬',p:'筒',s:'索'}[t[0]])
}
function glyph(v,y,size,fill) {
  return `<text x="20" y="${y}" text-anchor="middle" font-family="Mincho, serif" font-weight="800" fill="${fill}" stroke="${fill}" stroke-width=".42" font-size="${size}">${v}</text>`
}
const pos = [
  [],[[20,27]],[[20,15],[20,39]],[[10,10],[20,27],[30,44]],
  [[11,15],[29,15],[11,39],[29,39]],[[10,10],[30,10],[20,27],[10,44],[30,44]],
  [11,27,43].flatMap(y=>[[11,y],[29,y]]),
  [[8,7],[20,13],[32,19],[12,31],[28,31],[12,46],[28,46]],
  [8,21,34,47].flatMap(y=>[[11,y],[29,y]]),
  [10,27,44].flatMap(y=>[[7,y],[20,y],[33,y]]),
]
function circle(x,y,r,c) {
  return `<g transform="translate(${x},${y}) scale(${r/10})" fill="${c}"><circle r="10"/><circle r="6.1" fill="none" stroke="#fff8db" stroke-width="1.4"/><circle r="2.2" fill="#fff8db"/><circle r="7.7" fill="none" stroke="#fff9ce" stroke-dasharray="1 3" stroke-width=".9"/></g>`
}
function pip(n,isRed) {
  if (n===1) return circle(20,27,17,blue)+circle(20,27,9,green)+circle(20,27,5,red)
  const colors = ['','','bg','bgr','bggb','bgrgb','ggrrrr','gggrrrr','bbbbbbbb','gggrrrbbb']
  return pos[n].map(([x,y],k)=>circle(x,y,n<3?9.7:n<6?7.9:n===6?7.2:n===7&&k>=3?6.9:5.8,
    isRed ? red : {r:red,b:blue,g:green}[colors[n][k]])).join('')
}
function bamboo(n,isRed) {
  if (n===1) return `<path fill="${green}" d="M16 12Q4 4 2 9l6 1-4 3 7-1-8 5 12-3Q11 26 31 35L20 50l-3-5-5 6 4-15Q6 32 9 21L3 28q-3-6 13-16"/><path fill="${blue}" d="M13 18Q18 6 25 6l8 4-7 1c-8 6 3 8 6 13q3 5-1 10-15-3-18-16"/><path fill="${red}" d="m25 6 1-5-6 3-2-2-2 8zM11 23q12 10 18 11-15-1-18-11"/><circle fill="white" cx="23" cy="9" r="1.5"/><path stroke="${green}" stroke-width="2" fill="none" d="m8 49 4-13m12 13 9-13M3 45l3-10"/>`
  const coords = n===3?[[20,14],[10,39],[30,39]]:n===8?
    [[8,14,24],[18,14,-24],[22,40,24],[32,40,-24],[8,40,-24],[18,40,24],[22,14,-24],[32,14,24]]:pos[n]
  return coords.map(([x,y,a],k)=>{
    const color = isRed || (n===5&&k===2) || (n===7&&k<3) || (n===9&&k%3===1) ? red : green
    const height = [0,0,1.25,1.18,1.12,.82,.82,.65,1.18,.82][n]
    return `<g transform="translate(${x},${y}) rotate(${a||0}) scale(${n===8?.7:n<5?1.3:1} ${height})" fill="${color}"><rect x="-3.4" y="-8.5" width="6.8" height="17" rx="1.8"/><path stroke="${color}" stroke-linecap="round" stroke-width="2.2" d="M-3.6-7h7.2M-3.6 0h7.2M-3.6 7h7.2"/><path stroke="#fff6d5" stroke-width="1.1" d="M-1.2-5v4m0 2v4"/></g>`
  }).join('')
}
function art(t) {
  const s=t[0],n=+t[1]||5,isRed=t[1]==='0'
  if (s==='m') return glyph(num[n],23,26,isRed?red:blue)+glyph('萬',50,28,red)
  if (s==='p') return pip(n,isRed)
  if (s==='s') return bamboo(n,isRed)
  return n===5 ? '' : glyph(tileName(t),40,36,n===7?red:n===6?green:blue)
}
const cached={}
export function tile(t,cls='') {
  t=t==='back'?t:t.slice(0,2)
  if (!cached[t]) cached[t]=t==='back'?'':`<svg viewBox="0 0 40 54" aria-hidden="true">${art(t)}</svg>`
  return `<span class="tile ${t} ${cls}" role="img" aria-label="${tileName(t)}" title="${tileName(t)}">${cached[t]}</span>`
}
export function meld(m) {
  const closed=/\d{4}$/.test(m), list=meldTiles(m)
  const dir=m.match(/[+=-]/)?.[0]
  const src=m.search(/[+=-]/)-2, to=dir==='-'?0:dir==='='?1:list.length-1
  if (!closed) list.splice(to,0,...list.splice(src,1))
  return `<span class="meld">${list.map((t,i)=>tile(closed&&(i===0||i===3)?'back':t, !closed&&i===to?'sideways':'')).join('')}</span>`
}
