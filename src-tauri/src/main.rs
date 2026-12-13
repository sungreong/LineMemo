#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use chrono::Local;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    env,
    fmt::Display,
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager, WindowEvent,
};
use tauri_plugin_autostart::ManagerExt;

const APP_DIR_NAME: &str = "LineMemoLite";
const DATA_FILE_NAME: &str = "data.json";
const STORAGE_CONFIG_FILE_NAME: &str = "storage.json";
const ENCRYPTED_VALUE_KEY: &str = "encryptedValue";
const ENCRYPTION_SCHEME: &str = "windows-dpapi-user-v1";

#[derive(Default)]
struct DesktopPreferences {
    minimize_to_tray: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DesktopPreferencesInput {
    minimize_to_tray: bool,
    launch_on_startup: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DesktopPreferencesStatus {
    minimize_to_tray: bool,
    launch_on_startup: bool,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct StorageConfig {
    data_file_path: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StoragePathStatus {
    path: String,
    default_path: String,
    custom: bool,
}

fn app_dir() -> Result<PathBuf, String> {
    let appdata = env::var_os("APPDATA").ok_or("APPDATA environment variable is not available")?;
    Ok(PathBuf::from(appdata).join(APP_DIR_NAME))
}

fn default_data_path() -> Result<PathBuf, String> {
    Ok(app_dir()?.join(DATA_FILE_NAME))
}

fn storage_config_path() -> Result<PathBuf, String> {
    Ok(app_dir()?.join(STORAGE_CONFIG_FILE_NAME))
}

fn read_storage_config() -> Result<StorageConfig, String> {
    let path = storage_config_path()?;
    if !path.exists() {
        return Ok(StorageConfig::default());
    }
    let text = fs::read_to_string(path).map_err(error_to_string)?;
    serde_json::from_str(&text).map_err(error_to_string)
}

fn write_storage_config(path: Option<&Path>) -> Result<(), String> {
    let config_path = storage_config_path()?;
    ensure_parent(&config_path)?;
    if let Some(path) = path {
        let config = StorageConfig {
            data_file_path: Some(path.display().to_string()),
        };
        replace_file(
            &config_path,
            serde_json::to_vec_pretty(&config)
                .map_err(error_to_string)?
                .as_slice(),
        )?;
    } else if config_path.exists() {
        fs::remove_file(config_path).map_err(error_to_string)?;
    }
    Ok(())
}

fn configured_data_path() -> Result<Option<PathBuf>, String> {
    read_storage_config()?
        .data_file_path
        .as_deref()
        .map(resolve_user_data_path)
        .transpose()
}

fn data_path() -> Result<PathBuf, String> {
    Ok(configured_data_path()?.unwrap_or(default_data_path()?))
}

fn backup_dir() -> Result<PathBuf, String> {
    Ok(app_dir()?.join("backup"))
}

fn default_data() -> Value {
    json!({
        "version": "0.1",
        "tabs": [
            { "id": "all", "name": "전체", "order": 0, "system": true },
            { "id": "inbox", "name": "Inbox", "order": 1, "system": true },
            { "id": "account", "name": "계정/접속", "order": 2, "system": false },
            { "id": "ssh", "name": "SSH/서버", "order": 3, "system": false },
            { "id": "api", "name": "API", "order": 4, "system": false },
            { "id": "code", "name": "코드", "order": 5, "system": false },
            { "id": "prompt", "name": "프롬프트", "order": 6, "system": false },
            { "id": "sql", "name": "SQL", "order": 7, "system": false },
            { "id": "phrase", "name": "업무문구", "order": 8, "system": false },
            { "id": "etc", "name": "기타", "order": 9, "system": false }
        ],
        "cards": [],
        "settings": {
            "rememberLastTab": true,
            "lastTabId": "inbox",
            "autoClearClipboard": false,
            "clipboardClearSeconds": 30,
            "secretRevealSeconds": 10,
            "confirmBeforeDelete": true,
            "confirmBeforeSave": true,
            "fontSize": "normal",
            "colorTheme": "warm",
            "darkMode": false,
            "minimizeToTray": false,
            "launchOnStartup": false,
            "expiryNotifications": false,
            "expiryNotificationIntervalHours": 24,
            "expiryNotifyBeforeDays": 7,
            "expiryNotificationLastRunAt": "",
            "acknowledgedPlainTextWarning": false,
            "lockEnabled": false,
            "lockPasswordHash": "",
            "lockPasswordSalt": "",
            "lockPasswordAlgorithm": "PBKDF2-SHA256",
            "lockPasswordIterations": 210000,
            "lockTimeoutMinutes": 60
        }
    })
}

fn validate_data(data: &Value) -> Result<(), String> {
    if !data.is_object() {
        return Err("데이터는 JSON object여야 합니다.".into());
    }
    if !data.get("tabs").is_some_and(Value::is_array) {
        return Err("tabs 배열이 필요합니다.".into());
    }
    if !data.get("cards").is_some_and(Value::is_array) {
        return Err("cards 배열이 필요합니다.".into());
    }
    if !data.get("settings").is_some_and(Value::is_object) {
        return Err("settings object가 필요합니다.".into());
    }
    Ok(())
}

fn encrypted_payload(ciphertext: String) -> Value {
    json!({
        "scheme": ENCRYPTION_SCHEME,
        "ciphertext": ciphertext
    })
}

fn encrypted_payload_ciphertext(value: &Value) -> Result<&str, String> {
    if let Some(text) = value.as_str() {
        return Ok(text);
    }
    let object = value
        .as_object()
        .ok_or("암호화된 민감값 형식이 올바르지 않습니다.")?;
    let scheme = object
        .get("scheme")
        .and_then(Value::as_str)
        .unwrap_or(ENCRYPTION_SCHEME);
    if scheme != ENCRYPTION_SCHEME {
        return Err(format!("지원하지 않는 민감값 암호화 형식입니다: {scheme}"));
    }
    object
        .get("ciphertext")
        .and_then(Value::as_str)
        .ok_or("암호화된 민감값 본문이 없습니다.".into())
}

const DRAFT_KEY: &str = "cardEditorDraftSnapshot";
const PROTECTED_DRAFT: &str = "encryptedCardEditorDraft";

fn decrypt_data_for_app(data: &Value) -> Result<Value, String> {
    let mut next = data.clone();
    if let Some(settings) = next.get_mut("settings").and_then(Value::as_object_mut) {
        if let Some(payload) = settings.remove(PROTECTED_DRAFT) {
            let text = decrypt_secret_value(encrypted_payload_ciphertext(&payload)?)?;
            settings.insert(
                DRAFT_KEY.into(),
                serde_json::from_str(&text).map_err(error_to_string)?,
            );
        }
    }
    let cards = match next.get_mut("cards").and_then(Value::as_array_mut) {
        Some(cards) => cards,
        None => return Ok(next),
    };

    for card in cards {
        let Some(items) = card.get_mut("items").and_then(Value::as_array_mut) else {
            continue;
        };
        for item in items {
            let Some(object) = item.as_object_mut() else {
                continue;
            };
            let Some(encrypted) = object.get(ENCRYPTED_VALUE_KEY) else {
                continue;
            };
            let ciphertext = encrypted_payload_ciphertext(encrypted)?;
            let plaintext = decrypt_secret_value(ciphertext)?;
            object.insert("secret".into(), Value::Bool(true));
            object.insert("value".into(), Value::String(plaintext));
            object.remove(ENCRYPTED_VALUE_KEY);
        }
    }

    Ok(next)
}

fn encrypt_data_for_storage(data: &Value) -> Result<Value, String> {
    let mut next = data.clone();
    if let Some(settings) = next.get_mut("settings").and_then(Value::as_object_mut) {
        if let Some(draft) = settings.remove(DRAFT_KEY).filter(|value| !value.is_null()) {
            let text = serde_json::to_string(&draft).map_err(error_to_string)?;
            settings.insert(
                PROTECTED_DRAFT.into(),
                encrypted_payload(encrypt_secret_value(&text)?),
            );
        }
    }
    let cards = match next.get_mut("cards").and_then(Value::as_array_mut) {
        Some(cards) => cards,
        None => return Ok(next),
    };

    for card in cards {
        let Some(items) = card.get_mut("items").and_then(Value::as_array_mut) else {
            continue;
        };
        for item in items {
            let Some(object) = item.as_object_mut() else {
                continue;
            };
            let secret = object
                .get("secret")
                .and_then(Value::as_bool)
                .unwrap_or(false);
            if object.contains_key(ENCRYPTED_VALUE_KEY) {
                // A previous file may contain both legacy and already protected rows.
                object.insert("secret".into(), Value::Bool(true));
                object.insert("value".into(), Value::String(String::new()));
                continue;
            }
            if !secret {
                continue;
            }

            let plaintext = object
                .get("value")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            if plaintext.is_empty() {
                object.remove(ENCRYPTED_VALUE_KEY);
                continue;
            }

            let ciphertext = encrypt_secret_value(&plaintext)?;
            object.insert(ENCRYPTED_VALUE_KEY.into(), encrypted_payload(ciphertext));
            object.insert("value".into(), Value::String(String::new()));
        }
    }

    Ok(next)
}

#[cfg(target_os = "windows")]
fn encrypt_secret_value(value: &str) -> Result<String, String> {
    use std::ptr;
    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::Security::Cryptography::{CryptProtectData, CRYPT_INTEGER_BLOB};

    let bytes = value.as_bytes();
    let mut input = CRYPT_INTEGER_BLOB {
        cbData: bytes.len() as u32,
        pbData: bytes.as_ptr() as *mut u8,
    };
    let mut output = CRYPT_INTEGER_BLOB {
        cbData: 0,
        pbData: ptr::null_mut(),
    };

    let ok = unsafe {
        CryptProtectData(
            &mut input,
            ptr::null(),
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            0,
            &mut output,
        )
    };
    if ok == 0 {
        return Err("Windows DPAPI 민감값 암호화에 실패했습니다.".into());
    }

    let protected = unsafe {
        let slice = std::slice::from_raw_parts(output.pbData, output.cbData as usize);
        let copied = slice.to_vec();
        LocalFree(output.pbData as *mut _);
        copied
    };
    Ok(BASE64.encode(protected))
}

#[cfg(target_os = "windows")]
fn decrypt_secret_value(value: &str) -> Result<String, String> {
    use std::ptr;
    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::Security::Cryptography::{CryptUnprotectData, CRYPT_INTEGER_BLOB};

    let bytes = BASE64
        .decode(value)
        .map_err(|_| "암호화된 민감값을 읽을 수 없습니다.")?;
    let mut input = CRYPT_INTEGER_BLOB {
        cbData: bytes.len() as u32,
        pbData: bytes.as_ptr() as *mut u8,
    };
    let mut output = CRYPT_INTEGER_BLOB {
        cbData: 0,
        pbData: ptr::null_mut(),
    };

    let ok = unsafe {
        CryptUnprotectData(
            &mut input,
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null_mut(),
            0,
            &mut output,
        )
    };
    if ok == 0 {
        return Err("Windows DPAPI 민감값 복호화에 실패했습니다. 같은 Windows 사용자 계정에서 열어야 합니다.".into());
    }

    let plaintext = unsafe {
        let slice = std::slice::from_raw_parts(output.pbData, output.cbData as usize);
        let copied = slice.to_vec();
        LocalFree(output.pbData as *mut _);
        copied
    };
    String::from_utf8(plaintext).map_err(|_| "민감값 복호화 결과가 올바른 UTF-8이 아닙니다.".into())
}

#[cfg(not(target_os = "windows"))]
fn encrypt_secret_value(_value: &str) -> Result<String, String> {
    Err("민감값 파일 암호화는 Windows DPAPI가 있는 Windows 빌드에서만 사용할 수 있습니다.".into())
}

#[cfg(not(target_os = "windows"))]
fn decrypt_secret_value(_value: &str) -> Result<String, String> {
    Err("민감값 파일 복호화는 Windows DPAPI가 있는 Windows 빌드에서만 사용할 수 있습니다.".into())
}

fn ensure_parent(path: &Path) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(error_to_string)?;
    }
    Ok(())
}

// Keep the previous file in place until the complete replacement is on disk.
fn replace_file(path: &Path, bytes: &[u8]) -> Result<(), String> {
    ensure_parent(path)?;
    let tmp = path.with_file_name(format!(
        ".linememo-{}-{}.tmp",
        std::process::id(),
        Local::now().format("%s%f")
    ));
    let mut file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&tmp)
        .map_err(error_to_string)?;
    let result = file.write_all(bytes).and_then(|_| file.sync_all());
    drop(file);
    if let Err(error) = result.and_then(|_| fs::rename(&tmp, path)) {
        let _ = fs::remove_file(&tmp);
        return Err(error_to_string(error));
    }
    Ok(())
}

fn backup_existing_file(path: &Path) -> Result<(), String> {
    if !path.try_exists().map_err(error_to_string)? {
        return Ok(());
    }
    let bytes = fs::read(path).map_err(error_to_string)?;
    let mut previous: Value = serde_json::from_slice(&bytes)
        .map_err(|_| "기존 파일을 읽을 수 없어 덮어쓰지 않았습니다.")?;
    validate_data(&previous)?;
    // Protect legacy drafts and marked plaintext without decrypting existing ciphertext.
    let legacy = !previous["settings"][DRAFT_KEY].is_null()
        || previous["cards"]
            .as_array()
            .into_iter()
            .flatten()
            .flat_map(|card| card["items"].as_array().into_iter().flatten())
            .any(|item| {
                item["secret"] == true && item["value"].as_str().is_some_and(|s| !s.is_empty())
            });
    let backup = backup_dir()?.join(
        Local::now()
            .format("data_%Y%m%d_%H%M%S_%f.json")
            .to_string(),
    );
    if legacy {
        previous = encrypt_data_for_storage(&previous)?;
        return replace_file(
            &backup,
            &serde_json::to_vec(&previous).map_err(error_to_string)?,
        );
    }
    replace_file(&backup, &bytes)
}

fn write_data_to_path(path: &Path, data: &Value) -> Result<(), String> {
    validate_data(data)?;
    let storage_data = encrypt_data_for_storage(data)?;
    let bytes = serde_json::to_vec_pretty(&storage_data).map_err(error_to_string)?;
    backup_existing_file(path)?;
    replace_file(path, &bytes)
}

fn write_data_atomically(data: &Value) -> Result<(), String> {
    write_data_to_path(&data_path()?, data)
}

fn storage_path_status() -> Result<StoragePathStatus, String> {
    let default_path = default_data_path()?;
    let active_path = data_path()?;
    let custom = configured_data_path()?.is_some();
    Ok(StoragePathStatus {
        path: active_path.display().to_string(),
        default_path: default_path.display().to_string(),
        custom,
    })
}

fn resolve_user_data_path(input: &str) -> Result<PathBuf, String> {
    let text = input.trim();
    if text.is_empty() {
        return Err("저장 위치를 입력하세요.".into());
    }
    let mut path = PathBuf::from(text);
    if !path.is_absolute() {
        return Err("드라이브를 포함한 전체 경로를 입력하세요.".into());
    }
    if (path.exists() && path.is_dir()) || path.extension().is_none() {
        path = path.join(DATA_FILE_NAME);
    }
    if !path
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("json"))
        || path
            .file_name()
            .is_some_and(|name| name.eq_ignore_ascii_case(STORAGE_CONFIG_FILE_NAME))
        || path
            .components()
            .any(|part| matches!(part, std::path::Component::ParentDir))
    {
        return Err(
            "저장할 폴더 또는 .json 파일을 지정하세요. storage.json은 설정 전용입니다.".into(),
        );
    }
    Ok(path)
}

