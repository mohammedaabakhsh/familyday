"""Create pixel-identical, smaller map transfers; original PNGs stay available."""
import hashlib,json
from pathlib import Path
from PIL import Image,ImageChops
ROOT=Path(__file__).resolve().parents[1]
rows=[]
for source in sorted([*(ROOT/'imgs').glob('*-tour-*-clarity-v1.png'),ROOT/'imgs/chalet-tour-clarity-v1.png',ROOT/'imgs/resort-map-v7-clear-road.png']):
 target=source.with_suffix('.lossless.webp')
 original=Image.open(source).convert('RGBA')
 original.save(target,format='WEBP',lossless=True,method=6,exact=True)
 encoded=Image.open(target).convert('RGBA')
 # Compare every channel, including alpha; do not accept a visual approximation.
 assert original.size==encoded.size and not any(ImageChops.difference(original,encoded).getextrema()[i][1] for i in range(4)),source
 assert target.stat().st_size<source.stat().st_size,source
 rows.append({'source':'/'+str(source.relative_to(ROOT)),'display':'/'+str(target.relative_to(ROOT)),'size':list(original.size),'sourceBytes':source.stat().st_size,'displayBytes':target.stat().st_size,'rgbaSha256':hashlib.sha256(original.tobytes()).hexdigest(),'pixelIdentical':True})
p=ROOT/'site/audits/lossless-map-media-v143.json';p.write_text(json.dumps({'images':rows,'originalBytes':sum(x['sourceBytes'] for x in rows),'displayBytes':sum(x['displayBytes'] for x in rows)},ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'images':len(rows),'originalBytes':sum(x['sourceBytes'] for x in rows),'displayBytes':sum(x['displayBytes'] for x in rows)}))
