const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const path=require('node:path')

const source=fs.readFileSync(path.join(__dirname,'journal.js'),'utf8')
for(const name of ['title','habit']){
  test(`${name}: accept multilingual names and reject whitespace`,()=>{
    const line=source.split('\n').find(s=>s.includes(`<input name="${name}"`))
    const html=vm.runInNewContext('`'+line+'`',{L:{},task:null,habit:null,escapeText:s=>s})
    const pattern=new RegExp(`^(?:${html.match(/pattern="([^"]+)"/)[1]})$`,'u')
    for(const text of ['Прибраться','Пить воду','Read 20 pages','散歩','  🌙  '])assert.ok(pattern.test(text),text)
    for(const text of ['','   ','\t','\u00a0'])assert.ok(!pattern.test(text))
  })
}
