use lopdf::Document;
use std::fs;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
fn read_pdf_bytes(path: String) -> Result<Vec<u8>, String> {
    fs::read(&path).map_err(|e| format!("Failed to read file '{}': {}", path, e))
}

#[tauri::command]
fn save_pdf_as(input_path: String, output_path: String) -> Result<String, String> {
    // Phase 1: Non-Destructive Save: Open and parse pdf structure without corruption
    let mut doc = match Document::load(&input_path) {
        Ok(d) => d,
        Err(e) => return Err(format!("Failed to load PDF: {}", e)),
    };
    
    // Save as new file preserving the cross-reference table
    match doc.save(&output_path) {
        Ok(_) => Ok("Saved successfully".into()),
        Err(e) => Err(format!("Failed to save PDF: {}", e)),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![greet, save_pdf_as, read_pdf_bytes])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
