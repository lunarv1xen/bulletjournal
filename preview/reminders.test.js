const test=require('node:test')
const assert=require('node:assert/strict')
const {due,needed}=require('./reminders')
const tue=new Date(2026,11,29,18,30)
const item={enabled:true,time:'18:30',days:[2,5]}
test('snooze overrides the sent stamp only for the chosen time and grace period',()=>{
  const sent=tue.toDateString()+' 18:30'
  const later={time:item.time,at:+tue+300000}
  assert.ok(!due(item,tue,sent,later))
  assert.ok(due(item,new Date(later.at),sent,later))
  assert.ok(!due(item,new Date(later.at+31*60000),sent,later))
})
test('only Windows acceptance commits a pending batch, failures retry without duplicates',()=>{
  const queue=[],storage={reminders:JSON.stringify({dayPlan:item,dayFinish:item})}
  const context={
    window:{},desktop:true,upper:String,label:String,Date:class extends Date{constructor(){super(+tue)}},
    localStorage:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v},
    L:require('../lang/ru-ru.json'),weeklyRatings:new Map(),habits:[],diary:new Map(),
    key:String,list:()=>[],plusDays:()=>tue,notify(){},
    send(cmd,data){if(cmd==='remind')queue.push(data)}
  }
  require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('./reminders'),'utf8'),context)
  const ui=context.window
  ui.checkReminders()
  assert.equal(queue.length,1)
  assert.equal(storage.remindersSent,undefined)
  ui.reminderResult(queue[0].batch,false)
  ui.checkReminders()
  assert.equal(queue.length,2)
  ui.reminderResult(queue[0].batch,true)
  assert.equal(storage.remindersSent,undefined)
  ui.reminderResult(queue[1].batch,true)
  ui.checkReminders()
  assert.deepEqual(JSON.parse(storage.remindersSent),{dayPlan:tue.toDateString()+' 18:30'})
  assert.equal(queue.length,2)
})
test('catch up for 30 minutes and allow a rescheduled reminder',()=>{
  assert.ok(due(item,new Date(2026,11,29,19,0)))
  assert.ok(!due(item,new Date(2026,11,29,19,1)))
  assert.ok(!due(item,tue,tue.toDateString()+' 18:30'))
  assert.ok(due(item,tue,tue.toDateString()+' 17:00'))
})
test('local time, selected weekdays, month and deduplication',()=>{
  assert.ok(due(item,tue))
  assert.ok(due({...item,days:[1,2,4]},tue))
  assert.ok(!due({...item,days:[1,4]},tue))
  assert.ok(!due({...item,time:'18:31'},tue))
  assert.ok(!due({...item,enabled:false},tue))
  assert.ok(!due({...item,day:28},tue))
  assert.ok(due({...item,days:null,day:28},new Date(2026,11,28,18,30)))
  assert.ok(!due(item,tue,tue.toDateString()))
})
test('skip empty and completed lists; only suggest missing actions',()=>{
  const state={tasks:[],next:[],rated:false,habits:[],entry:{}}
  assert.equal(needed('finish',state),false)
  assert.ok(needed('plan',state))
  assert.equal(needed('habit',state),false)
  state.tasks=[{done:true}]
  assert.equal(needed('finish',state),false)
  assert.equal(needed('plan',state),false)
  state.tasks.push({done:false})
  assert.ok(needed('finish',state))
  assert.equal(needed('review',state),'review')
  state.rated=true
  assert.equal(needed('review',state),'nextWeek')
  state.next=[{}]
  assert.equal(needed('review',state),false)
  state.rated=false
  assert.equal(needed('review',state),'rateWeek')
  state.habits=[true,false]
  assert.ok(needed('habit',state))
  state.habits[1]=true
  assert.equal(needed('habit',state),false)
  state.entry={emotions:[1],note:'ok'}
  assert.equal(needed('mood',state),false)
  state.entry.note=''
  assert.equal(needed('mood',state),'writeNote')
  state.entry={note:'ok'}
  assert.equal(needed('mood',state),'markMood')
})
