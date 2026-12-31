const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const L=require('../lang/ru-ru.json')
function panel(){
  const sent=[],elements={'#error':{},'#backup-pin input':{focus(){}}}
  const ui={L,desktop:true,locked:false,dialog:{open:true},icon:()=>'',sent,
    $:key=>elements[key],send:(cmd,data)=>sent.push({cmd,...data}),
    modal(title,html){
      ui.html=html
      for(const [,id] of html.matchAll(/id="([^"]+)"/g))elements['#'+id]={focus(){}}
    }}
  vm.runInNewContext(require('node:fs').readFileSync(require.resolve('./backups'),'utf8'),ui)
  ui.showBackups()
  return ui
}
test('backup dates are local, and only explicit confirmation restores the selected copy',()=>{
  const ui=panel(),name='journal-20800.json'
  ui.receiveBackups([{name,created:+new Date(2026,11,31,16,30)}])
  assert.match(ui.html,/31 декабря 2026/)
  assert.match(ui.html,/16:30/)
  ui.$('#copy0').onclick()
  assert.deepEqual(ui.sent,[{cmd:'backups'}])
  ui.$('#restore').onclick()
  assert.equal(ui.sent[1].name,name)
  assert.equal(ui.sent[1].cmd,'restore')
  assert.ok(ui.$('#restore').disabled)
  ui.restoreFailed()
  assert.ok(ui.$('#error').textContent)
  assert.equal(ui.$('#restore').disabled,false)
})
test('missing backups, read errors and a locked diary have distinct states',()=>{
  const ui=panel()
  ui.receiveBackups([])
  assert.ok(ui.html.includes(L.noBackups))
  ui.receiveBackups(null)
  assert.ok(ui.html.includes(L.backupsFailed))
  ui.locked=true
  ui.receiveBackups([{name:'journal-1.json',created:Date.now()}])
  assert.ok(ui.html.includes(L.unlockRestore))
  assert.equal(ui.sent.length,1)
})
test('a protected copy can request a PIN without retaining the submitted code',()=>{
  const ui=panel()
  ui.receiveBackups([{name:'journal-1.json',created:Date.now()}])
  ui.$('#copy0').onclick()
  ui.$('#restore').onclick()
  ui.restoreFailed(true)
  const input=ui.$('#backup-pin input')
  assert.ok(input.required)
  input.value='0234'
  input.reportValidity=()=>true
  ui.$('#restore').onclick()
  assert.equal(ui.sent.at(-1).pin,'0234')
  assert.equal(input.value,'')
})
