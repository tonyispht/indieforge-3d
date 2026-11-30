# Playwright verification: all 5 categories, Randomize on each, console errors, GLB download validity + screenshots.
import asyncio, json, struct, sys
from playwright.async_api import async_playwright

URL = 'http://127.0.0.1:5173/'
async def main():
    errors = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        ctx = await browser.new_context(viewport={'width':1440,'height':860}, accept_downloads=True)
        page = await ctx.new_page()
        page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type in ('error','warning') else None)
        page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
        await page.goto(URL)
        await page.wait_for_selector('#sTris')
        for cat in ['weapons','armor','clothing','buildings','terrain']:
            await page.click(f'.tab[data-cat="{cat}"]')
            await page.wait_for_timeout(400)
            s0 = await page.inner_text('#sTris')
            await page.screenshot(path=f'test/out/{cat}_default.png')
            await page.click('#btnRandom')
            await page.wait_for_timeout(500)
            s1 = await page.inner_text('#sTris')
            b = await page.inner_text('#sBounds')
            sub = await page.eval_on_selector('#subtype','e=>e.value')
            print(f'{cat}: default tris={s0} -> randomized({sub}) tris={s1} bounds={b}')
            await page.screenshot(path=f'test/out/{cat}_random.png')
            # download GLB
            async with page.expect_download() as dl:
                await page.click('#btnGLB')
            d = await dl.value
            path = f'test/out/{cat}.glb'
            await d.save_as(path)
            data = open(path,'rb').read()
            magic, ver, length = struct.unpack('<4sII', data[:12])
            jl, jt = struct.unpack('<I4s', data[12:20])
            j = json.loads(data[20:20+jl])
            print(f'   GLB {magic} v{ver} len={length}=={len(data)} json={jt} meshes={len(j["meshes"])} mats={[m["name"] for m in j["materials"]]} nodes={[n.get("name") for n in j["nodes"]]}')
            assert magic == b'glTF' and ver == 2 and length == len(data)
        # batch zip
        async with page.expect_download(timeout=60000) as dl:
            await page.click('#btnZip')
        d = await dl.value
        await d.save_as('test/out/batch.zip')
        print('zip saved', d.suggested_filename)
        # wireframe + human toggles
        await page.check('#tWire'); await page.wait_for_timeout(300)
        await page.screenshot(path='test/out/terrain_wire.png')
        await browser.close()
    print('CONSOLE ISSUES:', len(errors))
    for e in errors: print('  ', e)
asyncio.run(main())
