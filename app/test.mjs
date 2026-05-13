import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'fs';

const pdfPath = './public/mock.pdf';

async function run() {
  const data = new Uint8Array(fs.readFileSync(pdfPath));
  const doc = await pdfjsLib.getDocument(data).promise;
  const page = await doc.getPage(1);
  const textContent = await page.getTextContent();
  
  console.log("Items count:", textContent.items.length);
  
  let pageText = "";
  for (let j = 0; j < textContent.items.length; j++) {
    const item = textContent.items[j];
    pageText += item.str;
    if (item.hasEOL) pageText += "\n";
  }
  
  console.log("--- Extracted Text ---");
  console.log(pageText.substring(0, 500));
  
  const query = "testing";
  let pattern = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(pattern, 'i');
  
  let match;
  let count = 0;
  while ((match = regex.exec(pageText)) !== null) {
      count++;
  }
  console.log(`Found ${count} matches for ${query}`);
}
run();
