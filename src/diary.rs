use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, io, ptr, slice};
use windows_sys::Win32::{
    Foundation::LocalFree,
    Security::Cryptography::{
        CRYPT_INTEGER_BLOB, CRYPTPROTECT_UI_FORBIDDEN, CryptProtectData, CryptUnprotectData,
    },
};

#[derive(Serialize, Deserialize, Default)]
pub struct Diary {
    pub locked: bool,
    bytes: Vec<u8>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    status: Vec<u8>,
}

#[derive(Serialize, Deserialize, Default)]
pub struct Entries {
    pub reasons: Vec<String>,
    pub days: BTreeMap<String, Entry>,
}

#[derive(Serialize, Deserialize)]
pub struct Entry {
    emotions: Vec<u8>,
    causes: Vec<String>,
    note: String,
    thanks: Option<String>,
    energy: Option<u8>,
    hours: Option<f64>,
    quality: Option<u8>,
}

impl Entries {
    fn valid(&self) -> bool {
        let tag = |s: &String| !s.trim().is_empty() && s.chars().count() <= 32;
        self.reasons.iter().all(tag)
            && self.days.iter().all(|(date, e)| {
                let parts: Vec<_> = date.split('-').collect();
                parts.len() == 3
                    && parts[0].len() == 4
                    && parts[0].parse::<u16>().is_ok()
                    && matches!(parts[1].parse::<u8>(), Ok(0..=11))
                    && matches!(parts[2].parse::<u8>(), Ok(1..=31))
                    && e.emotions.iter().all(|&n| n < 12)
                    && e.causes.iter().all(tag)
                    && e.energy.is_none_or(|n| (1..=10).contains(&n))
                    && e.quality.is_none_or(|n| (1..=5).contains(&n))
                    && e.hours.is_none_or(|n| (0.0..=24.0).contains(&n))
            })
    }
}

impl Diary {
    pub fn open(&self, pin: &str) -> io::Result<Entries> {
        if self.bytes.is_empty() && !self.locked {
            return Ok(Entries::default());
        }
        let entries: Entries = serde_json::from_slice(&unprotect(&self.bytes, pin)?)?;
        if !entries.valid() {
            return Err(io::ErrorKind::InvalidData.into());
        }
        Ok(entries)
    }

    pub fn clear_status(&mut self) {
        self.status.clear();
    }

    pub fn update_status(&mut self, entries: &Entries) -> io::Result<()> {
        let latest = entries.days.iter().max_by_key(|(date, _)| {
            let mut parts = date
                .split('-')
                .map(|s| s.parse::<u16>().unwrap_or_default());
            (parts.next(), parts.next(), parts.next())
        });
        let flags = latest.map(|(date, e)| {
            let written = !e.note.trim().is_empty()
                || e.thanks.as_ref().is_some_and(|s| !s.trim().is_empty());
            (date, !e.emotions.is_empty(), written)
        });
        self.status = protect(&serde_json::to_vec(&flags)?, "")?;
        Ok(())
    }

    pub fn reminder(&self, date: &str) -> Option<&'static str> {
        let flags: Option<(String, bool, bool)> =
            serde_json::from_slice(&unprotect(&self.status, "").ok()?).ok()?;
        match flags.filter(|(day, _, _)| day == date) {
            Some((_, true, true)) => None,
            Some((_, true, false)) => Some("writeNote"),
            Some((_, false, true)) => Some("markMood"),
            _ => Some("mood"),
        }
    }

    pub fn seal(entries: &Entries, pin: &str, mood: bool) -> io::Result<Self> {
        if !entries.valid() {
            return Err(io::ErrorKind::InvalidData.into());
        }
        let mut diary = Self {
            locked: !pin.is_empty(),
            bytes: protect(&serde_json::to_vec(entries)?, pin)?,
            status: Vec::new(),
        };
        if mood && diary.locked {
            diary.update_status(entries)?;
        }
        Ok(diary)
    }
}

fn protect(bytes: &[u8], pin: &str) -> io::Result<Vec<u8>> {
    dpapi(bytes, pin, true)
}
fn unprotect(bytes: &[u8], pin: &str) -> io::Result<Vec<u8>> {
    dpapi(bytes, pin, false)
}

fn dpapi(bytes: &[u8], pin: &str, encrypt: bool) -> io::Result<Vec<u8>> {
    let input = CRYPT_INTEGER_BLOB {
        cbData: bytes
            .len()
            .try_into()
            .map_err(|_| io::ErrorKind::InvalidInput)?,
        pbData: bytes.as_ptr().cast_mut(),
    };
    let extra = CRYPT_INTEGER_BLOB {
        cbData: pin.len() as u32,
        pbData: pin.as_ptr().cast_mut(),
    };
    let entropy = if pin.is_empty() { ptr::null() } else { &extra };
    let mut output = CRYPT_INTEGER_BLOB::default();
    unsafe {
        let ok = if encrypt {
            CryptProtectData(
                &input,
                ptr::null(),
                entropy,
                ptr::null(),
                ptr::null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        } else {
            CryptUnprotectData(
                &input,
                ptr::null_mut(),
                entropy,
                ptr::null(),
                ptr::null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        };
        if ok == 0 {
            return Err(io::Error::last_os_error());
        }
        if output.pbData.is_null() {
            return Err(io::ErrorKind::InvalidData.into());
        }
        let data = slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
        LocalFree(output.pbData.cast());
        Ok(data)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn protected_diary_roundtrip() {
        let text = "Мой дневник";
        let encrypted = protect(text.as_bytes(), "0123").unwrap();
        assert_ne!(encrypted, text.as_bytes());
        assert!(unprotect(&encrypted, "0124").is_err());
        assert_eq!(unprotect(&encrypted, "0123").unwrap(), text.as_bytes());
    }

    #[test]
    fn saved_diary_hides_notes_and_validates_ratings() {
        let mut entries:Entries=serde_json::from_str(r#"{"reasons":["Рисование"],"days":{"2026-11-28":{"emotions":[0,3],"note":"Секрет","causes":["Хобби"],"energy":9,"hours":7.5,"quality":4}}}"#).unwrap();
        for pin in ["", "0123"] {
            let saved = serde_json::to_string(&Diary::seal(&entries, pin, true).unwrap()).unwrap();
            assert!(!saved.contains("Секрет"));
            let diary: Diary = serde_json::from_str(&saved).unwrap();
            assert_eq!(diary.reminder("2026-11-28"), None);
            if diary.locked {
                assert_eq!(diary.reminder("2026-11-29"), Some("mood"));
            }
            assert_eq!(diary.open(pin).unwrap().days["2026-11-28"].note, "Секрет");
        }
        entries.days.values_mut().next().unwrap().quality = Some(6);
        assert!(Diary::seal(&entries, "", false).is_err());
    }
}
