use std::{collections::BTreeMap, sync::LazyLock};

type Messages = BTreeMap<String, String>;
const RU: &str = include_str!("../lang/ru-ru.json");
const SELECTED: &str = include_str!(concat!("../lang/", env!("JOURNAL_LANG"), ".json"));

static MESSAGES: LazyLock<Messages> = LazyLock::new(|| {
    let mut values: Messages = serde_json::from_str(RU).unwrap();
    let translation: Messages = serde_json::from_str(SELECTED).unwrap();
    for (key, value) in translation {
        assert!(
            !value.contains(['<', '>', '"']) && !value.trim().is_empty(),
            "{key}"
        );
        values.insert(key, value);
    }
    values
});

pub fn text(key: &str) -> &'static str {
    &MESSAGES[key]
}

pub fn script() -> Vec<u8> {
    if SELECTED == RU {
        return format!("const base={RU}, L=base;").into_bytes();
    }
    let values = serde_json::to_string(&*MESSAGES).unwrap();
    format!("const base={RU}, L={values};").into_bytes()
}

#[test]
fn language_loads() {
    assert!(text("read").contains("{path}"));
    assert!(!script().is_empty());
}
