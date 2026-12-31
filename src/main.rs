#![windows_subsystem = "windows"]

mod diary;
mod lang;
use lang::text;
mod journal;
#[path = "../rules.rs"]
mod rules;
mod timer;
mod tray;
mod ui;
mod update;
use journal::Journal;
use rules::Period;
use serde::Deserialize;
use serde_json::json;
use std::{
    env, fs,
    path::PathBuf,
    time::{Duration, Instant},
};
use tao::{
    dpi::{LogicalPosition, LogicalSize},
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    platform::windows::{IconExtWindows, WindowBuilderExtWindows, WindowExtWindows},
    window::{Icon, WindowBuilder},
};
use wry::{NewWindowResponse, WebContext, WebViewBuilder, WebViewBuilderExtWindows};

#[derive(Deserialize)]
#[serde(tag = "cmd", rename_all = "camelCase")]
enum Command {
    Ready,
    FullBackup,
    Print,
    AutoLock,
    ChangePin {
        old: String,
        new: String,
    },
    Backups,
    Restore {
        name: String,
        pin: String,
    },
    CheckUpdate,
    InstallUpdate,
    #[serde(skip)]
    Checked(Option<String>),
    #[serde(skip)]
    Show,
    #[serde(skip)]
    Quit,
    #[serde(skip)]
    RestoreTray,
    Background {
        enabled: bool,
        changed: bool,
        mood: bool,
    },
    Remind {
        batch: u64,
        #[serde(default)]
        silent: bool,
        messages: Vec<String>,
        locked_date: Option<String>,
    },
    Diary {
        revision: u64,
        id: String,
        entry: Option<diary::Entry>,
        reasons: Vec<String>,
    },
    Lock {
        pin: Option<String>,
        entries: diary::Entries,
    },
    Unlock {
        pin: String,
    },
    Save {
        data: Box<journal::Data>,
        today: String,
    },
    Today {
        today: String,
    },
    Toggle,
    Finish,
    Duration {
        minutes: u8,
    },
}

fn main() {
    if let Err(e) = run() {
        ui::alert(&format!("{}\n{e}", text("open")));
    }
}

