const fs = require('node:fs')
const read = name => fs.readFileSync(__dirname+'/src/'+name,'utf8')
const scripts = ['decks','engine','icons','artprompts','duel','online','academy','arena','tournament','share','replay','horizon','living-art','effects','app']
const styles = ['style','navigation','academy','arena','tournament','replay','effects']
const profiles = read('lookup.json').replaceAll('<','\\u003c')
let html = read('page.html')
  .replace('/*APP*/',()=> 'const profiles='+profiles+';\n'+scripts.map(name=>read(name+'.js')).join('\n;\n'))
  .replace('/*CSS*/',()=>styles.map(name=>read(name+'.css')).join('\n'))
for (const asset of ['sky','grid']) {
  html=html.replace('@@'+asset,fs.readFileSync(__dirname+'/src/'+asset+'.webp').toString('base64'))
}
fs.mkdirSync(__dirname+'/dist',{recursive:true})
fs.writeFileSync(__dirname+'/dist/index.html',html)
