import puppeteer from 'puppeteer';

async function run() {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.message));

  await page.goto('http://localhost:1420', { waitUntil: 'networkidle2' });
  
  // Wait for canvas to render
  await page.waitForSelector('canvas', { timeout: 10000 }).catch(() => console.log("Canvas timeout"));
  await page.waitForTimeout(2000); 
  
  const data = await page.evaluate(() => {
     const tl = document.querySelector('.textLayer');
     if (!tl) return "No textLayer found";
     const spans = tl.querySelectorAll('span');
     
     // Let's test the search highlights too
     const searchInput = document.querySelector('input[placeholder="Find in document..."]');
     let searchExists = !!searchInput;
     
     return {
        textLayerExists: !!tl,
        spanCount: spans.length,
        firstSpan: spans.length ? spans[0].outerHTML : "None",
        searchExists
     };
  });
  
  console.log("DOM State:", data);
  await browser.close();
}

run().catch(console.error);
