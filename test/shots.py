import asyncio, sys
from playwright.async_api import async_playwright
# usage: shots.py cat:sub[,cat:sub...]  -> test/out/shot_<cat>_<sub>.png (viewport-only canvas)
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        page = await b.new_page(viewport={'width':1100,'height':760})
        errs=[]; page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await page.goto('http://127.0.0.1:5173/'); await page.wait_for_selector('#sTris')
        for spec in sys.argv[1].split(','):
            cat, sub = spec.split(':')
            await page.click(f'.tab[data-cat="{cat}"]'); await page.wait_for_timeout(200)
            await page.select_option('#subtype', sub); await page.wait_for_timeout(500)
            await page.evaluate("document.getElementById('panel').style.display='none'")
            await page.screenshot(path=f'test/out/shot_{cat}_{sub}.png')
            await page.evaluate("document.getElementById('panel').style.display=''")
        print('errors:', errs)
        await b.close()
asyncio.run(main())
