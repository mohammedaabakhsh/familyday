"""Check promotion pages and in-app navigation without submitting a participation."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CATALOG = json.loads((ROOT / 'site/catalog.json').read_text())
PROMOTIONS = [s for s in CATALOG['services'] if s['id'] in ['competition', 'video', 'loyalty']]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


server = None
if len(sys.argv) > 1:
    base = sys.argv[1].rstrip('/')
else:
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'


def check_promotion(page, service, errors):
    region = page.locator('.promotion-guide.promotion-' + service['id'])
    assert region.is_visible(), (service['path'], page.locator('#main').inner_text(), errors)
    assert page.locator('.error-state').count() == 0
    assert page.locator('h1').inner_text() == service['name']
    assert not errors, errors
    assert not page.evaluate('document.documentElement.scrollWidth > innerWidth + 1')
    if service['id'] == 'competition':
        assert region.locator('.promotion-steps li').count() == 2
        assert region.locator('.promotion-actions a[href*="drive.google.com"]').is_visible()
        assert region.locator('.promotion-actions a[href^="https://wa.me/"]').is_visible()
        region.locator('summary').filter(has_text='شروط المشاركة').click()
        assert '14' in region.locator('.promotion-details[open]').inner_text()
        region.locator('summary').filter(has_text='حساباتنا للمنشن').click()
        assert region.locator('.promotion-social-card:visible').count() == 3
    elif service['id'] == 'video':
        assert region.locator('.promotion-steps li').count() == 2
        assert region.locator('a[href^="mailto:"]').is_visible()
        assert '@' in region.locator('.promotion-email bdi').inner_text()
    else:
        assert region.locator('.promotion-stamps li').count() == 4


try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
        for width, height in [(390, 844), (1440, 900)]:
            page = browser.new_page(viewport={'width': width, 'height': height}, reduced_motion='reduce')
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
            for service in PROMOTIONS:
                page.goto(base + service['path'], wait_until='networkidle')
                check_promotion(page, service, errors)
                page.reload(wait_until='networkidle')
                check_promotion(page, service, errors)
            for service in [s for s in PROMOTIONS if s['id'] in ['competition', 'video']]:
                page.goto(base + '/services/', wait_until='networkidle')
                page.get_by_role('button', name='شارك', exact=True).click()
                page.locator('.svcs-card[href="' + service['path'] + '"]').click()
                check_promotion(page, service, errors)
            print(width, 'PASS: direct/reload promotion pages, disclosure contents, participation links and Share-card navigation', flush=True)
            page.close()
        browser.close()
finally:
    if server:
        server.shutdown()
