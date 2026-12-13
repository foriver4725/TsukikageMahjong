import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const types = {html:'text/html', js:'text/javascript', css:'text/css', png:'image/png', woff:'font/woff', svg:'image/svg+xml'}
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  const file = path === '/' ? 'index.html' : path.slice(1)
  try {
    if (!/^(index\.html|game\.js|style\.css|assets\/[\w.-]+)$/.test(file)) throw Error()
    const body = await readFile(fileURLToPath(new URL('./'+file, import.meta.url)))
    res.writeHead(200, { 'Content-Type':types[file.split('.').pop()] || 'application/octet-stream', 'Cache-Control':'no-cache' })
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
}).listen(Number(process.env.PORT) || 4173, '127.0.0.1', function () {
  console.log('月影麻雀  http://127.0.0.1:'+this.address().port)
})
