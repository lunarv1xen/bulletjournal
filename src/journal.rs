use crate::{
    rules::{self, Mood, Period, Priority},
    timer::Timer,
};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::{self, Write},
    os::windows::fs::{FileTimesExt, MetadataExt},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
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

pub const PRICES: [u64; 8] = [15, 25, 35, 45, 60, 75, 40, 55];

fn gift_counts<'de, D: serde::Deserializer<'de>>(d: D) -> Result<[u32; 8], D::Error> {
    let mut counts = Vec::<u32>::deserialize(d)?;
    if counts.len() == 6 {
        counts.resize(8, 0);
    }
    counts
        .try_into()
        .map_err(|_| serde::de::Error::custom("gift counts"))
}

#[derive(Serialize, Deserialize, Default)]
struct Pet {
    #[serde(deserialize_with = "gift_counts")]
    counts: [u32; 8],
    shown: Option<usize>,
    secret: bool,
}

#[derive(Serialize, Deserialize, Default)]
struct Pets {
    active: usize,
    #[serde(deserialize_with = "friends")]
    friends: [Pet; 8],
}

fn friends<'de, D: serde::Deserializer<'de>>(d: D) -> Result<[Pet; 8], D::Error> {
    let mut pets = Vec::<Pet>::deserialize(d)?;
    if pets.len() == 3 {
        pets.resize_with(8, Pet::default);
    }
    pets.try_into()
        .map_err(|_| serde::de::Error::custom("friends"))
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
    pub medals: [u8; 6],
    #[serde(default)]
    pub diary: crate::diary::Diary,
    pub data: Data,
    pub timer: Timer,
}

pub const GOALS: [[usize; 4]; 6] = [
    [7, 30, 100, 365],
    [5, 25, 100, 500],
    [7, 30, 100, 365],
    [1, 4, 25, 100],
    [1, 5, 15, 40],
    [1, 4, 12, 52],
];
pub const BONUSES: [u64; 4] = [10, 15, 30, 50];

