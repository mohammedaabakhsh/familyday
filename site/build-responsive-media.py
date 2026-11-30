"""Make smaller display files for existing cards/heroes without editing originals."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib
import json
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'site'
OUT = SITE / 'media/responsive'
OUT.mkdir(parents=True, exist_ok=True)
catalog = json.loads((SITE / 'catalog.json').read_text())
primary = {u['images'][0].split('?')[0] for u in catalog['units']} | {'/imgs/panorama_2.webp', '/imgs/sec1_1.webp'}
sources = sorted({src.split('?')[0] for u in catalog['units'] for src in u['images']} | primary)


def build(source):
    original = ROOT / source.lstrip('/')
    digest = hashlib.sha256(original.read_bytes()).hexdigest()
    width, height = map(int, subprocess.check_output(['magick', 'identify', '-format', '%w %h', str(original)], text=True).split())
    variants = []
    for target_width in ((192, 384, 480, 768, 960) if source in primary else (192, 384)):
        if target_width >= width:
            continue
        target = OUT / (digest[:12] + '-' + str(target_width) + '.webp')
        if not target.exists():
            subprocess.run(['magick', str(original), '-auto-orient', '-filter', 'Lanczos', '-resize', str(target_width) + 'x', '-quality', '95', '-define', 'webp:method=6', str(target)], check=True)
        if target.stat().st_size < original.stat().st_size * .92:
            variants.append({'src': '/' + str(target.relative_to(ROOT)), 'width': target_width, 'bytes': target.stat().st_size})
        else:
            target.unlink()
    return source, {'width': width, 'height': height, 'sourceBytes': original.stat().st_size, 'sourceSha256': digest, 'variants': variants}


with ThreadPoolExecutor(max_workers=4) as pool:
    images = dict(pool.map(build, sources))
(SITE / 'responsive-media.json').write_text(json.dumps({'quality': 95, 'images': images}, ensure_ascii=False, indent=2) + '\n')
print(json.dumps({'sources': len(images), 'smallerVariants': sum(len(i['variants']) for i in images.values()), 'originalBytes': sum(i['sourceBytes'] for i in images.values())}))
