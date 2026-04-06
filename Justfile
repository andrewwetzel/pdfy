set export := true
set shell := ["bash", "-c"]

default: help

# Show available commands
help:
    @just --list --justfile {{justfile()}} --unsorted

# Install standard dependencies
install:
    cd app && npm install

# Run the Tauri application in development mode
dev:
    cd app && npm run tauri dev

# Build the Tauri application for production
build:
    cd app && npm run tauri build

# Build and run the release application
run: build
    ./app/src-tauri/target/release/tauri-app

# Display the current planned version
version:
    @echo "v0.1.0-Phase1"

# Run tests or checks
check:
    cd app && npx tsc --noEmit
    cd app && cargo check --manifest-path src-tauri/Cargo.toml

