use crate::{Command, lang::text};
use std::{
    env, io,
    os::windows::process::CommandExt,
    path::Path,
    process::{self, Stdio},
};
use tao::event_loop::EventLoopProxy;

fn helper(dir: &Path, mode: &str) -> io::Result<process::Command> {
    let system =
        std::path::PathBuf::from(env::var_os("SystemRoot").ok_or(io::ErrorKind::NotFound)?)
            .join("System32");
    let mut cmd = process::Command::new(system.join(r"WindowsPowerShell\v1.0\powershell.exe"));
    cmd.current_dir(system)
        .creation_flags(0x08000000)
        .args([
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            include_str!("update.ps1"),
        ])
        .env("BJ_MODE", mode)
        .env("BJ_CURRENT", env!("CARGO_PKG_VERSION"))
        .env("BJ_PUBLIC", include_str!("release-key.xml").trim())
        .env("BJ_CACHE", dir.join("Updates"))
        .stdin(Stdio::null());
    Ok(cmd)
}

pub fn check(dir: &Path, proxy: EventLoopProxy<Command>) {
    let dir = dir.to_owned();
    std::thread::spawn(move || {
        let result = helper(&dir, "check")
            .and_then(|mut cmd| cmd.output())
            .ok()
            .filter(|o| o.status.success())
            .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_owned())
            .filter(|s| {
                s == "current"
                    || (s.split('.').count() == 3 && s.split('.').all(|n| n.parse::<u32>().is_ok()))
            });
        let _ = proxy.send_event(Command::Checked(result));
    });
}

pub fn ready() {
    if let Some(token) =
        env::args().find_map(|s| s.strip_prefix("--update-ready=").map(str::to_owned))
        && token.len() == 32
        && token.bytes().all(|c| c.is_ascii_hexdigit())
        && let Ok(exe) = env::current_exe()
    {
        let _ = std::fs::OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(exe.with_file_name(token).join("ready"));
    }
}

pub fn install(dir: &Path, version: &str) -> io::Result<()> {
    helper(dir, "install")?
        .env("BJ_SELECTED", version)
        .env("BJ_EXE", env::current_exe()?)
        .env("BJ_PARENT", process::id().to_string())
        .env("BJ_ERROR", text("updateFailed"))
        .env("BJ_RECOVERY", text("updateRecovery"))
        .spawn()?;
    Ok(())
}

pub fn full_backup(dir: &Path) -> io::Result<()> {
    let shell = helper(dir, "backup")?;
    process::Command::new(shell.get_program())
        .creation_flags(0x08000000)
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            include_str!("backup.ps1"),
        ])
        .env("BJ_HOME", dir)
        .env("BJ_EXE", env::current_exe()?)
        .env("BJ_PARENT", process::id().to_string())
        .env("BJ_OK", text("fullDone"))
        .env("BJ_ERROR", text("fullFailed"))
        .spawn()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn startup_wait_is_bounded_even_if_child_stays_alive() {
        let script = include_str!("update.ps1");
        let wait = script
            .split_once("$ready=Join-Path $stage 'ready'")
            .unwrap()
            .1
            .split_once("if ($child.WaitForExit(1000)")
            .unwrap()
            .0
            .replace("60000", "1");
        let probe = format!(
            r#"
            $ready=''
            $child=New-Object PSObject
            $child | Add-Member ScriptMethod WaitForExit {{
                if (++$script:tries -gt 4) {{ exit 2 }}
                Start-Sleep -Milliseconds 5
                return $false
            }}
            try {{ {wait} }} catch {{ if ($_.Exception.Message -eq 'Startup timeout') {{ exit 0 }} }}
            exit 1"#
        );
        let cmd = helper(Path::new("."), "check").unwrap();
        assert!(
            process::Command::new(cmd.get_program())
                .args(["-NoProfile", "-NonInteractive", "-Command", &probe])
                .status()
                .unwrap()
                .success()
        );
    }

    #[test]
    fn invalid_signature_is_rejected_before_download() {
        let script=include_str!("update.ps1").replace(
            "$client.GetStringAsync($url).GetAwaiter().GetResult()",
            r#"'{"version":"9.9.9","sha256":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA","signature":"AAAA"}'"#
        ).replace("if (!$install) { exit 1 }","if (!$install) { Write-Output $_.Exception.Message; exit 1 }");
        let cmd = helper(Path::new("."), "check").unwrap();
        let result = process::Command::new(cmd.get_program())
            .args(["-NoProfile", "-NonInteractive", "-Command", &script])
            .env("BJ_CACHE", env::temp_dir())
            .env("BJ_PUBLIC", include_str!("release-key.xml"))
            .env("BJ_CURRENT", env!("CARGO_PKG_VERSION"))
            .output()
            .unwrap();
        assert_eq!(result.status.code(), Some(1));
        assert_eq!(String::from_utf8_lossy(&result.stdout).trim(), "Signature");
    }
}