impl Journal {
    pub fn award(&mut self, diary_days: Option<usize>) -> bool {
        let progress = [
            diary_days.unwrap_or_default(),
            self.data.tasks.iter().filter(|t| t.done).count(),
            self.data.habits.iter().map(|h| h.days.len()).sum(),
            self.timer.focus_total as usize,
            self.data
                .pets
                .friends
                .iter()
                .flat_map(|p| p.counts)
                .map(|n| n as usize)
                .sum(),
            self.data.ratings.len(),
        ];
        let before = self.medals;
        for ((rank, goals), count) in self.medals.iter_mut().zip(GOALS).zip(progress) {
            *rank = (*rank).max(goals.partition_point(|&goal| goal <= count) as u8);
        }
        before != self.medals
    }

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
            .saturating_add(
                self.medals
                    .iter()
                    .flat_map(|&rank| BONUSES.iter().take(rank as usize))
                    .sum(),
            )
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
        match Self::read(path) {
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(Self::default()),
            other => other,
        }
    }

    fn read(path: &Path) -> io::Result<Self> {
        let mut journal: Self = serde_json::from_slice(&fs::read(path)?)?;
        if !journal.data.valid()
            || !journal.timer.valid()
            || journal.medals.iter().any(|&rank| rank > 4)
        {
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
        self.write(path, None)?;
        backup(path);
        Ok(())
    }

    fn write(&self, path: &Path, created: Option<SystemTime>) -> io::Result<()> {
        let tmp = path.with_extension(format!("{}.tmp", std::process::id()));
        let mut out = fs::File::create_new(&tmp)?;
        let result = (|| {
            out.write_all(&serde_json::to_vec(self)?)?;
            if let Some(time) = created {
                out.set_times(fs::FileTimes::new().set_created(time))?;
            }
            out.sync_all()?;
            drop(out);
            fs::rename(&tmp, path)
        })();
        if result.is_err() {
            let _ = fs::remove_file(tmp);
        }
        result
    }

    pub fn change_pin(&mut self, path: &Path, old: &str, new: &str, mood: bool) -> io::Result<()> {
        if !self.diary.locked
            || new.len() != 4
            || !new.bytes().all(|c| c.is_ascii_digit())
            || old == new
        {
            return Err(io::ErrorKind::InvalidInput.into());
        }
        let sealed = crate::diary::Diary::seal(&self.diary.open(old)?, new, mood)?;
        recover_pin(path)?;
        let pending = path.with_file_name("PinPending");
        fs::create_dir(&pending)?;
        let result = (|| {
            for copy in backups(path)? {
                let mut j = Self::read(&copy.path)?;
                let opened = j.diary.open(if j.diary.locked { old } else { "" })?;
                j.diary = crate::diary::Diary::seal(&opened, new, false)?;
                let created = copy.path.metadata()?.created()?;
                fs::rename(&copy.path, pending.join(copy.name))?;
                j.write(&copy.path, Some(created))?;
            }
            fs::rename(path, pending.join("current.json"))?;
            let previous = std::mem::replace(&mut self.diary, sealed);
            self.write(path, None)
                .and_then(|_| fs::rename(&pending, path.with_file_name("PinDone")))
                .inspect_err(|_| self.diary = previous)
        })();
        if result.is_err() {
            recover_pin(path)?
        } else {
            let _ = fs::remove_dir_all(path.with_file_name("PinDone"));
        }
        result
    }

    pub fn restore(
        &self,
        path: &Path,
        name: &str,
        code: &str,
        mood: bool,
        recovering: bool,
    ) -> io::Result<(Self, Option<crate::diary::Entries>)> {
        let copies = backups(path)?;
        let selected = copies
            .iter()
            .find(|b| b.name == name)
            .ok_or(io::ErrorKind::NotFound)?;
        let mut next = Self::read(&selected.path)?;
        if (self.diary.locked || next.diary.locked) && code.is_empty() {
            return Err(io::ErrorKind::PermissionDenied.into());
        }
        if !self.diary.locked && !next.diary.locked && !code.is_empty() {
            return Err(io::ErrorKind::InvalidInput.into());
        }
        let opened = next.diary.open(if next.diary.locked { code } else { "" })?;
        next.diary = crate::diary::Diary::seal(&opened, code, mood)?;
        let mut stamp = millis(SystemTime::now());
        while copies.iter().any(|b| b.safety && b.id == stamp) {
            stamp += 1;
        }
        let safety = selected
            .path
            .with_file_name(format!("restore-{stamp}.json"));
        if recovering {
            let damaged = path.with_file_name(format!("damaged-{stamp}.json"));
            let mut out = fs::File::create_new(damaged)?;
            io::copy(&mut fs::File::open(path)?, &mut out)?;
            out.sync_all()?;
        } else {
            self.write(&safety, None)?;
        }
        next.write(path, None)?;
        for old in copies.iter().filter(|b| b.safety && !recovering) {
            let _ = fs::remove_file(&old.path);
        }
        Ok((next, code.is_empty().then_some(opened)))
    }
}

pub fn recover_pin(path: &Path) -> io::Result<()> {
    let done = path.with_file_name("PinDone");
    if done.try_exists()? && done.join("current.json").is_file() {
        fs::remove_dir_all(done)?;
    }
    let pending = path.with_file_name("PinPending");
    if !pending.try_exists()? {
        return Ok(());
    }
    if pending.symlink_metadata()?.file_attributes() & 0x400 != 0 {
        return Err(io::ErrorKind::PermissionDenied.into());
    }
    let folder = backup_folder(path)?;
    for file in fs::read_dir(&pending)? {
        let file = file?;
        let name = file.file_name();
        let n = name.to_str().ok_or(io::ErrorKind::InvalidData)?;
        if !file.file_type()?.is_file()
            || !(n == "current.json"
                || (n.starts_with("restore-") || n.starts_with("journal-")) && n.ends_with(".json"))
        {
            return Err(io::ErrorKind::InvalidData.into());
        }
        fs::rename(
            file.path(),
            if n == "current.json" {
                path.to_owned()
            } else {
                folder.join(name)
            },
        )?;
    }
    fs::remove_dir(pending)
}

