use std::{env, fs::File, num::NonZeroU16, path::PathBuf};
use win_resource_builder::{
    image::Icon,
    resource::{CoffMachine, LanguageId, ResourceFile},
    version_info::{Version, VersionInfo},
};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    println!("cargo:rerun-if-env-changed=JOURNAL_LANG");
    let locale = env::var("JOURNAL_LANG").unwrap_or_else(|_| "ru-ru".into());
    assert!(
        locale
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'-')
    );
    println!("cargo:rustc-env=JOURNAL_LANG={locale}");
    println!("cargo:rerun-if-changed=assets/journal.ico");
    let dest = PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("journal.o");
    let mut resources = ResourceFile::new();
    resources.insert_icon(
        NonZeroU16::MIN,
        LanguageId::NEUTRAL,
        &Icon::options().create_from_file("assets/journal.ico")?,
    )?;
    resources.insert_version_info(&VersionInfo::options().create(
        "Bullet Journal",
        "Bullet Journal.exe",
        Version::new(
            env!("CARGO_PKG_VERSION_MAJOR").parse()?,
            env!("CARGO_PKG_VERSION_MINOR").parse()?,
            env!("CARGO_PKG_VERSION_PATCH").parse()?,
            0,
        ),
    )?)?;
    resources.write_coff(File::create(&dest)?, CoffMachine::cargo_target()?)?;
    println!("cargo:rustc-link-arg={}", dest.display());
    Ok(())
}