fn read_or_seed_data() -> Result<Value, String> {
    let path = data_path()?;
    if !path.exists() {
        let data = default_data();
        write_data_atomically(&data)?;
        return Ok(data);
    }
    let text = fs::read_to_string(&path).map_err(error_to_string)?;
    let data: Value = serde_json::from_str(&text).map_err(error_to_string)?;
    validate_data(&data)?;
    decrypt_data_for_app(&data)
}

#[tauri::command]
fn get_data_file_path() -> Result<String, String> {
    Ok(data_path()?.display().to_string())
}

#[tauri::command]
fn get_storage_path_status() -> Result<StoragePathStatus, String> {
    storage_path_status()
}

#[tauri::command]
fn load_data() -> Result<Value, String> {
    read_or_seed_data()
}

#[tauri::command]
fn save_data(data: Value) -> Result<Value, String> {
    write_data_atomically(&data)?;
    Ok(data)
}

#[tauri::command]
fn export_data() -> Result<Value, String> {
    let data = read_or_seed_data()?;
    encrypt_data_for_storage(&data)
}

#[tauri::command]
fn import_data(data: Value) -> Result<Value, String> {
    validate_data(&data)?;
    let decrypted = decrypt_data_for_app(&data)?;
    write_data_atomically(&decrypted)?;
    Ok(decrypted)
}

