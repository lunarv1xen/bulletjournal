const assert = require('node:assert/strict')
const { rewards, mood, balance } = require('./rules')

assert.deepEqual([...rewards.day, ...rewards.week, ...rewards.month], [5,10,15,20,30,40,50,75,100])
assert.equal(mood([]), 'sleep')
const task = {period:'day', priority:1, done:true}
const tasks = [task, {...task, done:false}]
assert.equal(mood(tasks), 'happy')
assert.equal(balance(tasks), 10)
task.done = false
assert.equal(mood(tasks), 'sad')
assert.equal(balance(tasks), 0)
task.done = true
assert.equal(balance(tasks), 10)
assert.equal(mood([task]), 'happy')
