use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Period {
    Day,
    Week,
    Month,
}
#[derive(Clone, Copy, Serialize, Deserialize)]
#[serde(try_from = "u8", into = "u8")]
pub enum Priority {
    Low,
    Medium,
    High,
}

impl TryFrom<u8> for Priority {
    type Error = &'static str;
    fn try_from(index: u8) -> Result<Self, Self::Error> {
        [Self::Low, Self::Medium, Self::High]
            .get(index as usize)
            .copied()
            .ok_or(crate::lang::text("priority"))
    }
}
impl From<Priority> for u8 {
    fn from(priority: Priority) -> u8 {
        priority as u8
    }
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Mood {
    #[serde(rename = "sleep")]
    Resting,
    Sad,
    Happy,
}

pub fn reward(period: Period, priority: Priority) -> u32 {
    let amounts = match period {
        Period::Day => [5, 10, 15],
        Period::Week => [20, 30, 40],
        Period::Month => [50, 75, 100],
    };
    amounts[priority as usize]
}

pub fn mood(today: &[bool]) -> Mood {
    if today.is_empty() {
        Mood::Resting
    } else if today.iter().filter(|&&done| done).count() >= today.len().div_ceil(2) {
        Mood::Happy
    } else {
        Mood::Sad
    }
}

pub fn amounts(period: Period) -> [u32; 3] {
    [Priority::Low, Priority::Medium, Priority::High].map(|p| reward(period, p))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rewards_increase_with_priority_and_period() {
        let mut last = 0;
        for period in [Period::Day, Period::Week, Period::Month] {
            for priority in [Priority::Low, Priority::Medium, Priority::High] {
                let value = reward(period, priority);
                assert!(value > last);
                last = value;
            }
        }
    }

    #[test]
    fn mood_depends_on_today() {
        assert_eq!(mood(&[]), Mood::Resting);
        assert_eq!(mood(&[true, false, false]), Mood::Sad);
        assert_eq!(mood(&[true, false]), Mood::Happy);
        assert_eq!(mood(&[true]), Mood::Happy);
    }
}