#[tauri::command]
fn decode_import_data(data: Value) -> Result<Value, String> {
    validate_data(&data)?;
    decrypt_data_for_app(&data)
}

#[tauri::command]
fn save_backup_file(suggested_name: String, contents: String) -> Result<Option<String>, String> {
    let file_name = if suggested_name.trim().is_empty() {
        "linememo-backup.json"
    } else {
        suggested_name.trim()
    };
    let Some(path) = rfd::FileDialog::new()
        .add_filter("LineMemo JSON 백업", &["json"])
        .set_file_name(file_name)
        .save_file()
    else {
        return Ok(None);
    };
    if !path
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("json"))
    {
        return Err("백업 파일 확장자는 .json이어야 합니다.".into());
    }
    if let Ok(existing) = path.canonicalize() {
        for reserved in [data_path()?, default_data_path()?, storage_config_path()?] {
            if reserved.canonicalize().ok().as_ref() == Some(&existing) {
                return Err("앱 데이터와 다른 백업 파일명을 선택하세요.".into());
            }
        }
    }
    replace_file(&path, contents.as_bytes())?;
    Ok(Some(path.display().to_string()))
}

#[tauri::command]
fn reveal_backup_file(path: String) -> Result<(), String> {
    let file = PathBuf::from(path);
    if !file.is_file() {
        return Err("저장된 백업 파일을 찾을 수 없습니다.".into());
    }

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(format!("/select,{}", file.display()))
            .spawn()
            .map_err(error_to_string)?;
        return Ok(());
    }

    #[cfg(not(target_os = "windows"))]
    Err("파일 위치 열기는 Windows 설치 앱에서 사용할 수 있습니다.".into())
}

