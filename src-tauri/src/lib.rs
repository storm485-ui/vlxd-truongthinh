use std::fs;
use tauri::Manager;

// Initialize database directory and return the database path
#[tauri::command]
fn get_database_path(app: tauri::AppHandle) -> Result<String, String> {
    // Get app data directory
    let app_data_dir = app.path().app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;
    
    // Create directory if it doesn't exist
    fs::create_dir_all(&app_data_dir)
        .map_err(|e| format!("Failed to create app data dir: {}", e))?;
    
    // Build database path
    let db_path = app_data_dir.join("vlxd.db");
    
    // Convert to string with forward slashes (SQLite prefers this)
    let path_str = db_path.to_string_lossy().replace("\\", "/");
    
    Ok(path_str)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![get_database_path])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
