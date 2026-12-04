/* Independent requests remain in memory during internal navigation and are cleared on exit. */
export function createResortOrders({version,services,share,stayService}){
 if(stayService)services=[...services,{...stayService,path:'/stay/services/'}];
 let context=null,active=null,item=null,trigger=null,savedY=0;
 const dialog=document.createElement('dialog');dialog.id='native-order-dialog';dialog.className='native-order-dialog';dialog.setAttribute('aria-labelledby','native-order-title');
 dialog.innerHTML='<header class="native-order-header"><h2 id="native-order-title"></h2><button type="button" class="native-order-close" aria-label="إغلاق الطلب">×</button></header><div class="native-order-body"><p class="native-order-loading" role="status">جاري تحميل الطلب…</p><section class="native-order-error" hidden><p>تعذر تحميل الطلب. حاول مرة أخرى.</p><button type="button" class="native-order-retry">إعادة المحاولة</button><button type="button" class="native-order-external">فتح صفحة الطلب</button></section></div>';
 document.body.append(dialog);
 const body=dialog.querySelector('.native-order-body'),loading=dialog.querySelector('.native-order-loading'),error=dialog.querySelector('.native-order-error'),title=dialog.querySelector('h2');
 if(history.state?.fdResortOrder){const state={...history.state};delete state.fdResortOrder;history.replaceState(state,'',location.href);}
 const requests=new Map();
 const keyFor=descriptor=>[descriptor.kind,descriptor.service,descriptor.entry].join(':');
 const fallback=kind=>kind==='stay'?'/stay/guest-services/':kind==='chalet'?'/chalet/guest-services/':kind==='guest'?'/guest-services/':'/services-guide/';
 function command(data){item?.iframe.contentWindow.postMessage({type:'familyday-resort-order-command',...data},location.origin);}
 function dispose(){if(!item)return;clearTimeout(item.timer);item.iframe.remove();item=null;}
 let diningSelection=null;
 function clearDining(){
  diningSelection=null;
  document.querySelectorAll('.dining-guide').forEach(guide=>{
   guide.querySelectorAll('[data-dining-size]').forEach(button=>button.setAttribute('aria-pressed','false'));
   const request=guide.querySelector('[data-service-portal]');request.disabled=true;delete request.dataset.resortOrderKey;
   const status=guide.querySelector('.dining-selected-option');status.textContent=status.dataset.emptyText;
  });
 }
 function discardHistoryRequest(){
  if(!history.state?.fdResortOrder)return;
  const state={...history.state};delete state.fdResortOrder;history.replaceState(state,'',location.href);
 }
 function failed(reason='load_error'){if(!active||!item)return;if(!item.failureRecorded){item.failureRecorded=true;window.FD_ANALYTICS?.orderIssue?.(active.service,active.kind==='chalet'?'chalet':active.kind==='stay'?'stay':'resort',reason);}clearTimeout(item.timer);loading.hidden=true;error.hidden=false;item.iframe.hidden=true;}
 function show(descriptor){
  if(item)dispose();active=descriptor;title.textContent=descriptor.title;
  const cached=requests.get(keyFor(descriptor));
  loading.hidden=false;error.hidden=true;
  error.querySelector('.native-order-external').dataset.url=fallback(descriptor.kind)+'#'+descriptor.anchor;
  const iframe=document.createElement('iframe');iframe.className='native-order-frame';iframe.title='طلب '+descriptor.title;iframe.allow='clipboard-write; web-share';iframe.hidden=true;
  item={iframe,key:keyFor(descriptor),draft:cached?.draft,ready:false,timer:setTimeout(()=>failed('load_timeout'),25000)};body.append(iframe);
  iframe.src=fallback(descriptor.kind)+'?embed=resort-order&direct='+encodeURIComponent(descriptor.service)+'&v='+encodeURIComponent(version);
 }
 function open(descriptor,source){
  trigger=source||document.activeElement;savedY=scrollY;
  const token=globalThis.crypto?.randomUUID?.()||String(Date.now());descriptor={...descriptor,token,scrollY:savedY,focusElement:trigger};
  history.pushState({...history.state,fdResortOrder:token},'',location.href);
  document.body.classList.add('native-order-open');dialog.showModal();show(descriptor);
 }
 function closeUI(){
  const restoreFocus=active?.keyboard;
  if(item){if(active?.submitted)requests.delete(item.key);else if(item.ready){const draft=item.iframe.contentWindow.FD_RESORT_DIRECT_ORDER?.exportDraft?.();if(draft)requests.set(item.key,{draft});}dispose();}
  active=null;dialog.close();document.body.classList.remove('native-order-open');
  const focusTarget=trigger?.disabled?trigger.closest('.dining-guide')?.querySelector('[data-dining-size]'):trigger;
  window.scrollTo({top:savedY,behavior:'instant'});if(focusTarget?.isConnected){if(restoreFocus)focusTarget.focus({preventScroll:true});else focusTarget.blur();}
 }
 function requestClose(){if(!dialog.open)return;if(history.state?.fdResortOrder===active?.token)history.back();else closeUI();}
 dialog.querySelector('.native-order-close').addEventListener('click',requestClose);
 dialog.addEventListener('cancel',e=>{e.preventDefault();requestClose();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)requestClose();}});
 error.querySelector('.native-order-external').addEventListener('click',()=>location.assign(error.querySelector('.native-order-external').dataset.url));
 error.querySelector('.native-order-retry').addEventListener('click',()=>{if(active)window.FD_ANALYTICS?.orderIssue?.(active.service,active.kind==='chalet'?'chalet':active.kind==='stay'?'stay':'resort','retry');show(active);});
 document.addEventListener('click',event=>{
  if(context?.venue==='resort'&&!event.defaultPrevented){
   const choice=event.target.closest('[data-dining-size]');
   if(choice){
    const service=services.find(s=>s.id==='dining'),size=choice.dataset.diningSize,option=choice.dataset.diningOption;
    diningSelection={size,option};
    if(!Object.hasOwn(service.prices,size)||!['plain','tansiq'].includes(option))return;
    const guide=choice.closest('.dining-guide'),button=guide.querySelector('[data-service-portal]');
    guide.querySelectorAll('[data-dining-size]').forEach(item=>item.setAttribute('aria-pressed',String(item===choice)));
    const name='طاولة طعام لـ'+size+' '+(Number(size)<=10?'أشخاص':'شخصًا')+' — '+(option==='plain'?'تجهيز أساسي':'تجهيز مع تنسيق');
    button.dataset.resortOrderKey='dining-'+size+'-'+option;button.disabled=false;
    guide.querySelector('.dining-selected-option').textContent=name+' — '+service.prices[size][option]+' ريال';return;
   }
  }
  const link=event.target.closest('[data-service-portal]');
  if(!link||link.disabled||!['resort','chalet','stay'].includes(context?.venue)||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||dialog.contains(link))return;
  const target=new URL(link.href||link.dataset.serviceUrl,location.origin);if(target.origin!==location.origin&&target.origin!=='https://familydaystay.com')return;
  const kind=['/arrangements/','/services-guide/'].includes(target.pathname)?'arrangements':target.pathname==='/guest-services/'?'guest':target.pathname==='/chalet/guest-services/'?'chalet':target.pathname==='/stay/guest-services/'?'stay':null;if(!kind)return;
  const selected=services.find(s=>s.path===context.path||context.venue==='chalet'&&['water','games'].includes(s.id)&&context.path==='/chalet/services/'+(s.id==='water'?'water-games':'games')+'/'),service=link.dataset.resortService||(selected?.id==='menu'?'restaurant':selected?.id);
  if(!service)return;
  const record=selected||services.find(s=>(s.id==='menu'?'restaurant':s.id)===service);
  event.preventDefault();open({kind,service,keyboard:event.detail===0,entry:link.dataset.resortOrderKey||'',anchor:target.hash.slice(1)||service,title:record?.name||'طلبات إضافية أثناء الإقامة',path:context.venue==='chalet'?context.path:record?.path||context.path},link);
 });
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.data?.type!=='familyday-resort-order'||!item||event.source!==item.iframe.contentWindow||event.data.kind!==active?.kind)return;
  const {action}=event.data;
  if(action==='focus'){const controls=[...dialog.querySelectorAll('.native-order-header button')];(event.data.edge==='last'?controls.at(-1):controls[0])?.focus();}
  if(action==='ready')command({action:'open',service:active.service,anchor:active.anchor,entry:active.entry,draft:item.draft});
  if(action==='opened'){if(!item.ready)window.FD_ANALYTICS?.orderStart?.(active.service,active.kind==='chalet'?'chalet':active.kind==='stay'?'stay':'resort');item.ready=true;item.title=event.data.title;if(typeof event.data.title==='string'&&event.data.title)title.textContent=event.data.title;clearTimeout(item.timer);loading.hidden=true;error.hidden=true;item.iframe.hidden=false;}
  if(action==='submitted'){active.submitted=true;if(active.service==='dining')clearDining();}
  if(action==='closed'||action==='submitted')requestClose();
  if(action==='error')failed();
  if(action==='share'&&typeof event.data.path==='string'){
   const u=new URL(event.data.path,location.origin);if(u.origin!==location.origin||!services.some(s=>s.path===u.pathname)&&u.pathname!==active.path&&u.pathname!=='/guest-services/')return;
   window.FD_ANALYTICS?.activity?.('share');share(u.pathname+u.search+u.hash,document.title);
  }
 });
 return {
  isOpen:()=>dialog.open,
  snapshot:()=>{const saved=new Map(requests);if(item?.ready)saved.set(item.key,{draft:item.iframe.contentWindow.FD_RESORT_DIRECT_ORDER.exportDraft()});return {requests:[...saved],diningSelection};},
  restore(saved){requests.clear();for(const [key,request] of saved?.requests||[])requests.set(key,request);diningSelection=saved?.diningSelection||null;if(context)this.setContext(context);},
  reset:()=>{if(dialog.open)closeUI();else dispose();requests.clear();clearDining();discardHistoryRequest();},
  setContext(next){context=next;if(diningSelection&&next.path==='/services/dining-tables/')document.querySelector('[data-dining-size="'+diningSelection.size+'"][data-dining-option="'+diningSelection.option+'"]')?.click();},
  handlePopstate(){
   const token=history.state?.fdResortOrder;
   if(dialog.open){if(token!==active?.token)closeUI();return true;}
   if(token)discardHistoryRequest();
   return false;
  }
 };
}
