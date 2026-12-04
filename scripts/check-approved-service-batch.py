"""Verify approved service changes, including restaurant return/exit privacy, without sending orders."""
import argparse,json,mimetypes,urllib.request
from pathlib import Path
from urllib.parse import urlparse,unquote,parse_qs
from playwright.sync_api import sync_playwright,expect

R=Path(__file__).resolve().parents[1];BASE='https://familydaystay.com'
parser=argparse.ArgumentParser();parser.add_argument('--live',action='store_true');parser.add_argument('--output',default='/tmp/familyday-approved-service-batch.json');args=parser.parse_args()
NAME='PRIVATE_BATCH_GUEST';NOTE='PRIVATE_BATCH_NOTE';errors=[];cache={}
def relay(route):
 u=urlparse(route.request.url)
 if u.hostname=='www.googletagmanager.com':route.fulfill(body='',content_type='application/javascript');return
 assert u.hostname=='familydaystay.com',route.request.url
 if args.live:
  url=route.request.url
  if url not in cache:
   with urllib.request.urlopen(url) as response:cache[url]=(response.read(),response.headers.get('Content-Type','text/plain'))
  body,kind=cache[url]
 else:
  path=(R/unquote(u.path).lstrip('/')).resolve();assert path.is_relative_to(R)
  if path.is_dir():path=path/'index.html'
  if not path.is_file():route.fulfill(status=404,body='Not found');return
  body=path.read_bytes();kind=mimetypes.guess_type(str(path))[0] or 'application/octet-stream'
 route.fulfill(body=body,content_type=kind)
def background(page):
 page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'))")
def fill(page,prefix):
 for key,value in [('name',NAME),('cabin','بيت الدوم 1'),('notes',NOTE)]:
  e=page.locator('#'+prefix+'-'+key)
  if key=='cabin':e.select_option(value)
  else:e.fill(value)
def retained(page,prefix):
 for key,value in [('name',NAME),('cabin','بيت الدوم 1'),('notes',NOTE)]:expect(page.locator('#'+prefix+'-'+key)).to_have_value(value)
 assert page.evaluate("[localStorage,sessionStorage].every(s=>!Object.values(s).some(v=>v.includes('PRIVATE_BATCH_')))")
def restaurant(page):
 page.locator('#restaurant-card').click()
 category=page.locator('#guest-menu details').first
 if category.get_attribute('open') is None:category.locator('summary').click()
 category.locator('[data-step="1"]').first.click();page.locator('#apply-selection').click()
