import {readFileSync,writeFileSync,cpSync} from 'node:fs'
import {createHash} from 'node:crypto'
cpSync('pwa','dist',{recursive:true})
const html=readFileSync('dist/index.html','utf8').replace('<head>',`<head>
<link rel="manifest" href="./manifest.webmanifest">
<link rel="apple-touch-icon" href="./icon-192.png">
<script>
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
 window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.error))
}
</script>`)
writeFileSync('dist/index.html',html)
const hash=createHash('sha256').update(html)
for(const file of ['icon-192.png','icon-512.png','manifest.webmanifest'])hash.update(readFileSync('pwa/'+file))
writeFileSync('dist/sw.js',readFileSync('pwa/sw.js','utf8').replace('__BUILD__',hash.digest('hex').slice(0,16)))
