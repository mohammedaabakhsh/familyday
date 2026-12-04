"""Exercise real request forms; intercept WhatsApp and Google, and optionally compare old drafts."""
import argparse,json,mimetypes,subprocess
from pathlib import Path
from urllib.parse import urlparse,unquote,quote,parse_qs
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
BASE='https://familydaystay.com'
PATHS={'restaurant':'/menu/','hospitality':'/services/hospitality/packages/','extras':'/services/extras/','water':'/services/water-games/','games':'/services/games/','coordination':'/services/coordination/','seating':'/services/outdoor-seating/','dining':'/services/dining-tables/','cinema':'/services/cinema/'}
ARRANGE={'coordination','seating','dining','cinema'}
SERVICES=[('resort',k) for k in PATHS]+[('chalet','water'),('chalet','games'),('stay','slide')]
HOOKS=['site/orders/restaurant-inline.js','guest-services/guest-services.js','guest-services/independent-orders.js','services-guide/guide-orders.js','stay/guest-services/stay-services.js']
args=argparse.ArgumentParser();args.add_argument('--compare-ref');args.add_argument('--output',default='/tmp/familyday-order-analytics-checks.json');opts=args.parse_args()
old={path:subprocess.check_output(['git','show',opts.compare_ref+':'+path],cwd=ROOT) for path in HOOKS} if opts.compare_ref else {}
NAME='PRIVATE_NAME_analytics_check';NOTE='PRIVATE_NOTE_analytics_check'
INIT="window.open=(url)=>{top.__opened.push(url);top.__eventsAtOpen.push((top.dataLayer||[]).map(a=>Array.from(a)).filter(a=>a[0]==='event'&&a[1].startsWith('wa_')).length);return null};if(parent===window){window.__opened=[];window.__eventsAtOpen=[];}"

def analytics_events(page):
 return page.evaluate("(window.dataLayer||[]).map(a=>Array.from(a)).filter(a=>a[0]==='event'&&a[1].startsWith('wa_'))")

def route_fixture(route,baseline=False,blocked=False):
 u=urlparse(route.request.url)
 if u.hostname=='www.googletagmanager.com':
  if blocked:route.abort()
  else:route.fulfill(body='window.__googleTagTestLoaded=true;',content_type='application/javascript')
  return
 if u.hostname not in ['familydaystay.com','www.familydaystay.com']:
  raise AssertionError('Unexpected external request: '+u.hostname)
 relative=unquote(u.path).lstrip('/')
 if baseline and relative=='site/analytics.js':route.fulfill(body='',content_type='application/javascript');return
 if baseline and relative in old:
  route.fulfill(body=old[relative],content_type='application/javascript');return
 path=(ROOT/relative).resolve()
 assert path.is_relative_to(ROOT)
 if path.is_dir():path=path/'index.html'
 if not path.is_file():route.fulfill(status=404,body='Not found');return
 route.fulfill(body=path.read_bytes(),content_type=mimetypes.guess_type(str(path))[0] or 'application/octet-stream')

def choose(scope,key):
 if key=='water':
  scope.locator('[data-water-packages][data-step="1"]').click()
  for _ in range(3):scope.locator('[data-water="adults"][data-step="1"]').click()
 elif key=='games':scope.locator('[name="games-package"][value="box"]').check()
 elif key=='hospitality':scope.locator('.hospitality-package [data-step="1"]').first.click()
 elif key=='extras':scope.locator('[data-extra="robe"] [data-step="1"]').click()
 elif key=='cinema':scope.locator('#cinema-time').select_option('18')

def identity(scope,prefix):
 scope.locator('#'+prefix+'-name').fill(NAME)
 if scope.locator('#'+prefix+'-cabin').count():scope.locator('#'+prefix+'-cabin').select_option('بيت الدوم 1')
 scope.locator('#'+prefix+'-notes').fill(NOTE)

