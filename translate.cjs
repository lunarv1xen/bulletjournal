const fs=require('node:fs')
const assert=require('node:assert/strict')
const base=require('./lang/ru-ru.json')
const code=process.argv[2]||'ru-ru'
assert(/^[a-z0-9-]+$/.test(code))
const L=require(`./lang/${code}.json`)
assert.deepEqual(Object.keys(L).sort(),Object.keys(base).sort())
assert.equal(new Intl.Locale(L.locale).toString().toLowerCase(),code)
for(const [key,value] of Object.entries(L)){
  assert(typeof value==='string' && value.trim() && !/[<>"]/.test(value),key)
  assert.deepEqual(value.match(/\{[^}]*\}/g)?.sort(),base[key].match(/\{[^}]*\}/g)?.sort(),key)
}
for(const file of ['Превью.html',...['journal','plans','medals','timer','shop','feelings','reminders','backups','updates'].map(n=>`preview/${n}.js`)]){
  const source=fs.readFileSync(file,'utf8')
  for(const [,key] of source.matchAll(/(?:\bL\.|\bbase\.|\{\{)(\w+)/g))assert(Object.hasOwn(L,key),key)
}
fs.writeFileSync('preview/messages.js',`const base=${JSON.stringify(base)}, L=${JSON.stringify(L)};\n`)
console.log(`${L.locale}: ${Object.keys(L).length} OK`)
