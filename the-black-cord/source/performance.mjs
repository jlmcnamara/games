import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {mkdirSync} from 'node:fs';
import {gameUrl} from './locate.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
mkdirSync('after',{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
try {
const page=await browser.newPage({viewport:{width:1280,height:720}});
page.on('pageerror',e=>console.error(e.message));
page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
await page.goto(gameUrl);
const click=id=>page.locator('[data-id="'+id+'"]').click();
const shot=name=>page.screenshot({path:'after/'+name+'.png'});
await click('local');await click('start');await page.waitForTimeout(3720);await shot('intro');await click('skip');
await page.waitForTimeout(1900);await shot('stage');
await page.keyboard.down('d');await page.waitForTimeout(800);await page.keyboard.up('d');await page.keyboard.press('g');await page.waitForTimeout(177);await shot('hit');await shot('motion');
console.log('Mean frame ms',await page.evaluate(async()=>{const t=performance.now();for(let i=0;i<60;i++)await new Promise(requestAnimationFrame);return (performance.now()-t)/60}));
}finally{await browser.close()}
