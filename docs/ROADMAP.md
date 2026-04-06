# PDFy Feature Roadmap

## Phase 1: Foundation & The MVP Viewer
- [x] **High-Fidelity Rendering Engine**
  - [x] Support embedded fonts
  - [x] Render vector paths
  - [x] Handle layers
  - [x] Display raster images
- [x] **Standard Navigation**
  - [x] Zoom support (marquee, scroll)
  - [x] Pan support
  - [x] Fit-to-width and fit-to-page
  - [x] Continuous scrolling
- [x] **Outline/Bookmark Navigation**
  - [x] Parse and display document table of contents
  - [x] Clickable navigation panel links
- [ ] **Search Functionality**
  - [ ] Basic text search (Ctrl+F)
  - [ ] Exact match option
  - [ ] Case sensitivity toggle
- [x] **Non-Destructive Save**
  - [x] Open and parse pdf structure without corruption
  - [x] Save as new file preserving the cross-reference table

## Phase 2: Assembly, Markup, & Forms (The "Prosumer" Tier)
- [ ] **Page Manipulation**
  - [ ] Insert/extract individual pages
  - [ ] Delete/reorder pages via drag-and-drop
  - [ ] Rotate pages locally (context viewing) and permanently (saved to file)
  - [ ] Merge standard PDFs
  - [ ] Split PDFs into separate files
- [ ] **Annotations & Markup**
  - [ ] Text highlights, underlines, and strikethroughs
  - [ ] Sticky notes UI
  - [ ] Text box tool (overlay over document)
  - [ ] Freehand drawing
  - [ ] Basic shape injection (rectangles, arrows, lines)
- [ ] **Form Filling**
  - [ ] Standard AcroForms support
  - [ ] Read/write text fields
  - [ ] Toggle checkboxes and select dropdowns
- [ ] **Basic Signatures**
  - [ ] Import image signature (PNG transparency)
  - [ ] Drag, drop, and stamp signature onto document

## Phase 3: True Content Editing (The "Acrobat" Competitor)
- [ ] **Text Editing (Line-Level)**
  - [ ] Deep click into existing text
  - [ ] Type corrections/insertions
  - [ ] Change font style/type
  - [ ] Adjust font sizes
  - [ ] Modify colors
- [ ] **Image Editing**
  - [ ] Select existing images in PDF
  - [ ] Extract to external format (PNG/JPG)
  - [ ] Delete, resize, and replace options
- [ ] **Security & Encryption**
  - [ ] Open password support
  - [ ] Permissions passwords (restrict printing, copying, editing)
- [ ] **Watermarking**
  - [ ] Text watermarks
  - [ ] Image watermarks
  - [ ] Configurable opacity and z-index positioning (front/behind text)
- [ ] **True Digital Signatures**
  - [ ] PKI / cryptographic certificate-based signing integrations

## Phase 4: Advanced, Enterprise, & Niche Features
- [ ] **Optical Character Recognition (OCR)**
  - [ ] Tesseract (or alternative) integration pipeline
  - [ ] Convert flat scans to selectable, hidden text layers
- [ ] **True Text Reflow**
  - [ ] Automatic word wrap within edited paragraphs
  - [ ] Push subsequent paragraphs algorithm logic
- [ ] **True Redaction**
  - [ ] Destructive black box rendering
  - [ ] Purge underlying document data (sanitize)
- [ ] **Form Creation**
  - [ ] Interactive form builder
  - [ ] Config fields: text fields, radio buttons, export values
- [ ] **File Conversion**
  - [ ] Export PDF to Word
  - [ ] Export PDF to Excel/PowerPoint
  - [ ] Export PDF to HTML
- [ ] **Bates Numbering**
  - [ ] Sequential numbering input for legal prep
- [ ] **Accessibility & Tagging**
  - [ ] Reading-order tags logic for screen readers
- [ ] **Measurement Tools**
  - [ ] Scale-calibrated perimeter/distance/area mapping tools
