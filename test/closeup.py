import asyncio, sys, json
from playwright.async_api import async_playwright
# usage: closeup.py cat sub "x,y,z" "tx,ty,tz" [wire]
async def main():
    cat, sub, pos, tgt = sys.argv[1:5]; wire = len(sys.argv) > 5
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        page = await b.new_page(viewport={'width':900,'height':700})
        await page.goto('http://127.0.0.1:5173/'); await page.wait_for_selector('#sTris')
        await page.click(f'.tab[data-cat="{cat}"]'); await page.select_option('#subtype', sub); await page.wait_for_timeout(300)
        if wire: await page.check('#tWire')
        await page.evaluate("document.getElementById('panel').style.display='none';document.getElementById('stats').style.display='none'")
        await page.evaluate(f"(()=>{{const k=window.__indieforge;k.camera.position.set({pos});k.controls.target.set({tgt});k.controls.update();k.requestRender();}})()")
        await page.wait_for_timeout(400)
        await page.screenshot(path=f'test/out/close_{cat}_{sub}.png'); await b.close()
asyncio.run(main())
