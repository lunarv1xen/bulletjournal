const desktop = globalThis.journalApp
const rewards = desktop?.rewards ?? { day:[5,10,15], week:[20,30,40], month:[50,75,100] }
const reward = task => rewards[task.period][task.priority]
const balance = tasks => tasks.reduce((sum,t) => sum + (t.done ? reward(t) : 0), 0)
const completed = tasks => tasks.filter(t => t.done).length
const mood = tasks => tasks.length === 0 ? 'sleep' : completed(tasks)*2 >= tasks.length ? 'happy' : 'sad'
if (typeof module !== 'undefined') module.exports = { rewards, mood, balance }