fn run() -> Result<(), Box<dyn std::error::Error>> {
    let dir =
        PathBuf::from(env::var_os("LOCALAPPDATA").ok_or(text("profile"))?).join("Bullet Journal");
    fs::create_dir_all(&dir)?;
    let lock = fs::File::options()
        .create(true)
        .truncate(false)
        .write(true)
        .open(dir.join("app.lock"))?;
    let background = env::args_os().any(|arg| arg == "--background");
    if lock.try_lock().is_err() {
        if background || tray::reopen() {
            return Ok(());
        }
        return Err(text("running").into());
    }
    let path = dir.join("journal.json");
    journal::recover_pin(&path)?;
    let mut entries = None;
    let loaded_journal = Journal::load(&path).and_then(|j| {
        if !j.diary.locked {
            entries = Some(
                j.diary
                    .open("")
                    .map_err(|_| std::io::Error::other(text("decrypt")))?,
            );
        }
        Ok(j)
    });
    let mut recovering =
        loaded_journal.is_err() && journal::backups(&path).is_ok_and(|v| !v.is_empty());
    let mut journal = if recovering {
        entries = Some(diary::Entries::default());
        Journal::default()
    } else {
        loaded_journal.map_err(|e| {
            format!(
                "{}\n{e}",
                text("read").replace("{path}", &path.display().to_string())
            )
        })?
    };
    let events = EventLoopBuilder::<Command>::with_user_event().build();
    if !recovering {
        journal::backup(&path);
    }
    let proxy = events.create_proxy();
    let update_proxy = proxy.clone();
    let icon = Icon::from_resource(1, None).ok();
    let mut builder = WindowBuilder::new()
        .with_visible(!background || recovering)
        .with_title("Bullet Journal")
        .with_window_icon(icon.clone())
        .with_taskbar_icon(icon)
        .with_min_inner_size(LogicalSize::new(720., 500.))
        .with_inner_size(LogicalSize::new(1250., 810.));
    if let Some(screen) = events.primary_monitor() {
        let size = screen.size().to_logical::<f64>(screen.scale_factor());
        let width = (size.width - 64.).clamp(720., 1250.);
        let height = (size.height - 120.).clamp(500., 810.);
        builder = builder
            .with_inner_size(LogicalSize::new(width, height))
            .with_position(LogicalPosition::new(
                (size.width - width) / 2.,
                ((size.height - height - 80.) / 2.).max(0.),
            ));
    }
    let window = builder.build(&events)?;
    let hwnd = window.hwnd() as _;
    let installed = tray::install(hwnd, proxy.clone());
    let mut in_tray = false;
    let mut reminders = false;
    let mut mood_reminder = false;
    let mut context = WebContext::new(Some(dir.join("WebView")));
    let mut pin = (!journal.diary.locked).then(String::new);
    let init = json!({
        "medals":journal.medals,"goals":journal::GOALS,"bonuses":journal::BONUSES,
        "recovering":recovering,
        "version":env!("CARGO_PKG_VERSION"),
        "entries":entries,
        "data":journal.data,
        "prices":journal::PRICES,
        "timer":journal.timer,
        "rewards":{"day":rules::amounts(Period::Day),"week":rules::amounts(Period::Week),"month":rules::amounts(Period::Month)}
    });
    const ORIGIN: &str = "https://journal.localhost/";
    let loaded = std::cell::Cell::new(false);
    let web = WebViewBuilder::new_with_web_context(&mut context)
        .with_https_scheme(true)
        .with_custom_protocol("journal".into(), |_, request| {
            ui::serve(request.uri().path())
        })
        .with_navigation_handler(move |url| url == ORIGIN && !loaded.replace(true))
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        .with_default_context_menus(false)
        .with_browser_accelerator_keys(false)
        .with_devtools(false)
        .with_autoplay(true)
        .with_background_color((244, 241, 252, 255))
        .with_initialization_script_for_main_only(
            format!("if(location.href==='{ORIGIN}') window.journalApp={init};"),
            true,
        )
        .with_ipc_handler(move |req| {
            if req.uri() != ORIGIN {
                return;
            }
            if let Ok(command) = serde_json::from_str(req.body()) {
                let _ = proxy.send_event(command);
            }
        })
        .with_url("journal://localhost/")
        .build(&window)?;
    let clock = Instant::now();
    let mut wake = clock;
    let mut next_update = clock + Duration::from_secs(6 * 3600);
    let mut checking = false;
    let mut available = None;
    let mut check = clock;
    let mut dirty = None;
    let mut revision = 0;
    events.run(move |event, _, flow| {
        let protect_copies = |code: &str| {
            if journal::protect_backups(&path, code).is_err() {
                ui::alert(text("backupPinError"));
            }
        };
        let _keep_alive = (&lock, &window, &context);
        let time = clock.elapsed().as_millis() as u64;
        let mut save = false;
        let mut check_awards = false;
        let mut timer_changed = false;
        let mut date = None;
        if recovering {
            match event {
                Event::WindowEvent {
                    event: WindowEvent::CloseRequested,
                    ..
                } => {
                    *flow = ControlFlow::Exit;
                    return;
                }
                Event::UserEvent(
                    Command::Backups | Command::Restore { .. } | Command::Ready | Command::Show,
                ) => {}
                Event::UserEvent(_) => return,
                _ => {
                    *flow = ControlFlow::Wait;
                    return;
                }
            }
        }
        let flush = matches!(
            event,
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } | Event::UserEvent(
                Command::Quit
                    | Command::FullBackup
                    | Command::ChangePin { .. }
                    | Command::AutoLock
                    | Command::InstallUpdate
                    | Command::Lock { .. }
                    | Command::Restore { .. }
                    | Command::Background { .. }
            )
        );
        if dirty.is_some_and(|deadline| flush || Instant::now() >= deadline)
            && let (Some(data), Some(code)) = (&entries, pin.as_deref())
        {
            let result = diary::Diary::seal(data, code, mood_reminder)
                .map_err(|_| text("protect").to_owned())
                .and_then(|sealed| {
                    journal.diary = sealed;
                    journal
                        .save(&path)
                        .map_err(|e| format!("{}\n{e}", text("changes")))
                });
            let _ = web.evaluate_script(&format!("diarySaved({revision},{})", result.is_ok()));
            if let Err(message) = result {
                let retry = Instant::now() + Duration::from_secs(30);
                dirty = Some(retry);
                if flush {
                    if matches!(event, Event::UserEvent(Command::Restore { .. })) {
                        let _ = web.evaluate_script("restoreFailed()");
                    }
                    ui::alert(&message);
                    *flow = ControlFlow::WaitUntil(retry);
                    return;
                }
            } else {
                dirty = None;
                check_awards = true;
            }
        }
        match event {
            Event::UserEvent(Command::Print) if pin.is_some() => {
                let _ = web.print();
            }
            Event::UserEvent(Command::AutoLock) if journal.diary.locked && pin.is_some() => {
                pin = None;
                entries = None;
                let _ = web.evaluate_script("receiveDiary(null)");
            }
            Event::UserEvent(Command::ChangePin { old, new }) => {
                if pin.as_ref() == Some(&old)
                    && journal.change_pin(&path, &old, &new, mood_reminder).is_ok()
                {
                    pin = None;
                    entries = None;
                    let _ = web.evaluate_script("receiveDiary(null);notify(L.pinChanged)");
                } else {
                    let _ = web.evaluate_script("diaryError(L.pinFailed)");
                }
            }
            Event::UserEvent(Command::Ready) => {
                update::ready();
                check_awards = !recovering;
            }
            Event::UserEvent(Command::Backups) => {
                let copies = json!(journal::backups(&path).ok());
                let _ = web.evaluate_script(&format!("receiveBackups({copies})"));
            }
            Event::UserEvent(Command::Restore {
                name,
                pin: supplied,
            }) => {
                let Some(current) = pin.as_deref() else {
                    let _ = web.evaluate_script("restoreFailed()");
                    return;
                };
                let code = if current.is_empty() {
                    &supplied
                } else {
                    current
                };
                if !code.is_empty()
                    && (code.len() != 4 || !code.bytes().all(|n| n.is_ascii_digit()))
                {
                    let _ = web.evaluate_script("restoreFailed()");
                    return;
                }
                match journal.restore(&path, &name, code, mood_reminder, recovering) {
                    Ok((next, opened)) => {
                        if next.diary.locked && current.is_empty() {
                            protect_copies(code);
                        }
                        journal = next;
                        recovering = false;
                        entries = opened;
                        pin = entries.as_ref().map(|_| String::new());
                        let state =
                            json!({"data":journal.data,"timer":journal.timer,"entries":entries,"medals":journal.medals});
                        check_awards = true;
                        let _ = web.evaluate_script(&format!("restored({state})"));
                    }
                    Err(e) => {
                        let need_pin =
                            code.is_empty() && e.kind() == std::io::ErrorKind::PermissionDenied;
                        let _ = web.evaluate_script(&format!("restoreFailed({need_pin})"));
                    }
                }
            }
            Event::UserEvent(Command::CheckUpdate) if !checking && available.is_none() => {
                next_update = Instant::now();
            }
            Event::UserEvent(Command::Checked(result)) => {
                checking = false;
                let state = result.as_deref().unwrap_or("failed");
                let _ = web.evaluate_script(&format!("window.updateStatus?.({})", json!(state)));
                available = result.filter(|s| s != "current");
            }
            Event::UserEvent(Command::InstallUpdate) if available.is_none() => return,
            Event::UserEvent(Command::Show) => {
                window.set_visible(true);
                window.set_minimized(false);
                window.set_focus();
            }
            Event::UserEvent(Command::Background {
                enabled,
                changed,
                mood,
            }) => {
                reminders = enabled;
                mood_reminder = mood;
                if changed {
                    if !mood {
                        journal.diary.clear_status();
                        save = true;
                    } else if let Some(code) = pin.as_deref()
                        && journal.diary.locked
                    {
                        match journal
                            .diary
                            .open(code)
                            .and_then(|entries| journal.diary.update_status(&entries))
                        {
                            Ok(()) => save = true,
                            Err(_) => ui::alert(text("protect")),
                        }
                    }
                }
                if enabled && !in_tray {
                    in_tray = installed && tray::add(hwnd);
                    if !in_tray {
                        window.set_visible(true);
                        ui::alert(text("trayError"));
                    }
                } else if !enabled && in_tray {
                    tray::remove(hwnd);
                    in_tray = false;
                }
                if (changed || enabled) && !tray::startup(enabled) {
                    ui::alert(text("startupError"));
                }
                if background && !changed && !enabled {
                    *flow = ControlFlow::Exit;
                    return;
                }
            }
            Event::UserEvent(Command::RestoreTray) if reminders => {
                in_tray = tray::add(hwnd);
                if !in_tray {
                    window.set_visible(true);
                }
            }
            Event::UserEvent(Command::Remind {
                batch,
                silent,
                mut messages,
                locked_date,
            }) => {
                let mood = locked_date
                    .as_deref()
                    .and_then(|day| journal.diary.reminder(day));
                if let Some(key) = mood {
                    messages.push(text(key).into());
                }
                let accepted = reminders
                    && in_tray
                    && !messages.is_empty()
                    && tray::notify(hwnd, &messages.join("\n"), silent);
                let included = locked_date.is_none() || mood.is_some();
                let _ =
                    web.evaluate_script(&format!("reminderResult({batch},{accepted},{included})"));
            }
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } if in_tray => {
                if journal.diary.locked && pin.take().is_some() {
                    entries = None;
                    let _ = web.evaluate_script("receiveDiary(null)");
                }
                window.set_visible(false);
            }
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            }
            | Event::UserEvent(Command::Quit | Command::InstallUpdate | Command::FullBackup) => {
                if journal.timer.running() {
                    journal.timer.toggle(time);
                    let state = json!({"timer":journal.timer,"running":false});
                    let _ = web.evaluate_script(&format!("receiveTimer({state})"));
                }
                if let Err(e) = journal.save(&path) {
                    ui::alert(&format!("{}\n{e}", text("save")));
                    *flow = ControlFlow::Wait;
                    return;
                }
                if matches!(event, Event::UserEvent(Command::FullBackup))
                    && update::full_backup(&dir).is_err()
                {
                    ui::alert(text("fullFailed"));
                    return;
                }
                if matches!(event, Event::UserEvent(Command::InstallUpdate))
                    && let Some(version) = &available
                    && update::install(&dir, version).is_err()
                {
                    ui::alert(text("updateFailed"));
                    return;
                }
                if in_tray {
                    tray::remove(hwnd);
                }
                *flow = ControlFlow::Exit;
                return;
            }
            Event::UserEvent(Command::Save { data, today }) => {
                if !journal.accepts(&data) {
                    ui::alert(text("invalid"));
                    return;
                }
                journal.data = *data;
                date = Some(today);
                save = true;
            }
            Event::UserEvent(Command::Today { today }) => date = Some(today),
            Event::UserEvent(Command::Diary {
                revision: edit,
                id,
                entry,
                reasons,
            }) => {
                if let Some(data) = entries.as_mut() {
                    revision = edit;
                    data.reasons = reasons;
                    if let Some(value) = entry {
                        data.days.insert(id, value);
                    } else {
                        data.days.remove(&id);
                    }
                    let deadline = Instant::now() + Duration::from_millis(350);
                    dirty = Some(dirty.map_or(deadline, |old| old.min(deadline)));
                }
            }
            Event::UserEvent(Command::Lock {
                pin: new_pin,
                entries: submitted,
            }) => {
                if let Some(current) = pin.as_deref() {
                    let code = if current.is_empty() {
                        new_pin.as_deref().unwrap_or_default()
                    } else {
                        current
                    };
                    if code.len() != 4 || !code.bytes().all(|b| b.is_ascii_digit()) {
                        let _ =
                            web.evaluate_script(&format!("diaryError({})", json!(text("digits"))));
                    } else {
                        let result = diary::Diary::seal(&submitted, code, mood_reminder).and_then(
                            |sealed| {
                                let old = std::mem::replace(&mut journal.diary, sealed);
                                journal.save(&path).inspect_err(|_| journal.diary = old)
                            },
                        );
                        if result.is_ok() {
                            if current.is_empty() {
                                protect_copies(code);
                            }
                            pin = None;
                            entries = None;
                            let _ = web.evaluate_script("receiveDiary(null)");
                        } else {
                            let _ = web
                                .evaluate_script(&format!("diaryError({})", json!(text("lock"))));
                        }
                    }
                }
            }
            Event::UserEvent(Command::Unlock { pin: code }) => {
                if pin.is_none() {
                    if let Ok(opened) = journal.diary.open(&code) {
                        protect_copies(&code);
                        pin = Some(code);
                        let _ = web.evaluate_script(&format!("receiveDiary({})", json!(opened)));
                        entries = Some(opened);
                        check_awards = true;
                    } else {
                        let _ = web.evaluate_script(&format!("diaryError({})", json!(text("pin"))));
                    }
                }
            }
            Event::UserEvent(Command::Toggle) => {
                journal.timer.toggle(time);
                timer_changed = true;
            }
            Event::UserEvent(Command::Finish) => {
                journal.timer.finish(time);
                timer_changed = true;
            }
            Event::UserEvent(Command::Duration {
                minutes: minutes @ 6..=99,
            }) => {
                journal.timer.long_minutes = minutes;
                save = true;
            }
            _ => {}
        }
        if journal.timer.running() && (timer_changed || save || Instant::now() >= wake) {
            let before = journal.timer.phase;
            journal.timer.tick(time);
            timer_changed |= before != journal.timer.phase || !journal.timer.running();
            wake = Instant::now() + Duration::from_millis(journal.timer.remaining.min(1000));
        }
        let previous = journal.medals;
        let days = entries.as_ref().filter(|_| dirty.is_none()).map(|e| e.days.len());
        let awarded = (check_awards || timer_changed || save) && journal.award(days);
        if (timer_changed || save || awarded)
            && let Err(e) = journal.save(&path)
        {
            journal.medals = previous;
            ui::alert(&format!("{}\n{e}", text("changes")));
        } else if awarded {
            let _ = web.evaluate_script(&format!("receiveMedals({})", json!(journal.medals)));
        }
        if let Some(today) = date {
            let stats = json!({"balance":journal.balance(),"mood":journal.mood(&today)});
            let _ = web.evaluate_script(&format!("receiveStats({stats})"));
        }
        if timer_changed {
            let state = json!({"timer":journal.timer,"running":journal.timer.running()});
            let _ = web.evaluate_script(&format!("receiveTimer({state})"));
        }
        if reminders && Instant::now() >= check {
            check = Instant::now() + Duration::from_secs(10);
            let _ = web.evaluate_script("window.checkReminders?.()");
        }
        if !checking && available.is_none() && Instant::now() >= next_update {
            checking = true;
            next_update = Instant::now() + Duration::from_secs(6 * 3600);
            let _ = web.evaluate_script("window.updateStatus?.('checking')");
            update::check(&dir, update_proxy.clone());
        }
        *flow = [
            dirty,
            (!checking && available.is_none()).then_some(next_update),
            reminders.then_some(check),
            journal.timer.running().then_some(wake),
        ]
        .into_iter()
        .flatten()
        .min()
        .map_or(ControlFlow::Wait, ControlFlow::WaitUntil);
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use journal::Task;

    #[test]
    fn no_demo_data_on_first_launch() {
        let journal = Journal::default();
        assert_eq!(journal.balance(), 0);
        assert!(journal.data.habits.is_empty());
        assert_eq!(journal.timer.remaining, 25 * 60_000);
    }

    #[test]
    fn invalid_priorities_are_rejected() {
        let invalid =
            r#"{"name":"Задача","period":"day","priority":3,"done":false,"date":"2026-11-27"}"#;
        assert!(serde_json::from_str::<Task>(invalid).is_err());
    }
}
