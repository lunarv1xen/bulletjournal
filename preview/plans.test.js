const test=require('node:test')
const assert=require('node:assert/strict')
const {repeatDates,streak}=require('./plans')
test('monthly repeats clamp to February without changing the original day',()=>{
  assert.deepEqual(repeatDates(new Date(2028,0,31),30,2).map(d=>d.getDate()),[29,31])
  assert.equal(repeatDates(new Date(2026,11,30),7,1)[0].getFullYear(),2027)
})
test('a streak can still continue today',()=>{
  const days=new Set(['2026-11-30','2026-11-31'])
  assert.equal(streak(days,new Date(2027,0,1)),2)
  assert.equal(streak(days,new Date(2027,0,2)),0)
})