#[tauri::command]
fn set_data_file_path(path: String, data: Value) -> Result<StoragePathStatus, String> {
    validate_data(&data)?;
    let target = resolve_user_data_path(&path)?;
    write_data_to_path(&target, &data)?;
    write_storage_config(Some(&target))?;
    storage_path_status()
}

#[tauri::command]
fn reset_data_file_path(data: Value) -> Result<StoragePathStatus, String> {
    validate_data(&data)?;
    let target = default_data_path()?;
    write_data_to_path(&target, &data)?;
    write_storage_config(None)?;
    storage_path_status()
}

#[tauri::command]
fn set_desktop_preferences(
    app: tauri::AppHandle,
    prefs: DesktopPreferencesInput,
) -> Result<DesktopPreferencesStatus, String> {
    {
        let state = app.state::<Mutex<DesktopPreferences>>();
        let mut desktop = state.lock().map_err(error_to_string)?;
        desktop.minimize_to_tray = prefs.minimize_to_tray;
    }

    let autostart = app.autolaunch();
    if prefs.launch_on_startup {
        autostart.enable().map_err(error_to_string)?;
    } else {
        autostart.disable().map_err(error_to_string)?;
    }

    Ok(DesktopPreferencesStatus {
        minimize_to_tray: prefs.minimize_to_tray,
        launch_on_startup: autostart.is_enabled().map_err(error_to_string)?,
    })
}

