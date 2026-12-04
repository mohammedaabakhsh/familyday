"""Exercise public visitor measurements with both Google and outgoing contact actions intercepted."""
import argparse,json,mimetypes,urllib.request
from pathlib import Path
from urllib.parse import urlparse,unquote
from playwright.sync_api import sync_playwright,expect
R=Path(__file__).resolve().parents[1];BASE='https://familydaystay.com';cache={}
parser=argparse.ArgumentParser();parser.add_argument('--live',action='store_true');parser.add_argument('--output',default='/tmp/familyday-visitor-analytics.json');args=parser.parse_args()
def relay(route):
 u=urlparse(route.request.url)
 if u.hostname=='www.googletagmanager.com':route.fulfill(body='',content_type='application/javascript');return
 if u.hostname not in ['familydaystay.com','www.familydaystay.com']:route.abort();return
 if args.live:
  url=route.request.url
  if url not in cache:
   with urllib.request.urlopen(url,timeout=30) as r:cache[url]=(r.read(),r.headers.get('Content-Type','text/plain'))
  body,kind=cache[url]
 else:
  p=(R/unquote(u.path).lstrip('/')).resolve();assert p.is_relative_to(R)
  if p.is_dir():p=p/'index.html'
  if not p.is_file():route.fulfill(status=404,body='Not found');return
  body=p.read_bytes();kind=mimetypes.guess_type(str(p))[0] or 'application/octet-stream'
 route.fulfill(body=body,content_type=kind)
def events(page,name=None):
 data=page.evaluate("(window.dataLayer||[]).map(a=>Array.from(a)).filter(a=>a[0]==='event')")
 return [x for x in data if name is None or x[1]==name]
