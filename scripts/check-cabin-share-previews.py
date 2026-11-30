"""Check crawler-visible cabin photo previews and text-only scope elsewhere.

Original gallery files are the source of the reviewed photos; they are not edited.
"""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
import json
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta = {}

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == 'meta':
            key = values.get('property', values.get('name'))
            if not key:
                return
            assert key not in self.meta or not key.startswith(('og:image', 'twitter:image')), key
            self.meta[key] = values.get('content')


catalog = json.loads((ROOT / 'site/catalog.json').read_text())
shares = json.loads((ROOT / 'site/share-metadata.json').read_text())
cabins = {u['path']: u for u in catalog['units'] if u['venue'] == 'resort' and u['path'].startswith('/cabins/') and u['path'] != '/cabins/shared-garden/'}
assert len(cabins) == 12
assert {path for path, info in shares.items() if info.get('image')} == set(cabins)
photo_pages = []
checked = 0
for path in sorted(ROOT.rglob('index.html')):
    if '.git' in path.parts:
        continue
    head = Head()
    head.feed(path.read_text())
    route = '/' + str(path.parent.relative_to(ROOT)).strip('.')
    if not route.endswith('/'):
        route += '/'
    image_tags = {key: value for key, value in head.meta.items() if key and key.startswith(('og:image', 'twitter:image'))}
    if route in cabins:
        info = shares[route]
        image = info['image']
        assert image['source'] in [src.split('?')[0] for src in cabins[route]['images']], route
        assert (ROOT / image['source'].lstrip('/')).is_file(), route
        assert head.meta['og:title'] == info['title'], route
        assert head.meta['og:description'] == info['description'], route
        assert head.meta['og:url'] == 'https://familydaystay.com' + route, route
        url = 'https://familydaystay.com' + image['url']
        assert head.meta['og:image'] == head.meta['og:image:secure_url'] == head.meta['twitter:image'] == url, route
        assert head.meta['og:image:alt'] == head.meta['twitter:image:alt'] == image['alt'], route
        assert head.meta['twitter:card'] == 'summary_large_image', route
        assert 'max-image-preview:large' in head.meta['robots'], route
        with Image.open(ROOT / urlparse(url).path.lstrip('/')) as preview:
            assert preview.format == 'JPEG' and preview.size == (1200, 630), route
        photo_pages.append(route)
    else:
        assert not image_tags, (route, image_tags)
    checked += 1
assert len(photo_pages) == 12
print(json.dumps({'checkedDocuments': checked, 'cabinPhotoPreviews': photo_pages, 'otherDocumentsHaveNoImageMetadata': True}, ensure_ascii=False, indent=2))
