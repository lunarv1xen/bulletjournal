use crate::{
    rules::{self, Mood, Period, Priority},
    timer::Timer,
};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::{self, Write},
    path::Path,
};

#[derive(Serialize, Deserialize)]
pub struct Task {
    name: String,
    date: String,
    period: Period,
    priority: Priority,
    done: bool,
}

#[derive(Serialize, Deserialize)]
pub struct Habit {
    name: String,
    days: Vec<String>,
    picture: u8,
}

#[derive(Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum Track {
    #[default]
    None,
    Pads,
    File,
}

pub const PRICES: [u64; 6] = [15, 25, 35, 45, 60, 75];

#[derive(Serialize, Deserialize, Default)]
struct Pet {
    counts: [u32; 6],
    shown: Option<usize>,
    secret: bool,
}

#[derive(Serialize, Deserialize, Default)]
struct Pets {
    active: usize,
    friends: [Pet; 3],
}

impl Pets {
    fn spent(&self) -> u64 {
        self.friends
            .iter()
            .flat_map(|p| p.counts.into_iter().zip(PRICES))
            .map(|(n, price)| u64::from(n) * price)
            .sum()
    }
}

#[derive(Serialize, Deserialize, Default)]
pub struct Data {
    tasks: Vec<Task>,
    pub habits: Vec<Habit>,
    theme: i8,
    track: Track,
    #[serde(default)]
    pets: Pets,
    #[serde(default)]
    ratings: std::collections::BTreeMap<String, u8>,
}

impl Data {
    pub fn valid(&self) -> bool {
        let valid_name = |s: &str, n| !s.trim().is_empty() && s.chars().count() <= n;
        let date = |s: &str| {
            (5..=16).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_digit() || b == b'-')
        };
        (-1..=4).contains(&self.theme)
            && self
                .ratings
                .iter()
                .all(|(week, score)| date(week) && (1..=5).contains(score))
            && self.pets.active < self.pets.friends.len()
            && self.pets.friends.iter().all(|p| {
                p.shown
                    .is_none_or(|i| p.counts.get(i).is_some_and(|&n| n > 0))
            })
            && self
                .tasks
                .iter()
                .all(|t| valid_name(&t.name, 150) && date(&t.date))
            && self
                .habits
                .iter()
                .all(|h| valid_name(&h.name, 60) && h.picture < 6 && h.days.iter().all(|d| date(d)))
    }
}

#[derive(Serialize, Deserialize, Default)]
#[serde(deny_unknown_fields)]
pub struct Journal {
    #[serde(default)]
    pub diary: crate::diary::Diary,
    pub data: Data,
    pub timer: Timer,
}

impl Journal {
    pub fn accepts(&self, data: &Data) -> bool {
        data.valid()
            && data.pets.spent() <= self.data.pets.spent() + self.balance()
            && data
                .pets
                .friends
                .iter()
                .zip(&self.data.pets.friends)
                .all(|(new, old)| new.counts.iter().zip(old.counts).all(|(&n, o)| n >= o))
    }

    pub fn balance(&self) -> u64 {
        self.data
            .tasks
            .iter()
            .filter(|t| t.done)
            .map(|t| u64::from(rules::reward(t.period, t.priority)))
            .sum::<u64>()
            .saturating_sub(self.data.pets.spent())
    }

    pub fn mood(&self, today: &str) -> Mood {
        let done: Vec<_> = self
            .data
            .tasks
            .iter()
            .filter(|t| t.period == Period::Day && t.date == today)
            .map(|t| t.done)
            .collect();
        rules::mood(&done)
    }

    pub fn load(path: &Path) -> io::Result<Self> {
        let bytes = match fs::read(path) {
            Ok(data) => data,
            Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(Self::default()),
            Err(e) => return Err(e),
        };
        let mut journal: Self = serde_json::from_slice(&bytes)?;
        if !journal.data.valid() || !journal.timer.valid() {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                crate::lang::text("corrupt"),
            ));
        }
        journal.timer.paused |= journal.timer.phase != crate::timer::Phase::Focus
            || journal.timer.remaining < 25 * 60_000;
        Ok(journal)
    }

    pub fn save(&self, path: &Path) -> io::Result<()> {
        let tmp = path.with_extension("tmp");
        let mut out = fs::File::create(&tmp)?;
        out.write_all(&serde_json::to_vec(self)?)?;
        out.sync_all()?;
        drop(out);
        fs::rename(tmp, path)?;
        backup(path);
        Ok(())
    }
}

