"""Exercise the owner's approved November 30 changes, without sending messages."""
import asyncio
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import sys
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8125'
CATALOG = json.loads((ROOT / 'site/catalog.json').read_text())
COPY = json.loads((ROOT / 'site/guide-copy.json').read_text())
MEDIA = json.loads((ROOT / 'site/responsive-media.json').read_text())['images']
PROOF = json.loads((ROOT / 'docs/review-rating-source-v151.json').read_text())
CABINS = [u for u in CATALOG['units'] if u['venue'] == 'resort' and u['path'] != '/cabins/shared-garden/']


class InitialCopy(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_main = False
        self.text = []

    def handle_starttag(self, tag, attrs):
        if tag == 'main':
            self.in_main = True

    def handle_endtag(self, tag):
        if tag == 'main':
            self.in_main = False

    def handle_data(self, data):
        if self.in_main:
            self.text.append(data)


async def main():
    result = {'entry': [], 'cabins': [], 'errors': [], 'messagesSent': False}
    assert COPY['resortReviews']['reviewCount'] >= PROOF['reviewCount'] == 1733
    for source, image in MEDIA.items():
        assert hashlib.sha256((ROOT / source.lstrip('/')).read_bytes()).hexdigest() == image['sourceSha256'], source
        assert all(v['bytes'] < image['sourceBytes'] for v in image['variants']), source
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
        for w, h in [(390, 844), (375, 667), (320, 568), (1440, 900)]:
            page = await browser.new_page(viewport={'width': w, 'height': h}, reduced_motion='reduce', ignore_https_errors=True)
            page.on('pageerror', lambda e: result['errors'].append(str(e)))
            await page.goto(BASE + '/')
            await page.locator('.destination-footer').wait_for()
            await page.evaluate('document.fonts.ready')
            assert await page.locator('.destination-social a').count() == 3
            assert await page.locator('.destination-city').inner_text() == 'جدة'
            metrics = await page.evaluate('''()=>{const f=document.querySelector('.destination-footer'),c=document.querySelector('.destination-city'),n=document.querySelector('.destination-social');return {width:innerWidth,height:innerHeight,scroll:document.documentElement.scrollHeight,horizontal:document.documentElement.scrollWidth,footer:f.getBoundingClientRect().bottom,cityLeft:c.getBoundingClientRect().left,iconsRight:n.getBoundingClientRect().right,cards:[...document.querySelectorAll('.destination-card')].map(c=>c.getBoundingClientRect().height)}}''')
            assert metrics['cityLeft'] > metrics['iconsRight'], metrics
            assert metrics['scroll'] <= h + 1 and metrics['footer'] <= h + 1, metrics
            assert metrics['horizontal'] <= w + 1, metrics
            assert metrics['cards'][0] == (126 if w <= 360 else 147 if w >= 1000 else 134), metrics
            result['entry'].append(metrics)
            await page.screenshot(path=str(ROOT / 'site/audits' / f'approved-entry-v151-{w}.png'), full_page=True)
            await page.close()
        page = await browser.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce', ignore_https_errors=True)
        page.on('pageerror', lambda e: result['errors'].append(str(e)))
        for venue in ['resort', 'stay', 'chalet']:
            await page.goto(BASE + '/' + venue + '/')
            await page.locator('.resort-intro h1').wait_for()
            assert await page.locator('.resort-intro h1').inner_text() == CATALOG['venues'][venue]['name']
            assert await page.locator('.resort-intro p span').all_text_contents() == COPY['venueIntros'][venue]
            assert await page.locator('.hero-content p').count() == 0
            gap = await page.locator('.hero-content').evaluate("el=>el.getBoundingClientRect().bottom-el.querySelector('.eyebrow').getBoundingClientRect().bottom-parseFloat(getComputedStyle(el).paddingBottom)")
            assert abs(gap) < 1, (venue, gap)
            if venue == 'resort':
                reviews = await page.locator('.resort-reviews').inner_text()
                assert f"{COPY['resortReviews']['reviewCount']:,}" in reviews and 'شاهد تقييماتنا' in reviews and 'Google' not in reviews
                assert '12 كوخًا خاصًا' in await page.locator('.facts-strip').inner_text()
        for unit in CABINS:
            response = await page.request.get(BASE + unit['path'])
            initial = InitialCopy()
            initial.feed(await response.text())
            raw_text = ' '.join(initial.text)
            assert unit['name'] in raw_text and all(line in raw_text for line in unit['description'].splitlines()), unit['name']
            await page.goto(BASE + unit['path'])
            await page.locator('[data-initial-cabin]').wait_for(state='detached')
            assert await page.locator('#main h1').count() == 1
            assert await page.locator('.description p').all_text_contents() == unit['description'].splitlines()
            assert await page.locator('.thumbnails img').evaluate_all('es=>es.map(e=>e.getAttribute("src"))') == unit['images']
            assert await page.locator('#gallery-image').get_attribute('src') == unit['images'][0]
            await page.locator('[data-thumbnail="1"]').click()
            assert await page.locator('#gallery-image').get_attribute('src') == unit['images'][1]
            await page.locator('[data-lightbox-unit]').click()
            await page.locator('#viewer').wait_for()
            assert await page.locator('.lightbox-image').get_attribute('src') == unit['images'][1]
            await page.locator('[data-close]').click()
            result['cabins'].append(unit['path'])
        await page.goto(BASE + '/resort/compare/')
        await page.locator('[data-compare-couples]').click()
        selected = await page.locator('[data-compare]:checked').evaluate_all('es=>es.map(e=>Number(e.dataset.compare))')
        expected = [u['id'] for u in CABINS if u['path'] in ['/cabins/dome-1/', '/cabins/dome-2/', '/cabins/pyramid/']]
        assert sorted(selected) == sorted(expected), selected
        assert await page.locator('.comparison-table thead th').count() == 4
        await page.locator('[data-compare="' + str(expected[0]) + '"]').uncheck()
        assert await page.locator('[data-compare]:checked').count() == 2
        assert await page.locator('.comparison-table thead th').count() == 3
        await page.goto(BASE + '/services/')
        directory = page.locator('#resort-service-directory')
        assert await directory.get_attribute('data-service-group') == ''
        assert await directory.locator('.service-categories button[aria-pressed="true"]').count() == 0
        assert await directory.locator('.svcs-content>section:visible').count() == 0
        await directory.locator('[data-service-group="0"]').click()
        assert await directory.locator('.restaurant-guide').is_visible()
        await directory.locator('[data-service-group="1"]').click()
        await directory.locator('a[href="/services/coordination/"]').click()
        await page.wait_for_url(BASE + '/services/coordination/')
        assert await page.locator('.package summary img').count() == 0
        assert all(p['description'] == '' for s in CATALOG['services'] if s['id'] == 'coordination' for p in s['packages'])
        result['presetAndManualComparison'] = True
        result['servicesStartUnselectedAndRemainInteractive'] = True
        result['galleryAndZoomOriginalsPreserved'] = True
        assert not result['errors'], result['errors']
        await browser.close()
    (ROOT / 'site/audits/approved-review-v151.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'entryViewports': len(result['entry']), 'cabins': len(result['cabins']), 'presetAndManualComparison': True, 'servicesStartUnselected': True, 'errors': result['errors']}, ensure_ascii=False))


asyncio.run(main())
