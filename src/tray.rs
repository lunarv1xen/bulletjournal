use crate::{Command, lang::text};
use std::{cell::OnceCell, ptr};
use tao::event_loop::EventLoopProxy;
use windows_sys::{
    Win32::{
        Foundation::{ERROR_FILE_NOT_FOUND, HWND, POINT},
        System::{LibraryLoader::GetModuleHandleW, Registry::*},
        UI::{Shell::*, WindowsAndMessaging::*},
    },
    core::w,
};

const CALLBACK: u32 = WM_APP + 213;
thread_local! {
    static EVENTS: OnceCell<EventLoopProxy<Command>>=const { OnceCell::new() };
}

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain([0]).collect()
}

pub fn startup(enabled: bool) -> bool {
    let key = w!("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
    let name = w!("Bullet Journal");
    unsafe {
        if !enabled {
            return matches!(
                RegDeleteKeyValueW(HKEY_CURRENT_USER, key, name),
                0 | ERROR_FILE_NOT_FOUND
            );
        }
        let Ok(path) = std::env::current_exe() else {
            return false;
        };
        let command = wide(&format!("\"{}\" --background", path.display()));
        let mut current = [0u16; 260];
        let mut size = size_of_val(&current) as u32;
        if RegGetValueW(
            HKEY_CURRENT_USER,
            key,
            name,
            RRF_RT_REG_SZ,
            ptr::null_mut(),
            current.as_mut_ptr().cast(),
            &mut size,
        ) == 0
            && current.get(..size as usize / 2) == Some(command.as_slice())
        {
            return true;
        }
        command.len() <= 260
            && RegSetKeyValueW(
                HKEY_CURRENT_USER,
                key,
                name,
                REG_SZ,
                command.as_ptr().cast(),
                (command.len() * 2) as u32,
            ) == 0
    }
}

pub fn install(hwnd: HWND, proxy: EventLoopProxy<Command>) -> bool {
    #[link(name = "wtsapi32", kind = "raw-dylib")]
    unsafe extern "system" {
        fn WTSRegisterSessionNotification(hwnd: HWND, flags: u32) -> i32;
    }
    unsafe {
        WTSRegisterSessionNotification(hwnd, 0);
    }
    EVENTS.with(|slot| slot.set(proxy).is_ok())
        && unsafe {
            let restart = RegisterWindowMessageW(w!("TaskbarCreated"));
            SetWindowSubclass(hwnd, Some(callback), 1, restart as usize) != 0
        }
}

pub fn reopen() -> bool {
    unsafe {
        let hwnd = FindWindowW(ptr::null(), w!("Bullet Journal"));
        !hwnd.is_null() && PostMessageW(hwnd, CALLBACK, 0, WM_LBUTTONUP as isize) != 0
    }
}

unsafe extern "system" fn callback(
    hwnd: HWND,
    msg: u32,
    wp: usize,
    lp: isize,
    _id: usize,
    restart: usize,
) -> isize {
    let action = if msg == CALLBACK {
        match lp as u32 {
            WM_LBUTTONUP | NIN_BALLOONUSERCLICK => Command::Show,
            WM_RBUTTONUP => unsafe {
                let menu = CreatePopupMenu();
                AppendMenuW(menu, MF_STRING, 1, wide(text("showJournal")).as_ptr());
                AppendMenuW(menu, MF_STRING, 2, wide(text("exitJournal")).as_ptr());
                let mut point = POINT::default();
                GetCursorPos(&mut point);
                SetForegroundWindow(hwnd);
                let choice = TrackPopupMenu(
                    menu,
                    TPM_RETURNCMD | TPM_RIGHTBUTTON,
                    point.x,
                    point.y,
                    0,
                    hwnd,
                    ptr::null(),
                );
                DestroyMenu(menu);
                PostMessageW(hwnd, WM_NULL, 0, 0);
                match choice {
                    1 => Command::Show,
                    2 => Command::Quit,
                    _ => return 0,
                }
            },
            _ => return 0,
        }
    } else if msg == 0x02b1 && wp == 7 {
        Command::AutoLock
    } else if restart != 0 && msg as usize == restart {
        Command::RestoreTray
    } else {
        return unsafe { DefSubclassProc(hwnd, msg, wp, lp) };
    };
    EVENTS.with(|slot| {
        if let Some(proxy) = slot.get() {
            let _ = proxy.send_event(action);
        }
    });
    0
}

fn copy(dst: &mut [u16], s: &str) {
    let mut i = 0;
    for c in s.chars() {
        if i + c.len_utf16() >= dst.len() {
            break;
        }
        i += c.encode_utf16(&mut dst[i..]).len();
    }
}

fn data(hwnd: HWND) -> NOTIFYICONDATAW {
    NOTIFYICONDATAW {
        cbSize: size_of::<NOTIFYICONDATAW>() as u32,
        hWnd: hwnd,
        uID: 1,
        ..Default::default()
    }
}
pub fn add(hwnd: HWND) -> bool {
    let mut item = data(hwnd);
    item.uFlags = NIF_ICON | NIF_TIP | NIF_MESSAGE;
    item.uCallbackMessage = CALLBACK;
    copy(&mut item.szTip, "Bullet Journal");
    unsafe {
        item.hIcon = LoadIconW(GetModuleHandleW(ptr::null()), 1usize as _);
        Shell_NotifyIconW(NIM_ADD, &item) != 0
    }
}
pub fn remove(hwnd: HWND) {
    unsafe {
        Shell_NotifyIconW(NIM_DELETE, &data(hwnd));
    }
}
pub fn notify(hwnd: HWND, message: &str, silent: bool) -> bool {
    let mut item = data(hwnd);
    item.uFlags = NIF_INFO;
    item.dwInfoFlags = NIIF_INFO | if silent { NIIF_NOSOUND } else { 0 };
    copy(&mut item.szInfoTitle, "Bullet Journal");
    copy(&mut item.szInfo, message);
    unsafe { Shell_NotifyIconW(NIM_MODIFY, &item) != 0 }
}
