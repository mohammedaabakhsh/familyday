"""Check the review badge with both saved and future counts; never open review links."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
COPY = json.loads((ROOT / 'site/guide-copy.json').read_text())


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

try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
        for width in [320, 390, 1440]:
            for count in [COPY['resortReviews']['reviewCount'], COPY['resortReviews']['reviewCount'] + 37]:
                page = browser.new_page(viewport={'width': width, 'height': 900})
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                data = json.loads(json.dumps(COPY))
                data['resortReviews']['reviewCount'] = count
                page.route('**/site/guide-copy.json?*', lambda route: route.fulfill(
                    body=json.dumps(data, ensure_ascii=False), content_type='application/json'))
                page.goto(base + '/resort/', wait_until='networkidle')
                badge = page.locator('.resort-reviews')
                assert badge.is_visible()
                assert f'{count:,}' in badge.inner_text()
                assert '4.7' in badge.inner_text()
                assert badge.get_attribute('href') == COPY['resortReviews']['url']
                assert badge.locator('.review-stars').count() == 1
                assert badge.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
                assert not page.evaluate('document.documentElement.scrollWidth>innerWidth+1')
                assert not errors, errors
                page.close()
            print(width, 'PASS: saved and future review counts, existing rating/link/stars, no overflow or browser errors', flush=True)
        browser.close()
finally:
    if server:
        server.shutdown()