def open_form(page,venue,key,mode):
 native=mode=='native'
 if key=='restaurant' and native:
  page.goto(BASE+'/menu/',wait_until='domcontentloaded')
  page.locator('.menu-row [data-step="1"]').first.click()
  return page,'inline-restaurant',page.locator('#inline-restaurant-order button[type="submit"]')
 if venue=='stay':
  page.goto(BASE+('/stay/services/' if native else '/stay/guest-services/'),wait_until='domcontentloaded')
  if native:
   page.locator('#main [data-service-portal]').click();page.locator('.native-order-loading').wait_for(state='hidden')
   scope=page.frame_locator('.native-order-frame');scope.locator('#stay-name').wait_for();return scope,'stay',scope.locator('#send-stay')
  page.locator('body.stay-services-ready').wait_for();page.locator('#slide-card').click();page.locator('#request-slide').click()
  return page,'stay',page.locator('#send-stay')
 if native:
  path=PATHS[key] if venue=='resort' else '/chalet/services/'+('water-games' if key=='water' else 'games')+'/'
  page.goto(BASE+path,wait_until='domcontentloaded')
  page.locator('#main [data-service-portal]').first.wait_for(state='attached')
  if key in ['coordination','seating']:page.locator('.service-guide-packages>.package summary').first.click()
  if key=='dining':page.locator('[data-dining-size="6"][data-dining-option="plain"]').click()
  page.locator('#main [data-service-portal]').first.click();page.locator('.native-order-loading').wait_for(state='hidden')
  scope=page.frame_locator('.native-order-frame');scope.locator('.resort-direct-send').wait_for()
  choose(scope,key)
  return scope,'arrangement' if key in ARRANGE else 'guest',scope.locator('.resort-direct-send')
 if key in ARRANGE:
  page.goto(BASE+'/services-guide/#'+key,wait_until='domcontentloaded');page.locator('#guide-content.is-ready').wait_for(state='attached')
  if key in ['coordination','seating']:
   card=page.locator('#'+('package-1' if key=='coordination' else 'session-1'));card.locator('summary').first.click();card.locator('[data-request-key]').click()
  elif key=='dining':page.locator('.fd-dining-option[data-size="6"][data-option="plain"]').click();page.locator('[data-dining-request]').click()
  else:page.locator('#cinema-session [data-request-key]').click()
  choose(page,key)
  return page,'arrangement',page.locator('.arrangement-request .arrangement-send')
 page.goto(BASE+('/guest-services/' if venue=='resort' else '/chalet/guest-services/'),wait_until='domcontentloaded')
 page.locator('#water-card:not([disabled])').wait_for();page.locator('#'+key+'-card').click()
 if key=='restaurant':
  category=page.locator('#guest-menu details').first
  if category.get_attribute('open') is None:category.locator('summary').click()
  category.locator('[data-step="1"]').first.click()
 else:choose(page,key)
 page.locator('#apply-selection').click()
 return page,'service-request',page.locator('#service-request-dialog .send-order')

