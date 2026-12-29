const test = require('node:test')
const assert = require('node:assert/strict')
const { Pomodoro } = require('./pomodoro')
const minute = 60000

test('focus pauses immediately and resumes with the exact remaining time', () => {
  const timer = new Pomodoro()
  assert.equal(timer.remaining, 25 * minute)
  timer.toggle(0)
  timer.toggle(12345)
  assert.equal(timer.paused, true)
  timer.tick(30 * minute)
  assert.equal(timer.remaining, 25 * minute - 12345)
  timer.toggle(30 * minute)
  timer.tick(55 * minute - 12345)
  assert.equal(timer.phase, 'short')
  assert.equal(timer.remaining, 5 * minute)
  assert.ok(timer.running)
})

test('stop goes to a running break; paused break can resume or skip', () => {
  const timer = new Pomodoro()
  timer.toggle(0)
  timer.toggle(100)
  timer.finishPaused(200)
  assert.equal(timer.phase, 'short')
  assert.equal(timer.completed, 0)
  timer.toggle(1200)
  assert.equal(timer.remaining, 299000)
  timer.toggle(5000)
  timer.toggle(7000)
  assert.equal(timer.remaining, 297000)
  timer.finishPaused(8000)
  assert.equal(timer.phase, 'focus')
  assert.equal(timer.remaining, 25 * minute)
  assert.ok(!timer.running && !timer.paused)
})

test('every fourth full focus leads directly to a long break, even across cycles', () => {
  const timer = new Pomodoro()
  let now = 0
  for(let i=1;i<=8;i++){
    timer.toggle(now)
    now += 25 * minute
    timer.tick(now)
    const long = i%4===0
    assert.equal(timer.phase, long ? 'long' : 'short')
    assert.equal(timer.remaining, (long ? 15 : 5) * minute)
    now += timer.remaining
    timer.tick(now)
    assert.equal(timer.phase, 'focus')
    assert.equal(timer.completed, i%4)
    assert.ok(!timer.running)
  }
})

test('a late update accounts for time in the break and never starts unattended focus', () => {
  const timer = new Pomodoro()
  timer.toggle(0)
  timer.tick(27 * minute)
  assert.equal(timer.remaining, 3 * minute)
  timer.tick(100 * minute)
  assert.equal(timer.completed, 1)
  assert.equal(timer.remaining, 25 * minute)
  assert.ok(!timer.running)
})

test('stopping the fourth focus keeps the count; skipping a long break resets it', () => {
  const timer = new Pomodoro()
  for(let n=0;n<3;n++){
    timer.toggle(n*30*minute)
    timer.tick((n+1)*30*minute)
  }
  timer.toggle(90*minute)
  timer.toggle(91*minute)
  timer.finishPaused(92*minute)
  assert.equal(timer.phase, 'short')
  assert.equal(timer.completed, 3)
  timer.tick(97*minute)
  timer.toggle(97*minute)
  timer.longMinutes = 20
  timer.tick(122*minute)
  assert.equal(timer.phase, 'long')
  assert.equal(timer.remaining, 20*minute)
  timer.toggle(123*minute)
  timer.finishPaused(124*minute)
  assert.equal(timer.completed, 0)
  assert.equal(timer.remaining, 25*minute)
})
