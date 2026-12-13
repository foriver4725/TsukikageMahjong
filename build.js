import { build } from 'esbuild'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'

const read = file=>readFileSync(file,'utf8')
const data = file=>{
  const mime = {png:'image/png',woff:'font/woff',svg:'image/svg+xml'}[file.split('.').pop()]
  return 'data:'+mime+';base64,'+readFileSync(file).toString('base64')
}
const licenses=readdirSync('licenses').map(file=>read('licenses/'+file)).join('\n')
await build({
  entryPoints:['src/main.js'],bundle:true,target:'es2020',outfile:'game.js',
  legalComments:'eof',banner:{js:'/*!\n'+licenses+'\n*/'},
})
const css=read('style.css').replace(/url\((assets\/[\w.-]+)\)/g,(_,src)=>'url('+data(src)+')')
const script=read('game.js').replace(/<\/script/gi,'<\\/script')
const offline=read('index.html')
  .replace('./assets/emblem.svg',data('assets/emblem.svg'))
  .replace(/<link rel="preload".*\n/g,'')
  .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css+'</style>')
  .replace('<script defer src="./game.js"></script>','')
  .replace('</body>',()=>'<script>'+script+'</script>\n</body>')
writeFileSync('月影麻雀.html',offline)