pub fn backup(path: &Path) {
    use std::time::{SystemTime, UNIX_EPOCH};
    static WARNED: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
    if path.file_name() != Some(std::ffi::OsStr::new("journal.json")) || !path.exists() {
        return;
    }
    let day = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
        / 86400;
    if snapshot(path, day).is_err() && !WARNED.swap(true, std::sync::atomic::Ordering::Relaxed) {
        crate::ui::alert(crate::lang::text("backupError"));
    }
}

fn snapshot(path: &Path, day: u64) -> io::Result<()> {
    let folder = path.with_file_name("Backups");
    let target = folder.join(format!("journal-{day}.json"));
    if target.try_exists()? {
        return Ok(());
    }
    fs::create_dir_all(&folder)?;
    let tmp = target.with_extension("tmp");
    fs::copy(path, &tmp)?;
    Journal::load(&tmp)?;
    fs::rename(tmp, &target)?;
    let mut copies = Vec::new();
    for file in fs::read_dir(&folder)? {
        let file = file?;
        if let Some(name) = file.file_name().to_str()
            && let Some(n) = name
                .strip_prefix("journal-")
                .and_then(|s| s.strip_suffix(".json"))
                .and_then(|s| s.parse::<u64>().ok())
            && name == format!("journal-{n}.json")
            && file.file_type()?.is_file()
        {
            copies.push((n, file.path()));
        }
    }
    copies.sort_unstable();
    for (_, old) in copies.iter().take(copies.len().saturating_sub(7)) {
        fs::remove_file(old)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn legacy_journal_and_pet_purchases() {
        let mut old = serde_json::to_value(Journal::default()).unwrap();
        old["data"].as_object_mut().unwrap().remove("pets");
        let mut j: Journal = serde_json::from_value(old).unwrap();
        assert_eq!(j.data.pets.active, 0);
        j.data.tasks.push(Task {
            period: Period::Month,
            priority: Priority::High,
            date: "2026-11-1".into(),
            done: true,
            name: "Планы".into(),
        });
        let mut data: Data =
            serde_json::from_value(serde_json::to_value(&j.data).unwrap()).unwrap();
        data.pets.active = 1;
        data.pets.friends[1].counts[2] = 2;
        data.pets.friends[1].shown = Some(2);
        assert!(j.accepts(&data));
        j.data = data;
        let mut restored: Journal =
            serde_json::from_slice(&serde_json::to_vec(&j).unwrap()).unwrap();
        assert_eq!(restored.balance(), 30);
        assert_eq!(restored.data.pets.friends[1].shown, Some(2));
        restored.data.pets.friends[1].counts[2] += 1;
        assert!(!j.accepts(&restored.data));
        j.data.tasks[0].done = false;
        assert_eq!(j.balance(), 0);
        assert!(j.accepts(&j.data));
        j.data.pets.friends[0].shown = Some(6);
        assert!(!j.data.valid());
    }

    #[test]
    fn snapshots_keep_seven_and_preserve_first_save() {
        let dir = std::env::temp_dir().join(format!("bj-snapshot-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let path = dir.join("test.json");
        Journal::default().save(&path).unwrap();
        for day in 1..=9 {
            snapshot(&path, day).unwrap();
        }
        fs::write(&path, "{").unwrap();
        snapshot(&path, 9).unwrap();
        assert!(snapshot(&path, 10).is_err());
        let folder = dir.join("Backups");
        assert!(!folder.join("journal-2.json").exists());
        for day in 3..=9 {
            Journal::load(&folder.join(format!("journal-{day}.json"))).unwrap();
        }
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn saved_data_roundtrips_and_invalid_files_are_never_reset() {
        let path = std::env::temp_dir().join(format!("bj-roundtrip-{}.json", std::process::id()));
        let mut j = Journal::default();
        j.save(&path).unwrap();
        j.data.tasks.push(Task {
            period: Period::Day,
            priority: Priority::High,
            date: "2026-11-27".into(),
            done: true,
            name: "Почитать".into(),
        });
        j.data.habits.push(Habit {
            name: "Вода".into(),
            picture: 1,
            days: vec!["2026-11-27".into()],
        });
        j.timer.toggle(0);
        j.timer.tick(5000);
        j.save(&path).unwrap();
        let read = Journal::load(&path).unwrap();
        assert_eq!(read.balance(), 15);
        assert_eq!(read.mood("2026-11-27"), Mood::Happy);
        assert_eq!(read.mood("2026-11-28"), Mood::Resting);
        assert_eq!(read.data.habits[0].days.len(), 1);
        assert!(read.timer.paused);
        fs::write(&path, "{").unwrap();
        assert!(Journal::load(&path).is_err());
        assert_eq!(fs::read_to_string(&path).unwrap(), "{");
        fs::remove_file(path).unwrap();
    }
}