results=[];baselines={}
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 modes=[True,False] if old else [False]
 for baseline in modes:
  for venue,key in SERVICES:
   for mode in ['native','standalone']:
    context=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
    context.route('**/*',lambda r:route_fixture(r,baseline=baseline))
    context.add_init_script(INIT);page=context.new_page();page.set_default_timeout(18000);errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    scope,prefix,send=open_form(page,venue,key,mode)
    assert analytics_events(page)==[],('counted before submission',venue,key,mode)
    if not baseline:
     for frame in page.frames[1:]:assert not frame.evaluate("!!window.dataLayer || !!document.getElementById('familyday-google-tag')")
     starts=page.evaluate("dataLayer.map(a=>Array.from(a)).filter(a=>a[0]==='event'&&a[1].startsWith('بدء_طلب_'))")
     assert len(starts)==1 and starts[0][2]['service_type']==key and starts[0][2]['venue_type']==venue,('request start mismatch',venue,key,mode,starts)
    send.click();assert page.evaluate('__opened.length')==0
    assert analytics_events(page)==[],('invalid form counted',venue,key,mode)
    if not baseline:
     issues=page.evaluate("dataLayer.map(a=>Array.from(a)).filter(a=>a[0]==='event'&&a[1]==='طلب_ببيانات_غير_مكتملة')")
     assert len(issues)==1 and issues[0][2]['service_type']==key and issues[0][2]['venue_type']==venue,('invalid attempt must be counted once',venue,key,mode,issues)
    identity(scope,prefix);send.click();page.wait_for_function('__opened.length===1')
    url=page.evaluate('__opened[0]');case=(venue,key,mode)
    if baseline:baselines[case]=url
    else:
     events=analytics_events(page)
     assert len(events)==1,(case,events)
     assert events[0][1]=='wa_'+venue+'_'+key,(case,events)
     payload=events[0][2]
     assert payload['service_type']==key and payload['venue_type']==venue
     assert set(payload)=={'send_to','page_location','page_title','page_referrer','service_type','venue_type','service_name','venue_name','transport_type','page_kind','content_group'}
     assert payload['service_name'] and payload['venue_name'] and payload['transport_type']=='beacon'
     assert payload['page_title']!='يوم العائلة',('page title was not classified',case,payload)
     assert page.evaluate('__eventsAtOpen')==[1],('event queued after leaving for WhatsApp',case)
     all_data=page.evaluate('JSON.stringify(window.dataLayer)')
     assert all(x not in all_data for x in [NAME,NOTE,'wa.me','text=','PRIVATE_QUERY'])
     assert '?' not in payload['page_location'] and '#' not in payload['page_location']
     assert page.locator('#familyday-google-tag').count()==1
     message=parse_qs(urlparse(url).query)['text'][0]
     assert message.split('\n')[0].startswith('السلام عليكم، أرغب في '+('الطلب من المطعم' if key=='restaurant' else 'طلب'))
     if old:
      expected=baselines[case].replace(quote('أرغب بطلب',safe=''),quote('أرغب في طلب',safe=''))
      assert url==expected,('draft or recipient changed beyond approved greeting',case)
     results.append({'venue':venue,'service':key,'mode':mode,'oneEvent':True,'invalidFormsNotCounted':True,'noCustomerData':True,'draftMatchesBefore':bool(old)})
    assert not errors,(case,errors)
    context.close();print('BASELINE' if baseline else 'PASS',venue,key,mode,flush=True)
 # Navigating internally produces page views without queries/fragments or duplicated iframe views.
 context=browser.new_context(viewport={'width':1440,'height':900});context.route('**/*',lambda r:route_fixture(r));context.add_init_script(INIT)
 page=context.new_page();page.goto(BASE+'/resort/?probe=PRIVATE_QUERY#PRIVATE_FRAGMENT',wait_until='networkidle')
 page.wait_for_function('!!window.FD_ANALYTICS')
 def views():return page.evaluate("(dataLayer||[]).map(a=>Array.from(a)).filter(a=>a[0]==='event'&&a[1]==='page_view')")
 assert len(views())==1 and views()[0][2]['page_location']==BASE+'/resort/'
 defaults=page.evaluate("Array.from(dataLayer[0])")
 assert defaults[0]=='set' and defaults[1]['page_location']==BASE+'/resort/'
 assert defaults[1]['send_page_view'] is False
 page.locator('.bottom-nav a[href="/services/"]').click();page.locator('.service-categories').wait_for()
 assert len(views())==2
 assert views()[1][2]['page_title']=='خدمات منتجع يوم العائلة'
 assert page.evaluate("dataLayer.map(a=>Array.from(a)).filter(a=>a[0]==='set').at(-1)[1].page_location")==BASE+'/services/'
 assert 'PRIVATE_' not in page.evaluate('JSON.stringify(dataLayer)')
 # Public catalogue titles stay useful without leaking browser titles or unknown URL paths.
 page.evaluate("document.title='PRIVATE_TITLE_CUSTOMER';FD_ANALYTICS.pageView('/cabins/panoramic/?name=PRIVATE_QUERY#PRIVATE_FRAGMENT')")
 assert views()[-1][2]['page_title']=='البيت البانورامي | منتجع يوم العائلة'
 page.evaluate("FD_ANALYTICS.pageView('/PRIVATE_CUSTOMER_PATH/')")
 assert views()[-1][2]['page_location']==BASE+'/'
 assert 'PRIVATE_' not in page.evaluate('JSON.stringify(dataLayer)')
 # Unknown service strings must never enter the analytics queue.
 before=page.evaluate('dataLayer.length');assert page.evaluate("FD_ANALYTICS.orderOpen('PRIVATE_NAME_bad','resort')") is False
 assert page.evaluate('dataLayer.length')==before
 context.close()
 # Attribution accepts only known public source/medium codes, never arbitrary UTM or referrer content.
 for suffix,referrer,expected in [
  ('?utm_source=instagram&utm_medium=paid_social&name=PRIVATE_QUERY','https://www.instagram.com/PRIVATE_PATH?name=PRIVATE_REFERRER',True),
  ('?utm_source=PRIVATE_CUSTOMER&utm_medium=PRIVATE_MEDIUM','https://private.example/PRIVATE_PATH',False),
 ]:
  c=browser.new_context();c.route('**/*',lambda r:route_fixture(r));page=c.new_page()
  page.goto(BASE+'/menu/'+suffix,referer=referrer);page.wait_for_function('!!window.FD_ANALYTICS')
  data=page.evaluate('dataLayer.map(a=>Array.from(a))');config=next(a[2] for a in data if a[0]=='config')
  assert ('campaign_source' in config)==expected
  assert config['page_referrer']==('https://www.instagram.com/' if expected else '')
  if expected:assert config['campaign_source']=='instagram' and config['campaign_medium']=='paid_social'
  assert 'PRIVATE_' not in json.dumps(data,default=str)
  c.close()
 # Blocked Google scripts, or a throwing tracker, must not prevent the draft opening.
 for broken in ['blocked','throwing']:
  context=browser.new_context(viewport={'width':390,'height':844});context.route('**/*',lambda r:route_fixture(r,blocked=True));context.add_init_script(INIT)
  page=context.new_page();scope,prefix,send=open_form(page,'resort','restaurant','native');identity(scope,prefix)
  if broken=='throwing':page.evaluate("()=>{window.gtag=()=>{throw Error('tracker unavailable')}}")
  send.click();assert page.evaluate('__opened.length')==1
  context.close()
 browser.close()
report={'measurementId':'G-E7PE6EB6MX','checks':results,'sameDraftsAsRef':opts.compare_ref,'spaPageViews':True,'noQueryOrFragmentData':True,'noDuplicateIframeEvents':True,'blockedAnalyticsKeepsOrdering':True,'messagesSent':False,'googleEventsActuallySent':False}
Path(opts.output).write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print('PASS:',len(results),'real form flows; draft parity, privacy, iframe deduplication, SPA views and blocked analytics',flush=True)
