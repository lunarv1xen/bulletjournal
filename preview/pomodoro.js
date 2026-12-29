const focusTime = 25 * 60000
const shortBreak = 5 * 60000

class Pomodoro {
  phase = 'focus'
  completed = 0
  longMinutes = 15
  remaining = focusTime
  deadline = null
  paused = false

  get running() { return this.deadline !== null }

  toggle(now) {
    if (this.running) {
      this.tick(now)
      if (!this.running) return
      this.deadline = null
      this.paused = true
    } else {
      this.deadline = now + this.remaining
      this.paused = false
    }
  }

  tick(now) {
    if (!this.running) return
    // Keep the original transition time when Windows wakes or the tab was inactive.
    if (now >= this.deadline && this.phase === 'focus') {
      this.completed++
      this.startBreak(this.deadline, this.completed === 4)
    }
    if (now >= this.deadline) this.ready()
    else this.remaining = this.deadline - now
  }

  finishPaused(now) {
    if (!this.paused) return
    if (this.phase === 'focus') this.startBreak(now, false)
    else this.ready()
  }

  startBreak(now, long) {
    this.phase = long ? 'long' : 'short'
    this.remaining = long ? this.longMinutes * 60000 : shortBreak
    this.deadline = now + this.remaining
    this.paused = false
  }

  ready() {
    this.completed %= 4
    this.phase = 'focus'
    this.remaining = focusTime
    this.deadline = null
    this.paused = false
  }
}

if (typeof module !== 'undefined') module.exports = { Pomodoro }