def has_event(page,name):page.wait_for_function("name=>(dataLayer||[]).some(a=>a[0]==='event'&&a[1]===name)",arg=name)
def safe(page):assert 'PRIVATE_' not in page.evaluate('JSON.stringify(dataLayer)')
INIT="""window.__opened=[];window.open=u=>{__opened.push(u);return null};
document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(a){const u=new URL(a.href,location.href);if(u.origin!==location.origin||['tel:','mailto:'].includes(u.protocol))e.preventDefault();}});
Object.defineProperty(navigator,'share',{value:async()=>{throw new DOMException('Canceled','AbortError')}});
"""
results=[];errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [390,1280]:
  c=b.new_context(viewport={'width':width,'height':900},reduced_motion='reduce');c.route('**/*',relay);c.add_init_script(INIT);page=c.new_page();page.set_default_timeout(18000);page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(BASE+'/?utm_source=snapchat&utm_medium=paid_social&utm_campaign=snapchat_ad&name=PRIVATE_QUERY')
  has_event(page,'دخول_الموقع');entry=events(page,'دخول_الموقع');assert len(entry)==1 and entry[0][2]['link_name']=='إعلان سناب'
  config=page.evaluate("dataLayer.map(a=>Array.from(a)).find(a=>a[0]==='config')[2]");assert config['campaign_name']=='إعلان سناب'
  page.locator('a[href="/resort/"]').first.click();page.locator('#main h1').wait_for();assert len(events(page,'دخول_الموقع'))==1;has_event(page,'زيارة_منتجع_يوم_العائلة');safe(page)
  page.reload();page.locator('#main h1').wait_for();assert not events(page,'دخول_الموقع')
  page.goto(BASE+'/guest-services/',referer=BASE+'/menu/?PRIVATE_REFERRER');page.locator('#restaurant-card:not([disabled])').wait_for();assert not events(page,'دخول_الموقع');safe(page)
  page.goto(BASE+'/cabins/panoramic/?customer=PRIVATE_QUERY');page.locator('#gallery-image').wait_for();has_event(page,'تصفح_البيت_البانورامي')
  unit=events(page,'تصفح_البيت_البانورامي')[0][2];assert unit['unit_name']=='البيت البانورامي' and unit['unit_id']=='10' and unit['content_group']=='الأكواخ'
  page.locator('.gallery [data-photo="1"]').click();has_event(page,'تصفح_الصور');assert events(page,'تصفح_الصور')[-1][2]['image_index']==2
  page.locator('[data-lightbox-unit]').click();has_event(page,'تكبير_الصور');page.locator('[data-modal-photo="1"]').click();assert events(page,'تصفح_الصور')[-1][2]['image_index']==3;page.locator('#viewer [data-close]').click()
  page.locator('.spec summary').first.click();has_event(page,'فتح_المواصفات');assert events(page,'فتح_المواصفات')[0][2]['section_name'];safe(page)
  page.goto(BASE+'/cabins/');page.locator('[data-card-compare="10"]').click();has_event(page,'إضافة_للمقارنة');assert events(page,'إضافة_للمقارنة')[0][2]['unit_name']=='البيت البانورامي';page.locator('[data-card-compare="10"]').click();assert len(events(page,'إضافة_للمقارنة'))==1
  page.goto(BASE+'/resort/compare/');has_event(page,'فتح_مقارنة_الإقامات')
  page.goto(BASE+'/dome-tour/?cabin=12&guest=PRIVATE_QUERY');page.frame_locator('#tour-frame').locator('.dt-label[data-part="pool"]').click();has_event(page,'استكشاف_مرفق');has_event(page,'جولة_بيت_الدوم_2');assert events(page,'استكشاف_مرفق')[0][2]['room_name']=='المسبح';assert events(page,'استكشاف_مرفق')[0][2]['unit_name']=='بيت الدوم 2';assert len(events(page,'page_view'))==1;assert not page.frame_locator('#tour-frame').locator('#familyday-google-tag').count();safe(page)
  assert page.evaluate("FD_ANALYTICS.activity('tour_point',{key:'__proto__'})") is False
  assert page.evaluate("FD_ANALYTICS.activity('PRIVATE_UNKNOWN',{name:'PRIVATE_NAME'})") is False
  page.goto(BASE+'/chalet-map/');page.frame_locator('#tour-frame').locator('.cm-marker[data-room="upper"]').click();has_event(page,'استكشاف_مرفق');assert events(page,'استكشاف_مرفق')[0][2]['unit_name']=='شاليه يوم العائلة'
  page.goto(BASE+'/stay/ground-floor/');has_event(page,'تصفح_القسم_الأول_الدور_الأرضي');assert events(page,'تصفح_القسم_الأول_الدور_الأرضي')[0][2]['unit_id']=='20'
  page.goto(BASE+'/resort-map/');frame=page.frame_locator('#tour-frame');frame.locator('.fd-map-hotspot[data-location-key="panoramic"]').click();has_event(page,'اختيار_كوخ_بالخريطة');assert events(page,'اختيار_كوخ_بالخريطة')[0][2]['unit_name']=='البيت البانورامي'
  assert page.evaluate("FD_ANALYTICS.activity('map_point',{key:'constructor'})") is False
  page.evaluate("postMessage({type:'familyday-analytics-point',kind:'map',key:'PRIVATE_KEY'},location.origin)");safe(page)
  page.goto(BASE+'/resort/contact/');page.locator('#main a[href="tel:+966556156693"]').first.click();has_event(page,'ضغط_اتصال')
  page.locator('#main a[href="https://wa.me/966556156693"]').first.click();has_event(page,'فتح_واتساب_للتواصل')
  page.locator('#main a[href="https://familyday-sa.com/ar"]').first.click();has_event(page,'فتح_موقع_الحجز')
  page.locator('#main a[href*="maps.app.goo.gl"]').first.click();has_event(page,'فتح_اتجاهات_الوصول')
  page.locator('#main a[href*="instagram.com"]').first.click();has_event(page,'فتح_حساب_تواصل')
  page.locator('[data-share]').first.click();has_event(page,'ضغط_مشاركة_رابط')
  page.evaluate("()=>{const a=document.createElement('a');a.id='private-wa-test';a.href='https://wa.me/966556156693?text=PRIVATE_CUSTOMER_MESSAGE';a.textContent='تجربة';document.body.append(a)}");page.locator('#private-wa-test').click();safe(page)
  page.goto(BASE+'/resort/faq/');page.locator('#faq-search').fill('PRIVATE_CUSTOMER_QUESTION');safe(page);page.locator('#faq-search').fill('الموقع');page.locator('.faq:visible summary').first.click();has_event(page,'عرض_سؤال_شائع');assert events(page,'عرض_سؤال_شائع')[0][2]['question_name'];safe(page)
  page.goto(BASE+'/services/');has_event(page,'تصفح_المطعم');assert len(events(page,'تصفح_المطعم'))==1;page.locator('[data-menu-category="1"]').click();has_event(page,'تصفح_قسم_المنيو');assert events(page,'تصفح_قسم_المنيو')[0][2]['section_name']
  page.locator('button[data-service-group="2"]').click();has_event(page,'تصفح_قسم_الخدمات');assert events(page,'تصفح_قسم_الخدمات')[0][2]['section_name']=='الإقامة';assert 'service_name' not in events(page,'تصفح_قسم_الخدمات')[0][2]
  for frame in page.frames:assert not frame.evaluate("JSON.stringify(window.dataLayer||[]).includes('PRIVATE_')")
  results.append({'width':width,'entryAndReload':True,'publicCampaign':True,'unitGalleryCompareTourMap':True,'contactsAndExternalLinks':True,'faqAndMenu':True,'unknownDataRejected':True,'noIframeTag':True});c.close();print('PASS visitor journey',width,flush=True)
 # A cached older analytics API must never break a new restaurant controller.
 for path in ['/menu/','/guest-services/']:
  c=b.new_context();c.route('**/*',relay);c.add_init_script(INIT);c.add_init_script("window.FD_ANALYTICS=Object.freeze({pageView(){},orderOpen(){}})")
  page=c.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(BASE+path)
  if path=='/menu/':
   page.locator('.menu-row [data-step="1"]').first.click();prefix='inline-restaurant';send=page.locator('#inline-restaurant-order button[type=submit]')
  else:
   page.locator('#restaurant-card:not([disabled])').click();category=page.locator('#guest-menu details').first;category.locator('summary').click();category.locator('[data-step="1"]').first.click();page.locator('#apply-selection').click();prefix='service-request';send=page.locator('#service-request-dialog .send-order')
  page.locator('#'+prefix+'-name').fill('PRIVATE_CACHE_CHECK');page.locator('#'+prefix+'-cabin').select_option('بيت الدوم 1');send.click();assert page.evaluate('__opened.length')==1;c.close()
 b.close()
assert not errors,errors
Path(args.output).write_text(json.dumps({'live':args.live,'profiles':results,'errors':errors,'messagesSent':False,'googleEventsSent':False,'legacyTrackerKeepsOrdering':True},ensure_ascii=False,indent=2)+'\n')