def send(page,selector):
 before=page.evaluate('__opened.length');page.locator(selector).click();page.wait_for_function(f'__opened.length==={before+1}')
 url=page.evaluate('__opened.at(-1)');message=parse_qs(urlparse(url).query)['text'][0]
 assert message.startswith('السلام عليكم، أرغب في الطلب من المطعم.');assert urlparse(url).path=='/966537006531'
 return url
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [390,1280]:
  c=browser.new_context(viewport={'width':width,'height':844},reduced_motion='reduce');c.route('**/*',relay)
  c.add_init_script("if(parent===window)window.__opened=[];window.open=url=>{top.__opened.push(url);return null}")
  page=c.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(18000)
  page.goto(BASE+'/services/');expect(page.locator('[data-service-group="0"][aria-pressed="true"]')).to_be_visible()
  page.locator('.menu-row [data-step="1"]').first.click();fill(page,'inline-restaurant')
  first=send(page,'#inline-restaurant-order button[type=submit]');background(page);retained(page,'inline-restaurant')
  assert send(page,'#inline-restaurant-order button[type=submit]')==first
  # Restore a previously chosen tab on browser Back, rather than defaulting again.
  page.locator('button[data-service-group="2"]').click()
  page.locator('#directory-group-2 a').first.click();expect(page.locator('#resort-service-directory')).to_have_count(0)
  page.go_back();expect(page.locator('button[data-service-group="2"]')).to_have_attribute('aria-pressed','true')
  page.locator('button[data-service-group="0"]').click();retained(page,'inline-restaurant')
  assert send(page,'#inline-restaurant-order button[type=submit]')==first
  page.reload();page.locator('.inline-menu-quantity').first.wait_for();expect(page.locator('.inline-restaurant-summary')).to_be_hidden()
  page.goto(BASE+'/guest-services/');page.locator('#restaurant-card:not([disabled])').wait_for();restaurant(page);fill(page,'service-request')
  first=send(page,'#service-request-dialog .send-order');background(page);retained(page,'service-request')
  assert send(page,'#service-request-dialog .send-order')==first
  # Back/edit and reopen keep the restaurant invoice and its customer only.
  page.locator('#service-request-dialog .request-edit').click();expect(page.locator('#service-dialog')).to_be_visible();page.locator('#apply-selection').click();retained(page,'service-request')
  page.locator('#service-request-dialog .dialog-close').click();expect(page.locator('#service-request-dialog')).to_be_hidden()
  page.locator('#games-card').click();page.locator('[name=games-package][value=box]').check();page.locator('#apply-selection').click()
  expect(page.locator('#service-request-name')).to_have_value('');fill(page,'service-request');background(page)
  expect(page.locator('#service-request-dialog')).to_be_hidden()
  page.locator('#restaurant-card').click();page.locator('#apply-selection').click();retained(page,'service-request')
  assert send(page,'#service-request-dialog .send-order')==first
  page.reload();page.locator('#restaurant-card:not([disabled])').wait_for()
  if page.locator('#service-dialog').is_visible():page.locator('#service-dialog .dialog-close').click()
  restaurant(page);expect(page.locator('#service-request-name')).to_have_value('');expect(page.locator('#service-request-notes')).to_have_value('')
  # A real document exit and browser Back also expire personal details.
  fill(page,'service-request');page.goto(BASE+'/');page.go_back();page.locator('#restaurant-card:not([disabled])').wait_for()
  if page.locator('#service-dialog').is_visible():page.locator('#service-dialog .dialog-close').click()
  restaurant(page);expect(page.locator('#service-request-name')).to_have_value('')
  for path in ['/resort/faq/','/stay/faq/','/chalet/faq/']:
   page.goto(BASE+path);page.locator('#faq-search').fill('0556156693')
   answer=page.locator('.faq:visible').first;answer.locator('summary').click()
   phone=answer.locator('.faq-answer a[href="tel:+966556156693"]');expect(phone).to_have_text('0556156693')
  for path in ['/guest-services/','/chalet/guest-services/','/stay/guest-services/']:
   page.goto(BASE+path);expect(page.locator('h1')).to_have_text('خدمات إقامتك');expect(page.locator('header').first).to_contain_text('كل ما تحتاجه أثناء إقامتك')
  page.goto(BASE+'/menu/');page.locator('.menu-row').first.wait_for()
  ice=page.locator('.menu-row').filter(has=page.get_by_role('heading',name='كيس ثلج',exact=True,include_hidden=True))
  expect(ice).to_have_count(1);expect(ice.locator('strong').first).to_have_text('7 ريال')
  expect(page.locator('.menu-row').filter(has=page.get_by_role('heading',name='كوبان من الثلج',exact=True,include_hidden=True)).locator('strong').first).to_have_text('5 ريال')
  c.close();print('PASS approved batch at width',width,flush=True)
 browser.close()
assert not errors,errors
Path(args.output).write_text(json.dumps({'live':args.live,'widths':[390,1280],'restaurantRetainedOnReturn':True,'restaurantIdentityIsolated':True,'restaurantClearedOnReloadAndExit':True,'otherServicesStillCleared':True,'defaultAndRestoredTabs':True,'threeFaqPhones':True,'singularPortals':True,'iceNameAndPrices':True,'messagesSent':False,'analyticsSent':False,'errors':errors},ensure_ascii=False,indent=2)+'\n')
