const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const fixture = { creatures: [{
  name: 'Zkušební bestie',
  description: 'SP a 2 SP, SP Effect, SP Effects, Stamina Points. HP a MP zůstávají pojmy slovníčku.'
}] };
const routes = ['home','postavy','gangcyklopedie','kronika','stripky','bestiar',
  'combat','combo','toolkit','calendar'];

(async () => {
  const browser = await chromium.launch({ headless:true });
  try {
    const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:800}});
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/content/bestiar.json*',route=>
      route.fulfill({contentType:'application/json',body:JSON.stringify(fixture)}));

    // The global decorator is applied to every route, including CMS content.
    for(const route of routes){
      await page.goto('http://127.0.0.1:4173/#'+route,{waitUntil:'networkidle'});
      const spButtons=await page.locator('#app .glossary-term').evaluateAll(nodes=>
        nodes.filter(el=>/\bSP\b/i.test(el.textContent||'')).map(el=>el.textContent));
      assert.deepEqual(spButtons,[],'#'+route+': SP must remain plain text, not an interactive highlight');
      assert.equal(await page.locator('#app .glossary-term[data-glossary="sp"], #app .glossary-term[data-glossary="speffect"]').count(),
        0,'#'+route+': SP glossary buttons must not exist');
    }

    await page.goto('http://127.0.0.1:4173/#bestiar',{waitUntil:'networkidle'});
    await page.waitForFunction(()=>document.querySelector('.bestiary-reference .lore-item'));
    const record=page.locator('.bestiary-reference .lore-item').first();
    await record.locator('.lore-toggle').click();
    const prose=record.locator('.lore-prose');
    assert.match(await prose.textContent(),/SP a 2 SP, SP Effect, SP Effects, Stamina Points/);
    assert.equal(await prose.locator('.glossary-term').filter({hasText:/\bSP\b/i}).count(),0);
    assert.ok(await prose.locator('.glossary-term[data-glossary="hp"]').count()>0,
      'Unrelated glossary terms such as HP should still be highlighted');
    assert.ok(await prose.locator('.glossary-term[data-glossary="mp"]').count()>0,
      'Unrelated glossary terms such as MP should still be highlighted');
    assert.deepEqual(errors,[],'No browser JavaScript errors');
    console.log('SP highlighting disabled on all routes and CMS prose; HP/MP tooltips still work.');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exit(1);});
