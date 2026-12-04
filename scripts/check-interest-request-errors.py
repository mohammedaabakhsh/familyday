"""Verify public last-view context and anonymous request failures; never send messages or Google events."""
import argparse,json,mimetypes,urllib.request
from pathlib import Path
from urllib.parse import urlparse,unquote
from playwright.sync_api import sync_playwright,expect
R=Path(__file__).resolve().parents[1];BASE='https://familydaystay.com';KEY='familyday.analytics-interest.v1';cache={}
parser=argparse.ArgumentParser();parser.add_argument('--live',action='store_true');parser.add_argument('--output',default='/tmp/familyday-interest-request-errors.json');args=parser.parse_args()
def relay(route,faults):
 u=urlparse(route.request.url)
 if u.hostname=='www.googletagmanager.com':route.fulfill(body='',content_type='application/javascript');return
 if u.hostname not in ['familydaystay.com','www.familydaystay.com']:route.abort();return
 if faults.get('catalog') and u.path=='/data/services.json':route.fulfill(status=503,body='PRIVATE_SERVER_BODY');return
 if faults.get('timeout') and u.path=='/guest-services/' and 'embed=resort-order' in u.query:route.fulfill(body='<!doctype html><html><body>Loading</body></html>',content_type='text/html');return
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
INIT="""if(parent===window)window.__opened=[];window.open=url=>{top.__opened.push(url);return null};
document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(a){const u=new URL(a.href,location.href);if(u.origin!==location.origin||['tel:','mailto:'].includes(u.protocol))e.preventDefault();}});
"""
def events(page,name):return page.evaluate("name=>(dataLayer||[]).map(a=>Array.from(a)).filter(a=>a[0]==='event'&&a[1]===name)",name)
def wait(page,name):page.wait_for_function("name=>(dataLayer||[]).some(a=>a[0]==='event'&&a[1]===name)",arg=name)
def safe(page):assert 'PRIVATE_' not in page.evaluate('JSON.stringify(dataLayer)')
def booking(page):page.locator('#main a[href="https://familyday-sa.com/ar"]').first.click();wait(page,'فتح_موقع_الحجز');return events(page,'فتح_موقع_الحجز')[-1][2]
def identity(page,prefix):
 page.locator('#'+prefix+'-name').fill('PRIVATE_NAME_CHECK');page.locator('#'+prefix+'-cabin').select_option('بيت الدوم 2');page.locator('#'+prefix+'-notes').fill('PRIVATE_NOTE_CHECK')
