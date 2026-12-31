use std::borrow::Cow;
use wry::http::Response;

macro_rules! art {
    ($path:expr,$($name:literal),+) => {
        match $path {
            $(concat!("/art/",$name,".png") => include_bytes!(concat!("../art/",$name,".png")) as &[u8],)+
            _ => return Response::builder().status(404).body(Cow::Borrowed(&[] as &[u8])).unwrap(),
        }
    };
}

pub fn serve(path: &str) -> Response<Cow<'static, [u8]>> {
    if path == "/preview/messages.js" {
        return Response::builder()
            .header("Content-Type", "text/javascript; charset=utf-8")
            .body(Cow::Owned(crate::lang::script()))
            .unwrap();
    }
    let (mime, bytes): (&str, &'static [u8]) = match path {
        "/" => ("text/html; charset=utf-8", include_bytes!("../Превью.html")),
        "/preview/lang.js" => ("text/javascript", include_bytes!("../preview/lang.js")),
        "/preview/rules.js" => ("text/javascript", include_bytes!("../preview/rules.js")),
        "/preview/plans.js" => ("text/javascript", include_bytes!("../preview/plans.js")),
        "/preview/medals.js" => ("text/javascript", include_bytes!("../preview/medals.js")),
        "/preview/medals.css" => ("text/css", include_bytes!("../preview/medals.css")),
        "/preview/journal.js" => ("text/javascript", include_bytes!("../preview/journal.js")),
        "/preview/timer.js" => ("text/javascript", include_bytes!("../preview/timer.js")),
        "/preview/updates.js" => ("text/javascript", include_bytes!("../preview/updates.js")),
        "/preview/reminders.js" => ("text/javascript", include_bytes!("../preview/reminders.js")),
        "/preview/backups.js" => ("text/javascript", include_bytes!("../preview/backups.js")),
        "/preview/pomodoro.js" => ("text/javascript", include_bytes!("../preview/pomodoro.js")),
        "/preview/style.css" => ("text/css", include_bytes!("../preview/style.css")),
        "/preview/feelings.css" => ("text/css", include_bytes!("../preview/feelings.css")),
        "/preview/feelings.js" => ("text/javascript", include_bytes!("../preview/feelings.js")),
        "/assets/valley-fini.png" => ("image/png", include_bytes!("../assets/valley-fini.png")),
        "/assets/valley-ponchik.png" => {
            ("image/png", include_bytes!("../assets/valley-ponchik.png"))
        }
        "/preview/shop.css" => ("text/css", include_bytes!("../preview/shop.css")),
        "/preview/shop.js" => ("text/javascript", include_bytes!("../preview/shop.js")),
        "/assets/valley.png" => ("image/png", include_bytes!("../assets/valley.png")),
        "/assets/habits.png" => ("image/png", include_bytes!("../assets/habits.png")),
        "/assets/latin.woff2" => ("font/woff2", include_bytes!("../assets/latin.woff2")),
        "/assets/cyrillic.woff2" => ("font/woff2", include_bytes!("../assets/cyrillic.woff2")),
        _ => (
            "image/png",
            art!(
                path,
                "room",
                "medals",
                "postcards",
                "moti-0",
                "moti-1",
                "moti-2",
                "fini-0",
                "fini-1",
                "fini-2",
                "ponchik-0",
                "ponchik-1",
                "ponchik-2",
                "gifts-0",
                "gifts-1",
                "gifts-2",
                "gifts-3",
                "gifts-4",
                "gifts-5",
                "worlds-0-0",
                "worlds-1-0",
                "worlds-2-0",
                "memories-0-0",
                "memories-0-1",
                "memories-1-0",
                "memories-1-1",
                "memories-2-0",
                "memories-2-1",
                "gifts-6",
                "gifts-7",
                "yuki-0",
                "yuki-1",
                "yuki-2",
                "worlds-3-0",
                "memories-3-0",
                "memories-3-1",
                "bunya-0",
                "bunya-1",
                "bunya-2",
                "worlds-4-0",
                "memories-4-0",
                "memories-4-1",
                "bul-0",
                "bul-1",
                "bul-2",
                "worlds-5-0",
                "memories-5-0",
                "memories-5-1",
                "lumi-0",
                "lumi-1",
                "lumi-2",
                "worlds-6-0",
                "memories-6-0",
                "memories-6-1",
                "pufi-0",
                "pufi-1",
                "pufi-2",
                "worlds-7-0",
                "memories-7-0",
                "memories-7-1"
            ),
        ),
    };
    Response::builder()
        .header("Content-Type",mime)
        .header("Cache-Control","no-store")
        .header("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' blob:; media-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
        .body(Cow::Borrowed(bytes)).unwrap()
}

pub fn alert(message: &str) {
    #[link(name = "user32")]
    unsafe extern "system" {
        fn MessageBoxW(hwnd: usize, text: *const u16, title: *const u16, flags: u32) -> i32;
    }
    let text: Vec<_> = message.encode_utf16().chain([0]).collect();
    let title: Vec<_> = "Bullet Journal\0".encode_utf16().collect();
    unsafe {
        MessageBoxW(0, text.as_ptr(), title.as_ptr(), 0x30);
    }
}
