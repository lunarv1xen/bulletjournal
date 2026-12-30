const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const path=require('node:path')

test('download, defer, then install only on explicit confirmation',()=>{
  const commands=[]
  const notice={hidden:true,firstElementChild:{},lastElementChild:{}}
  const elements={'#update-notice':notice,'#apply-update':{},'#later':{}}
  const dialog={open:false,close(){this.open=false}}
  const context={
    L:require('../lang/ru-ru.json'),desktop:{version:'1.4.0'},dialog,
    checkReminders(){},updateTimer(){},
    send:cmd=>commands.push(cmd),$:id=>elements[id],
    modal(){dialog.open=true;elements['#update-panel']={}}
  }
  elements['#content']={childElementCount:1}
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'updates.js'),'utf8'),context)
  assert.equal(commands.shift(),'ready')
  assert.deepEqual(commands,['checkUpdate'])
  context.updateStatus('failed')
  assert.equal(notice.hidden,true)
  context.updateStatus('1.5.0')
  assert.equal(notice.hidden,false)
  notice.firstElementChild.onclick()
  elements['#later'].onclick()
  assert.equal(dialog.open,false)
  assert.deepEqual(commands,['checkUpdate'])
  context.showUpdates()
  elements['#apply-update'].onclick()
  assert.deepEqual(commands,['checkUpdate','installUpdate'])
})