results=[];errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 def context(width=390,faults=None,blocked=False,short_timeout=False):
  state=faults if faults is not None else {};c=b.new_context(viewport={'width':width,'height':900},reduced_motion='reduce');c.route('**/*',lambda r:relay(r,state));c.add_init_script(INIT)
  if blocked:c.add_init_script("Object.defineProperty(window,'sessionStorage',{get(){throw Error('storage unavailable')}})")
  if short_timeout:c.add_init_script("const original=setTimeout;window.setTimeout=(fn,ms,...args)=>original(fn,ms===25000?120:ms,...args)")
  page=c.new_page();page.set_default_timeout(18000);page.on('pageerror',lambda e:errors.append(str(e)));return c,page
 for width in [390,1280]:
  c,page=context(width)
  page.goto(BASE+'/cabins/panoramic/');page.locator('#main h1').wait_for()
  saved=page.evaluate('(key)=>JSON.parse(sessionStorage.getItem(key))',KEY);assert set(saved)=={'unitId','viewedAt','source'} and saved['unitId']==10
  page.locator('a[href="/resort/contact/"]').first.click();data=booking(page)
  assert data['last_viewed_unit']=='البيت البانورامي' and data['last_viewed_unit_id']=='10';assert len(events(page,'تواصل_بعد_البيت_البانورامي'))==1;safe(page)
  # A later view replaces the earlier one across documents. The selected order cabin is unrelated.
  page.goto(BASE+'/cabins/dome-1/');page.locator('#main h1').wait_for();page.goto(BASE+'/menu/',referer=BASE+'/cabins/dome-1/');page.locator('.menu-row [data-step="1"]').first.click();identity(page,'inline-restaurant');page.locator('#inline-restaurant-order button[type=submit]').click();wait(page,'wa_resort_restaurant')
  data=events(page,'wa_resort_restaurant')[-1][2];assert data['last_viewed_unit']=='بيت الدوم 1';assert 'بيت الدوم 2' not in page.evaluate('JSON.stringify(dataLayer)');safe(page)
  # Garden browsing does not replace the last accommodation.
  page.goto(BASE+'/cabins/shared-garden/');page.locator('#main h1').wait_for();page.goto(BASE+'/resort/contact/');assert booking(page)['last_viewed_unit']=='بيت الدوم 1'
  # Crossing venues clears the previous interest.
  page.goto(BASE+'/chalet/');page.locator('#main h1').wait_for();page.goto(BASE+'/chalet/contact/');page.locator('#main a[href="tel:+966556156693"]').first.click();wait(page,'ضغط_اتصال');assert 'last_viewed_unit' not in events(page,'ضغط_اتصال')[-1][2]
  # Expired and forged stored records never become attribution labels.
  page.goto(BASE+'/resort/contact/');page.locator('#main h1').wait_for()
  for record in [{'unitId':10,'viewedAt':0,'source':'details'},{'unitId':999,'viewedAt':None,'source':'PRIVATE_FORGED','name':'PRIVATE_NAME'}]:
   page.evaluate('(x)=>{x.value.viewedAt=x.value.viewedAt??Date.now();sessionStorage.setItem(x.key,JSON.stringify(x.value))}',{'key':KEY,'value':record});page.reload();page.locator('#main h1').wait_for();assert 'last_viewed_unit' not in booking(page);safe(page)
  # Whitespace passes native required checks but still produces one failed attempt.
  page.goto(BASE+'/menu/');page.locator('.menu-row [data-step="1"]').first.click();page.locator('#inline-restaurant-name').fill('   ');page.locator('#inline-restaurant-cabin').select_option('بيت الدوم 1');page.locator('#inline-restaurant-order button[type=submit]').click();wait(page,'طلب_ببيانات_غير_مكتملة');assert len(events(page,'طلب_ببيانات_غير_مكتملة'))==1 and not events(page,'wa_resort_restaurant');safe(page)
  results.append({'width':width,'lastPublicUnit':True,'crossDocumentHandoff':True,'orderCabinNotCollected':True,'crossVenueClear':True,'expiryAndForgedStateRejected':True,'whitespaceAttemptOnce':True});c.close();print('PASS interest and manual validation',width,flush=True)
 c,page=context(blocked=True);page.goto(BASE+'/cabins/panoramic/');page.locator('#main h1').wait_for();page.locator('a[href="/resort/contact/"]').first.click();assert booking(page)['last_viewed_unit']=='البيت البانورامي';safe(page);c.close()
 faults={'catalog':True};c,page=context(faults=faults);page.goto(BASE+'/services/games/');page.locator('#main [data-service-portal]').click();expect(page.locator('.native-order-error')).to_be_visible();wait(page,'تعذر_تحميل_الطلب');assert len(events(page,'تعذر_تحميل_الطلب'))==1 and not events(page,'تعذر_تحميل_الخدمات')
 child=next(f for f in page.frames if '/guest-services/' in f.url)
 child.evaluate("()=>{for(let i=0;i<3;i++)parent.postMessage({type:'familyday-resort-order',kind:'guest',action:'error',message:'PRIVATE_FAILURE_MESSAGE'},location.origin)}")
 page.wait_for_timeout(100);assert len(events(page,'تعذر_تحميل_الطلب'))==1
 faults['catalog']=False;page.locator('.native-order-retry').click();wait(page,'إعادة_محاولة_تحميل_الطلب');expect(page.locator('.native-order-loading')).to_be_hidden();expect(page.locator('.native-order-error')).to_be_hidden();safe(page);c.close()
 faults={'timeout':True};c,page=context(faults=faults,short_timeout=True);page.goto(BASE+'/services/games/');page.locator('#main [data-service-portal]').click();wait(page,'تأخر_تحميل_الطلب');assert len(events(page,'تأخر_تحميل_الطلب'))==1;assert events(page,'تأخر_تحميل_الطلب')[0][2]['issue_reason']=='load_timeout';safe(page);c.close()
 for path in ['/guest-services/','/chalet/guest-services/','/services-guide/','/stay/guest-services/']:
  c,page=context(faults={'catalog':True});page.goto(BASE+path);wait(page,'تعذر_تحميل_الخدمات');assert len(events(page,'تعذر_تحميل_الخدمات'))==1 and not events(page,'تعذر_تحميل_الطلب');safe(page);c.close()
 b.close()
assert not errors,errors
report={'live':args.live,'profiles':results,'blockedStorageKeepsSameDocumentAttribution':True,'nativeLoadFailureOnce':True,'nativeRetryRecovery':True,'timeoutSimulation':True,'fourStandaloneCatalogFailures':True,'messagesSent':False,'googleEventsSent':False,'faultsSimulatedInBrowser':True,'errors':errors}
Path(args.output).write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print('PASS native failures, retry, timeout, four portal failures and blocked storage',flush=True)