pub fn backup(path: &Path) {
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
    let folder = backup_folder(path)?;
    let target = folder.join(format!("journal-{day}.json"));
    if target.try_exists()? {
        return Ok(());
    }
    Journal::read(path)?.write(&target, None)?;
    let mut daily: Vec<_> = backups(path)?.into_iter().filter(|b| !b.safety).collect();
    daily.sort_unstable_by_key(|b| b.id);
    for old in daily.iter().take(daily.len().saturating_sub(7)) {
        fs::remove_file(&old.path)?;
    }
    Ok(())
}

fn backup_folder(path: &Path) -> io::Result<PathBuf> {
    let folder = path.with_file_name("Backups");
    fs::create_dir_all(&folder)?;
    if folder.symlink_metadata()?.file_attributes() & 0x400 != 0 {
        return Err(io::ErrorKind::PermissionDenied.into());
    }
    Ok(folder)
}

#[derive(Serialize)]
pub struct Backup {
    name: String,
    created: u64,
    safety: bool,
    #[serde(skip)]
    path: PathBuf,
    #[serde(skip)]
    id: u64,
}

fn millis(time: SystemTime) -> u64 {
    time.duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

pub fn backups(path: &Path) -> io::Result<Vec<Backup>> {
    let mut copies = Vec::new();
    for file in fs::read_dir(backup_folder(path)?)? {
        let file = file?;
        if let Some(name) = file.file_name().to_str()
            && let Some((kind, number)) = name.strip_suffix(".json").and_then(|s| s.split_once('-'))
            && matches!(kind, "journal" | "restore")
            && let Ok(id) = number.parse::<u64>()
            && number == id.to_string()
            && file.file_type()?.is_file()
        {
            let safety = kind == "restore";
            let created = if safety {
                id
            } else {
                millis(file.metadata()?.created()?)
            };
            copies.push(Backup {
                name: name.into(),
                created,
                safety,
                path: file.path(),
                id,
            });
        }
    }
    copies.sort_unstable_by_key(|b| std::cmp::Reverse(b.created));
    Ok(copies)
}

pub fn protect_backups(path: &Path, pin: &str) -> io::Result<()> {
    let mut result = Ok(());
    for copy in backups(path)? {
        let protect = || {
            let mut j = Journal::read(&copy.path)?;
            if j.diary.locked {
                return Ok(());
            }
            j.diary = crate::diary::Diary::seal(&j.diary.open("")?, pin, false)?;
            j.write(&copy.path, Some(copy.path.metadata()?.created()?))
        };
        result = result.and(protect());
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn awards_survive_undo_and_restart() {
        let mut j = Journal::default();
        j.timer.focus_total = 4;
        assert!(j.award(None));
        assert_eq!(j.balance(), 25);
        j.timer.focus_total = 0;
        let mut j: Journal = serde_json::from_slice(&serde_json::to_vec(&j).unwrap()).unwrap();
        assert!(!j.award(None));
        j.timer.focus_total = 4;
        assert!(!j.award(None));
        assert_eq!(j.balance(), 25);
    }

    #[test]
    fn three_friends_expand_without_losing_purchases() {
        let mut old = serde_json::to_value(Pets::default()).unwrap();
        old["friends"].as_array_mut().unwrap().truncate(3);
        old["friends"][2]["counts"][7] = 1.into();
        let pets: Pets = serde_json::from_value(old.clone()).unwrap();
        assert_eq!(pets.friends.len(), 8);
        assert_eq!(pets.spent(), 55);
        old["friends"].as_array_mut().unwrap().pop();
        assert!(serde_json::from_value::<Pets>(old).is_err());
    }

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
    fn rotation_verifies_the_old_pin_and_recovers_interrupted_changes() {
        let dir = std::env::temp_dir().join(format!("bj-pin-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("test.json");
        let mut j = Journal {
            diary: crate::diary::Diary::seal(&Default::default(), "1234", false).unwrap(),
            ..Default::default()
        };
        j.save(&path).unwrap();
        snapshot(&path, 1).unwrap();
        assert!(j.change_pin(&path, "0000", "2222", false).is_err());
        j.change_pin(&path, "1234", "2222", false).unwrap();
        for file in [path.clone(), dir.join("Backups/journal-1.json")] {
            let d = Journal::read(&file).unwrap().diary;
            assert!(d.open("1234").is_err());
            assert!(d.open("2222").is_ok());
        }
        fs::create_dir(dir.join("PinPending")).unwrap();
        fs::rename(
            dir.join("Backups/journal-1.json"),
            dir.join("PinPending/journal-1.json"),
        )
        .unwrap();
        recover_pin(&path).unwrap();
        assert!(dir.join("Backups/journal-1.json").exists());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn older_copies_gain_pin_and_restore_can_be_undone() {
        let dir = std::env::temp_dir().join(format!("bj-restore-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let path = dir.join("test.json");
        let mut j = Journal::default();
        let mut entries = crate::diary::Entries::default();
        entries.reasons.push("Example".into());
        j.diary = crate::diary::Diary::seal(&entries, "", false).unwrap();
        j.save(&path).unwrap();
        snapshot(&path, 4).unwrap();
        let old = backups(&path).unwrap().pop().unwrap();
        j.data.theme = 3;
        j.diary = crate::diary::Diary::seal(&entries, "0123", false).unwrap();
        j.save(&path).unwrap();
        protect_backups(&path, "0123").unwrap();
        assert_eq!(backups(&path).unwrap()[0].created, old.created);
        let copy = Journal::read(&dir.join("Backups").join(&old.name)).unwrap();
        assert!(copy.diary.open("").is_err());
        assert_eq!(copy.diary.open("0123").unwrap().reasons, ["Example"]);
        assert!(j.restore(&path, &old.name, "9999", false, false).is_err());
        assert_eq!(Journal::read(&path).unwrap().data.theme, 3);
        let (restored, _) = j.restore(&path, &old.name, "0123", false, false).unwrap();
        assert!(restored.diary.locked);
        assert_eq!(Journal::read(&path).unwrap().data.theme, 0);
        let undo = backups(&path)
            .unwrap()
            .into_iter()
            .find(|b| b.safety)
            .unwrap();
        restored
            .restore(&path, &undo.name, "0123", false, false)
            .unwrap();
        assert_eq!(Journal::read(&path).unwrap().data.theme, 3);
        assert_eq!(backups(&path).unwrap().len(), 2);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn restore_rejects_missing_invalid_and_unlisted_files() {
        let dir = std::env::temp_dir().join(format!("bj-invalid-{}", std::process::id()));
        let folder = dir.join("Backups");
        fs::create_dir_all(&folder).unwrap();
        let path = dir.join("test.json");
        let j = Journal::default();
        j.save(&path).unwrap();
        let original = fs::read(&path).unwrap();
        fs::write(folder.join("journal-1.json"), "{").unwrap();
        fs::copy(&path, folder.join("other.json")).unwrap();
        assert!(protect_backups(&path, "1234").is_err());
        for name in [
            "journal-1.json",
            "journal-2.json",
            "../test.json",
            "other.json",
        ] {
            assert!(j.restore(&path, name, "", false, false).is_err());
            assert_eq!(fs::read(&path).unwrap(), original);
        }
        assert_eq!(backups(&path).unwrap().len(), 1);
        fs::remove_dir_all(dir).unwrap();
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
