#!/usr/bin/env node
/**
 * PDFy Test Harness — verify PDF.js can load and parse a PDF file without GUI.
 * Usage: node tests/test-pdf-load.mjs [path-to-pdf]
 */
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const pdfPath = process.argv[2];

if (!pdfPath) {
  console.error('Usage: node tests/test-pdf-load.mjs <path-to-pdf>');
  process.exit(1);
}

const absPath = resolve(pdfPath);
if (!existsSync(absPath)) {
  console.error(`[FAIL] File not found: ${absPath}`);
  process.exit(1);
}

console.log(`[INFO] Testing PDF: ${absPath}`);

try {
  const data = readFileSync(absPath);
  console.log(`[INFO] File size: ${(data.length / 1024).toFixed(1)} KB`);

  const uint8 = new Uint8Array(data);
  const doc = await getDocument({ data: uint8 }).promise;

  console.log(`[PASS] PDF loaded successfully`);
  console.log(`  Pages: ${doc.numPages}`);

  // Test outline
  const outline = await doc.getOutline();
  if (outline && outline.length > 0) {
    console.log(`  Outline entries: ${outline.length}`);
    outline.forEach((item, i) => {
      console.log(`    ${i + 1}. ${item.title}`);
    });
  } else {
    console.log(`  Outline: (none)`);
  }

  // Test first page render metadata
  const page = await doc.getPage(1);
  const viewport = page.getViewport({ scale: 1.0 });
  console.log(`  Page 1 dimensions: ${viewport.width.toFixed(0)}x${viewport.height.toFixed(0)}`);

  // Test metadata
  const metadata = await doc.getMetadata();
  if (metadata.info) {
    const info = metadata.info;
    if (info.Title) console.log(`  Title: ${info.Title}`);
    if (info.Author) console.log(`  Author: ${info.Author}`);
    if (info.Creator) console.log(`  Creator: ${info.Creator}`);
  }

  console.log(`\n[PASS] All checks passed for: ${absPath}`);
  process.exit(0);
} catch (err) {
  console.error(`[FAIL] PDF loading/parsing failed:`, err);
  process.exit(1);
}
