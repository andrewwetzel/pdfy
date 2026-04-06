# PDFy Architecture & Tech Stack

This document outlines the core technology stack and architectural decisions for PDFy: a high-performance, desktop-only PDF editor.

## The Core Stack

- **Framework:** [Tauri](https://tauri.app/) (Rust + Web UI)
- **Frontend / UI:** React (or Svelte/Vue) with standard web UI libraries (e.g., Tailwind CSS)
- **Visual Renderer (Frontend):** [PDF.js](https://mozilla.github.io/pdf.js/) by Mozilla
- **Backend / PDF Engine:** Native Rust (e.g., `lopdf`, `pdf-rs`) or Rust-based C bindings (e.g., to MuPDF or PDFium)

## Intent-Based Architecture

To handle massive PDF files seamlessly and avoid the typical performance bottlenecks associated with Inter-Process Communication (IPC) in Tauri, PDFy uses an **Intent-Based Architecture**. 

### How It Works:
1. **Dumb UI, Smart Backend:** The React frontend acts entirely as a visual projection. It does not parse, modify, or hold the PDF byte data globally.
2. **File Remains Local:** The target PDF document stays on the user's hard drive. It is never completely loaded into the frontend WebView memory.
3. **Frontend Rendering:** Using Tauri's Custom Protocols (`asset://`), the PDF is streamed securely from disk directly to PDF.js inside the WebView for visual preview.
4. **Intent Passing:** When a user executes an action (e.g., highlighting a word, deleting a page), the frontend records the action and sends a lightweight JSON "intent" to the Rust backend via Tauri IPC.
   - *Example Intent:* `{"action": "highlight", "page": 4, "x": 102, "y": 450, "color": "yellow"}`
5. **Backend Execution:** The Rust backend receives this tiny JSON payload, natively opens the file on the OS, injects the structural change directly via the native PDF engine at bare-metal speeds, saves the file directly to disk, and signals the frontend to redraw the affected view.

### Benefits
- **Zero Latency:** Passing ~60-byte JSON strings across the IPC bridge takes microseconds. We completely avoid serializing and passing massive 100MB+ documents back and forth.
- **Minimal Memory Footprint:** The WebView does not balloon in memory padding, preventing the UI crashes often seen in browser-based PDF tools handling dense files (like scanning 1,000-page enterprise documents or architectural blueprints).
- **Native Security & Speed:** Structural manipulation runs natively, side-stepping WebAssembly memory/security restrictions.