#[tauri::command]
fn get_desktop_preferences(app: tauri::AppHandle) -> Result<DesktopPreferencesStatus, String> {
    let minimize_to_tray = {
        let state = app.state::<Mutex<DesktopPreferences>>();
        let desktop = state.lock().map_err(error_to_string)?;
        desktop.minimize_to_tray
    };
    Ok(DesktopPreferencesStatus {
        minimize_to_tray,
        launch_on_startup: app.autolaunch().is_enabled().map_err(error_to_string)?,
    })
}

fn show_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn handle_second_instance(app: &tauri::AppHandle, args: Vec<String>) {
    let launched_by_startup = args.iter().any(|arg| arg == "--startup");
    if !launched_by_startup {
        show_main_window(app);
    }
}

fn error_to_string(error: impl Display) -> String {
    error.to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn replaces_existing_file_and_cleans_temporary_files_on_failure() {
        let dir = env::temp_dir().join(format!("linememo-test-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let file = dir.join("data.json");
        replace_file(&file, b"first").unwrap();
        replace_file(&file, b"second").unwrap();
        assert_eq!(fs::read(&file).unwrap(), b"second");
        let blocked = dir.join("directory");
        fs::create_dir(&blocked).unwrap();
        assert!(replace_file(&blocked, b"ignored").is_err());
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 2);
        fs::remove_file(file).unwrap();
        fs::remove_dir(blocked).unwrap();
        fs::remove_dir(dir).unwrap();
    }

    #[test]
    fn rejects_invalid_storage_names() {
        let dir = env::temp_dir();
        for name in ["storage.json", "config.ini", "../data.json"] {
            assert!(resolve_user_data_path(&dir.join(name).to_string_lossy()).is_err());
        }
    }

    #[test]
    #[cfg(target_os = "windows")]
    fn encrypts_secret_values_for_storage_and_restores_them_for_the_app() {
        let data = json!({
            "version": "0.1",
            "tabs": [{ "id": "inbox", "name": "Inbox", "order": 0, "system": true }],
            "cards": [{
                "id": "card-1",
                "tabId": "inbox",
                "title": "Secrets",
                "description": "",
                "tags": [],
                "items": [
                    { "id": "line-secret", "label": "token", "value": "secret-token", "type": "text", "secret": true, "order": 1 },
                    { "id": "line-plain", "label": "note", "value": "plain-note", "type": "text", "secret": false, "order": 2 }
                ]
            }],
            "settings": { "cardEditorDraftSnapshot": { "draft": {"quickValues":"draft-secret"} } }
        });

        let stored = encrypt_data_for_storage(&data).expect("encrypt storage data");
        assert!(!stored.to_string().contains("draft-secret"));
        assert_eq!(decrypt_data_for_app(&stored).unwrap(), data);
        let items = stored["cards"][0]["items"].as_array().expect("items");
        assert_eq!(items[0]["value"], "");
        assert!(items[0][ENCRYPTED_VALUE_KEY]["ciphertext"]
            .as_str()
            .is_some());
        assert_eq!(items[1]["value"], "plain-note");
        assert!(serde_json::to_string(&stored)
            .unwrap()
            .contains("plain-note"));
        assert!(!serde_json::to_string(&stored)
            .unwrap()
            .contains("secret-token"));

        let restored = decrypt_data_for_app(&stored).expect("decrypt app data");
        assert_eq!(restored["cards"][0]["items"][0]["value"], "secret-token");
        assert!(restored["cards"][0]["items"][0]
            .get(ENCRYPTED_VALUE_KEY)
            .is_none());
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            handle_second_instance(app, args);
        }))
        .manage(Mutex::new(DesktopPreferences::default()))
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--startup"]),
        ))
        .setup(|app| {
            let show = MenuItem::with_id(app, "show", "열기", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "종료", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;
            let mut tray = TrayIconBuilder::with_id("main")
                .tooltip("LineMemo Lite")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_tray_icon_event(|tray, event| {
                    if matches!(
                        event,
                        TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        }
                    ) {
                        show_main_window(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            let start_hidden = env::args().any(|arg| arg == "--startup")
                && read_or_seed_data()
                    .ok()
                    .and_then(|data| data.get("settings")?.get("minimizeToTray")?.as_bool())
                    .unwrap_or(false);
            if start_hidden {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.hide();
                }
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let should_hide = window
                    .state::<Mutex<DesktopPreferences>>()
                    .lock()
                    .map(|desktop| desktop.minimize_to_tray)
                    .unwrap_or(false);
                if should_hide {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => show_main_window(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            get_data_file_path,
            get_storage_path_status,
            load_data,
            save_data,
            export_data,
            import_data,
            decode_import_data,
            save_backup_file,
            reveal_backup_file,
            set_data_file_path,
            reset_data_file_path,
            set_desktop_preferences,
            get_desktop_preferences
        ])
        .run(tauri::generate_context!())
        .expect("error while running LineMemo Lite");
}
