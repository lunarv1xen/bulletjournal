use serde::{Deserialize, Serialize};

const MINUTE: u64 = 60_000;

#[derive(Clone, Copy, PartialEq, Debug, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Phase {
    Focus,
    Short,
    Long,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Timer {
    pub phase: Phase,
    pub remaining: u64,
    pub completed: u8,
    #[serde(default)]
    pub focus_total: u32,
    pub long_minutes: u8,
    pub paused: bool,
    #[serde(skip)]
    end: Option<u64>,
}

impl Default for Timer {
    fn default() -> Self {
        Self {
            phase: Phase::Focus,
            remaining: 25 * MINUTE,
            completed: 0,
            focus_total: 0,
            long_minutes: 15,
            paused: false,
            end: None,
        }
    }
}

impl Timer {
    pub fn running(&self) -> bool {
        self.end.is_some()
    }

    pub fn toggle(&mut self, now: u64) {
        if self.running() {
            self.tick(now);
            self.paused = self.end.take().is_some();
        } else {
            self.end = Some(now + self.remaining);
            self.paused = false;
        }
    }

    pub fn tick(&mut self, now: u64) {
        let Some(end) = self.end else { return };
        if now < end {
            self.remaining = end - now;
        } else if self.phase == Phase::Focus {
            self.completed += 1;
            self.focus_total = self.focus_total.saturating_add(1);
            self.start_break(end, self.completed == 4);
            self.tick(now);
        } else {
            self.ready()
        }
    }

    pub fn finish(&mut self, now: u64) {
        if !self.paused {
            return;
        }
        if self.phase == Phase::Focus {
            self.start_break(now, false)
        } else {
            self.ready()
        }
    }

    fn start_break(&mut self, now: u64, long: bool) {
        self.phase = if long { Phase::Long } else { Phase::Short };
        self.remaining = if long { self.long_minutes as u64 } else { 5 } * MINUTE;
        self.end = Some(now + self.remaining);
        self.paused = false;
    }

    fn ready(&mut self) {
        self.completed %= 4;
        self.remaining = 25 * MINUTE;
        self.phase = Phase::Focus;
        self.end = None;
        self.paused = false;
    }

    pub fn valid(&self) -> bool {
        (6..=99).contains(&self.long_minutes)
            && (1..=99 * MINUTE).contains(&self.remaining)
            && match self.phase {
                Phase::Long => self.completed == 4,
                Phase::Short => self.completed < 4 && self.remaining <= 5 * MINUTE,
                Phase::Focus => self.completed < 4 && self.remaining <= 25 * MINUTE,
            }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn two_full_cycles() {
        let mut timer = Timer::default();
        let mut now = 0;
        for n in 1..=8 {
            timer.toggle(now);
            now += 25 * MINUTE;
            timer.tick(now);
            assert_eq!(
                timer.phase,
                if n % 4 == 0 {
                    Phase::Long
                } else {
                    Phase::Short
                }
            );
            assert_eq!(
                timer.remaining,
                if n % 4 == 0 { 15 * MINUTE } else { 5 * MINUTE }
            );
            now += timer.remaining;
            timer.tick(now);
            assert_eq!(timer.completed, n % 4);
            assert_eq!(timer.focus_total, u32::from(n));
            assert_eq!(timer.remaining, 25 * MINUTE);
            assert!(!timer.running());
        }
    }

    #[test]
    fn pause_resume_stop_and_skip() {
        let mut timer = Timer::default();
        timer.toggle(0);
        timer.toggle(1234);
        timer.tick(8000);
        assert_eq!(timer.remaining, 25 * MINUTE - 1234);
        timer.toggle(9000);
        timer.toggle(11000);
        assert_eq!(timer.remaining, 25 * MINUTE - 3234);
        timer.finish(11000);
        assert_eq!(timer.completed, 0);
        assert!(timer.running());
        timer.toggle(12000);
        assert_eq!(timer.remaining, 5 * MINUTE - 1000);
        timer.finish(15000);
        assert_eq!(timer.phase, Phase::Focus);
        assert!(!timer.running());
    }

    #[test]
    fn sleep_does_not_count_an_extra_focus() {
        let mut timer = Timer::default();
        timer.toggle(0);
        timer.tick(27 * MINUTE);
        assert_eq!(timer.remaining, 3 * MINUTE);
        timer.tick(90 * MINUTE);
        assert_eq!(timer.completed, 1);
        assert!(!timer.running());
    }
}
