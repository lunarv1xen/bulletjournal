#![windows_subsystem = "windows"]

mod diary;
mod journal;
#[path = "../rules.rs"]
mod rules;
mod timer;
mod ui;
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
    platform::windows::{IconExtWindows, WindowBuilderExtWindows},
    window::{Icon, WindowBuilder},
};
use wry::{NewWindowResponse, WebContext, WebViewBuilder, WebViewBuilderExtWindows};

#[derive(Deserialize)]
#[serde(tag = "cmd", rename_all = "camelCase")]
enum Command {
    Diary {
        entries: diary::Entries,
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
        ui::alert(&format!("Не удалось открыть журнал.\n{e}"));
    }
}

fn run() -> Result<(), Box<dyn std::error::Error>> {
    let dir = PathBuf::from(env::var_os("LOCALAPPDATA").ok_or("Недоступна папка профиля Windows")?)
        .join("Bullet Journal");
    fs::create_dir_all(&dir)?;
    let lock = fs::File::options()
        .create(true)
        .truncate(false)
        .write(true)
        .open(dir.join("app.lock"))?;
    lock.try_lock()
        .map_err(|_| "Журнал уже открыт. Переключитесь на его окно через Alt+Tab.")?;
    let path = dir.join("journal.json");
    let mut journal = Journal::load(&path).map_err(|e| {
        format!(
            "Не удалось прочитать {}. Данные не перезаписаны.\n{e}",
            path.display()
        )
    })?;
    let events = EventLoopBuilder::<Command>::with_user_event().build();
    let proxy = events.create_proxy();
    let icon = Icon::from_resource(1, None).ok();
    let mut builder = WindowBuilder::new()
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
    let mut context = WebContext::new(Some(dir.join("WebView")));
    let mut pin = (!journal.diary.locked).then(String::new);
    let entries = pin
        .as_deref()
        .map(|p| journal.diary.open(p))
        .transpose()
        .map_err(|_| "Не удалось расшифровать дневник в этом профиле Windows. Файл не изменён.")?;
    let init = json!({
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
    events.run(move |event, _, flow| {
        let _keep_alive = (&lock, &window, &context);
        let time = clock.elapsed().as_millis() as u64;
        let mut save = false;
        let mut timer_changed = false;
        let mut date = None;
        match event {
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => {
                if journal.timer.running() {
                    journal.timer.toggle(time);
                    let state = json!({"timer":journal.timer,"running":false});
                    let _ = web.evaluate_script(&format!("receiveTimer({state})"));
                }
                if let Err(e) = journal.save(&path) {
                    ui::alert(&format!(
                        "Журнал не сохранён. Проверьте доступ к папке и место на диске.\n{e}"
                    ));
                    *flow = ControlFlow::Wait;
                    return;
                }
                *flow = ControlFlow::Exit;
                return;
            }
            Event::UserEvent(Command::Save { data, today }) => {
                if !journal.accepts(&data) {
                    ui::alert("Не удалось сохранить изменения. Проверьте данные.");
                    return;
                }
                journal.data = *data;
                date = Some(today);
                save = true;
            }
            Event::UserEvent(Command::Today { today }) => date = Some(today),
            Event::UserEvent(Command::Diary{entries})=>{
                if let Some(code)=pin.as_deref(){
                    match diary::Diary::seal(&entries,code){
                        Ok(data)=>{journal.diary=data;save=true;}
                        Err(_)=>ui::alert("Не удалось защитить изменения дневника. Проверьте данные и повторите ввод."),
                    }
                }
            }
            Event::UserEvent(Command::Lock{pin:new_pin,entries})=>{
                if let Some(current)=pin.as_deref(){
                    let code=if current.is_empty(){new_pin.as_deref().unwrap_or_default()}else{current};
                    if code.len()!=4 || !code.bytes().all(|b|b.is_ascii_digit()){
                        let _=web.evaluate_script("diaryError('Нужны четыре цифры')");
                    }else{
                        let result=diary::Diary::seal(&entries,code).and_then(|sealed|{
                            let old=std::mem::replace(&mut journal.diary,sealed);
                            journal.save(&path).inspect_err(|_|journal.diary=old)
                        });
                        if result.is_ok(){
                            pin=None;
                            let _=web.evaluate_script("receiveDiary(null)");
                        }else{
                            let _=web.evaluate_script("diaryError('Не удалось сохранить дневник. Блокировка отменена.')");
                        }
                    }
                }
            }
            Event::UserEvent(Command::Unlock{pin:code})=>{
                if pin.is_none(){
                    if let Ok(entries)=journal.diary.open(&code){
                        pin=Some(code);
                        let _=web.evaluate_script(&format!("receiveDiary({})",json!(entries)));
                    }else{
                        let _=web.evaluate_script("diaryError('Неверный PIN-код или недоступен профиль Windows')");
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
        if (timer_changed || save)
            && let Err(e) = journal.save(&path)
        {
            ui::alert(&format!(
                "Изменения не сохранены. Проверьте доступ к папке и место на диске.\n{e}"
            ));
        }
        if let Some(today) = date {
            let stats = json!({"balance":journal.balance(),"mood":journal.mood(&today)});
            let _ = web.evaluate_script(&format!("receiveStats({stats})"));
        }
        if timer_changed {
            let state = json!({"timer":journal.timer,"running":journal.timer.running()});
            let _ = web.evaluate_script(&format!("receiveTimer({state})"));
        }
        *flow = if journal.timer.running() {
            ControlFlow::WaitUntil(wake)
        } else {
            ControlFlow::Wait
        };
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
