/* Public interaction measurements only. Never collect guest inputs or WhatsApp message URLs. */
(function () {
  'use strict';
  if (window.FD_ANALYTICS) return;
  const measurementId = 'G-E7PE6EB6MX';
  const services = {resort:['restaurant','hospitality','extras','water','games','coordination','seating','dining','cinema'],chalet:['water','games'],stay:['slide']};
  const serviceNames = {restaurant:'المطعم',hospitality:'الضيافة',extras:'المستلزمات الإضافية',water:'الألعاب المائية',games:'الألعاب الترفيهية',coordination:'التنسيقات',seating:'الجلسات الخارجية',dining:'طاولات الطعام',cinema:'جلسة السينما',slide:'الزحليقة'};
  const venueNames = {resort:'منتجع يوم العائلة',chalet:'شاليه يوم العائلة',stay:'استراحة يوم العائلة'};
  const catalog = window.FD_ANALYTICS_CATALOG || {pages:{},units:{},externals:{},faqs:{},menuCategories:[],rooms:{},mapKeys:{}};
  const embedded = window.parent !== window;
  const enabled = ['familydaystay.com','www.familydaystay.com'].includes(location.hostname);
  const actions = {gallery_open:'تكبير_الصور',photo_view:'تصفح_الصور',compare_add:'إضافة_للمقارنة',tour_point:'استكشاف_مرفق',map_point:'اختيار_كوخ_بالخريطة',virtual:'فتح_جولة_الحديقة',phone:'ضغط_اتصال',whatsapp:'فتح_واتساب_للتواصل',directions:'فتح_اتجاهات_الوصول',booking:'فتح_موقع_الحجز',ios_store:'فتح_متجر_آيفون',android_store:'فتح_متجر_أندرويد',reviews:'فتح_تقييمات_جوجل',social:'فتح_حساب_تواصل',share:'ضغط_مشاركة_رابط',menu_category:'تصفح_قسم_المنيو',service_group:'تصفح_قسم_الخدمات',faq:'عرض_سؤال_شائع',spec:'فتح_المواصفات',email:'فتح_بريد_المشاركة'};
  const contacts = {'966556156693':'general','966537006531':'restaurant','966537009217':'coordination','966556615018':'participation'};
  const contactNames = {general:'خدمة العملاء',restaurant:'المطعم',coordination:'منسق المناسبات',participation:'المشاركات'};
  const groups = ['المطعم','التنسيقات والجلسات','الإقامة','شارك'];
  let lastView = '',lastServiceView = '',activeService = null;
  const interestKey='familyday.analytics-interest.v1',interestLifetime=30*60*1000;
  let lastInterest=null;
  const issueLabels={invalid_fields:'طلب_ببيانات_غير_مكتملة',incomplete_selection:'طلب_باختيار_غير_مكتمل',load_error:'تعذر_تحميل_الطلب',load_timeout:'تأخر_تحميل_الطلب',retry:'إعادة_محاولة_تحميل_الطلب'};
  const issueBatch=new Set();

  const sources = ['snapchat','instagram','tiktok','google','facebook','bing','youtube','x','whatsapp','google_maps'];
  const media = ['paid_social','organic_social','social','cpc','referral','email'];
  const links = {
    instagram_ad:{source:'instagram',medium:'paid_social',name:'إعلان إنستجرام'},
    instagram_profile:{source:'instagram',medium:'organic_social',name:'رابط حساب إنستجرام'},
    snapchat_ad:{source:'snapchat',medium:'paid_social',name:'إعلان سناب'},
    snapchat_profile:{source:'snapchat',medium:'organic_social',name:'رابط حساب سناب'},
    tiktok_ad:{source:'tiktok',medium:'paid_social',name:'إعلان تيك توك'},
    tiktok_profile:{source:'tiktok',medium:'organic_social',name:'رابط حساب تيك توك'},
    whatsapp_share:{source:'whatsapp',medium:'referral',name:'رابط مشاركة واتساب'},
    google_maps_profile:{source:'google_maps',medium:'referral',name:'رابط خرائط جوجل'},
  };
  const query = new URLSearchParams(location.search);
  const source = query.get('utm_source')?.toLowerCase(),medium = query.get('utm_medium')?.toLowerCase();
  const campaign = sources.includes(source) && media.includes(medium) ? {campaign_source:source,campaign_medium:medium} : {};
  const linkId = query.get('utm_campaign');
  const link = Object.hasOwn(links,linkId || '') && links[linkId].source===source && links[linkId].medium===medium ? links[linkId] : null;
  if(link)campaign.campaign_name=link.name;
  let referrer='',referrerSource='';
  try {
    const url=new URL(document.referrer);
    const known={'google.com':'google','google.com.sa':'google','bing.com':'bing','instagram.com':'instagram','snapchat.com':'snapchat','tiktok.com':'tiktok','facebook.com':'facebook','youtube.com':'youtube','t.co':'x','x.com':'x'};
    for(const [host,label] of Object.entries(known))if(url.protocol==='https:' && (url.hostname===host || url.hostname.endsWith('.'+host))){referrer=url.origin+'/';referrerSource=label;break;}
  } catch (_) {}
  const eventName=(prefix,label)=>Array.from((prefix+'_'+label).replace(/[^\p{L}\p{N}_]+/gu,'_')).slice(0,40).join('');
  function pageLocation(path) {
    const url=new URL(path || location.pathname,location.origin);
    return url.origin===location.origin && Object.hasOwn(window.FD_ANALYTICS_PAGES || {},url.pathname) ? location.origin+url.pathname : location.origin+'/';
  }
  function context(path) {
    const pathname=new URL(pageLocation(path)).pathname;
    const value={...(catalog.pages[pathname] || {kind:'page'})};
    if(value.kind==='tour'){
      const candidates=Object.entries(catalog.units).filter(([,u])=>u.tour_path===pathname);
      const requested=pathname===location.pathname ? queryForCabin() : null;
      const selected=requested ? candidates.find(([id])=>id===requested) : candidates[0];
      if(selected){value.unit_id=Number(selected[0]);value.venue_type=selected[1].venue_type;}
    }
    return value;
  }
  function queryForCabin(){const value=new URLSearchParams(location.search).get('cabin');return /^\d{1,3}$/.test(value || '')?String(Number(value)):null;}
  function venueData(venue){return Object.hasOwn(venueNames,venue)?{venue_type:venue,venue_name:venueNames[venue]}:{};}
  function unitData(id){
    if(!Number.isInteger(id) || !Object.hasOwn(catalog.units,String(id)))return null;
    const unit=catalog.units[String(id)];return {unit_id:String(id),unit_name:unit.name,...venueData(unit.venue_type)};
  }
  function serviceData(service,venue){return Object.hasOwn(services,venue) && services[venue].includes(service)?{service_type:service,service_name:serviceNames[service],...venueData(venue)}:null;}
  function clearInterest(){lastInterest=null;try{sessionStorage.removeItem(interestKey);}catch(_){} }
  function validInterest(value){
    return value && Number.isInteger(value.unitId) && value.unitId!==11 && unitData(value.unitId) && Number.isFinite(value.viewedAt) && value.viewedAt<=Date.now() && Date.now()-value.viewedAt<interestLifetime && ['details','tour','map'].includes(value.source);
  }
  function readInterest(){
    if(!enabled || embedded)return null;
    try{
      const saved=JSON.parse(sessionStorage.getItem(interestKey)||'null');
      if(validInterest(saved) && (!validInterest(lastInterest) || saved.viewedAt>lastInterest.viewedAt))lastInterest={unitId:saved.unitId,viewedAt:saved.viewedAt,source:saved.source};
    }catch(_){}
    if(!validInterest(lastInterest)){clearInterest();return null;}
    return lastInterest;
  }
  function rememberInterest(id,source){
    if(!enabled || embedded || id===11 || !unitData(id))return;
    lastInterest={unitId:id,viewedAt:Date.now(),source};
    try{sessionStorage.setItem(interestKey,JSON.stringify(lastInterest));}catch(_){}
  }
  function interestData(venue){
    const state=readInterest();if(!state)return {};
    const unit=catalog.units[String(state.unitId)];
    if(venue && unit.venue_type!==venue)return {};
    return {last_viewed_unit_id:String(state.unitId),last_viewed_unit:unit.name,last_viewed_venue:venueNames[unit.venue_type],interest_source:state.source};
  }
  function contactSend(name,data){
    const interest=interestData(data.venue_type || context().venue_type);
    const sent=send(name,{...data,...interest});
    if(sent && interest.last_viewed_unit_id)send(eventName('تواصل_بعد',interest.last_viewed_unit),{...data,...interest,contact_action:name});
    return sent;
  }
  function pageData(path){
    const c=context(path);const groups={home:'اختيار الوجهة',destination:'الوجهات',unit:c.venue_type==='resort'?'الأكواخ':c.venue_type==='stay'?'أقسام الاستراحة':'الشاليه',catalog:'الإقامات',service:'الخدمات',services:'بوابة الخدمات',tour:'الجولات التفاعلية',map:'خريطة الأكواخ',faq:'الأسئلة الشائعة',compare:'المقارنات',page:'المعلومات'};return {page_kind:c.kind,content_group:groups[c.kind] || 'المعلومات',...venueData(c.venue_type),...(unitData(c.unit_id)||{}),...(serviceData(c.service_type,c.venue_type)||{})};
  }
  function pageTitle(path){
    const pathname=new URL(pageLocation(path)).pathname,c=context(path),unit=catalog.units[String(c.unit_id)];
    return c.kind==='tour' && unit ? 'استكشاف '+unit.name+' | '+venueNames[unit.venue_type] : window.FD_ANALYTICS_PAGES?.[pathname] || 'يوم العائلة';
  }
  function send(name,parameters={}){
    try {
      if(!enabled || embedded)return false;
      const safe={send_to:measurementId,page_location:pageLocation(),page_title:pageTitle(parameters.page_location),page_referrer:referrer,...pageData(parameters.page_location),...(link?{link_id:linkId,link_name:link.name}:{}),...parameters};
      window.gtag('set',{page_location:safe.page_location,page_title:safe.page_title,page_referrer:referrer,content_group:safe.content_group});
      window.gtag('event',name,safe);return true;
    }catch(_){return false;}
  }
  function serviceView(service,venue){
    try {
      const data=serviceData(service,venue);if(!data || embedded || !enabled)return false;
      const key=pageLocation()+'|'+venue+'|'+service;if(key===lastServiceView)return false;
      if(!send(eventName('تصفح',serviceNames[service]),data))return false;
      lastServiceView=key;activeService={service,venue};return true;
    }catch(_){return false;}
  }
  function pageView(path){
    try {
      if(!enabled || embedded)return false;
      const url=pageLocation(path),c=context(path),key=url+'|'+(c.unit_id || '');
      if(key===lastView)return false;
      const previous=readInterest();
      if(previous && c.venue_type && catalog.units[String(previous.unitId)].venue_type!==c.venue_type)clearInterest();
      if(c.kind==='unit' || c.kind==='tour')rememberInterest(c.unit_id,c.kind==='unit'?'details':'tour');
      if(!send('page_view',{page_location:url}))return false;
      lastView=key;lastServiceView='';activeService=null;
      if(c.kind==='unit')send(eventName('تصفح',catalog.units[String(c.unit_id)].name),{page_location:url});
      else if(c.kind==='service')serviceView(c.service_type,c.venue_type);
      else if(c.kind==='destination')send(eventName('زيارة',venueNames[c.venue_type]),{page_location:url});
      else if(c.kind==='map')send('فتح_خريطة_الأكواخ',{page_location:url});
      else if(c.kind==='tour')send(c.unit_id?eventName('جولة',catalog.units[String(c.unit_id)].name):'فتح_جولة_تفاعلية',{page_location:url});
      else if(c.kind==='compare')send('فتح_مقارنة_الإقامات',{page_location:url});
      return true;
    }catch(_){return false;}
  }
  function orderStart(service,venue){
    const data=serviceData(service,venue);return data && !embedded ? send(eventName('بدء_طلب',serviceNames[service]),data) : false;
  }
  function orderOpen(service,venue){
    try {
      const data=serviceData(service,venue);if(!data)return false;
      if(embedded){if(parent.location.origin!==location.origin)return false;return parent.FD_ANALYTICS?.orderOpen(service,venue)||false;}
      return contactSend('wa_'+venue+'_'+service,{...data,transport_type:'beacon'});
    }catch(_){return false;}
  }
  function orderIssue(service,venue,reason){
    try{
      const data=serviceData(service,venue);if(!data || !Object.hasOwn(issueLabels,reason))return false;
      if(embedded){if(parent.location.origin!==location.origin)return false;return parent.FD_ANALYTICS?.orderIssue?.(service,venue,reason)||false;}
      const key=venue+':'+service;if(issueBatch.has(key))return false;
      issueBatch.add(key);setTimeout(()=>issueBatch.delete(key),0);
      return send(issueLabels[reason],{...data,issue_reason:reason,...interestData(venue)});
    }catch(_){return false;}
  }
  function catalogIssue(area,venue){
    try{
      if(embedded || !Object.hasOwn(venueNames,venue) || !['guest','arrangements','stay'].includes(area))return false;
      return send('تعذر_تحميل_الخدمات',{...venueData(venue),service_area:{guest:'خدمات الإقامة',arrangements:'التنسيقات والجلسات',stay:'خدمات الاستراحة'}[area],issue_reason:'catalog_load_error'});
    }catch(_){return false;}
  }
  function formService(form){
    const venue=document.body?.dataset.venue==='chalet'?'chalet':document.body?.dataset.venue==='stay'?'stay':'resort';
    let service;
    if(form.id==='inline-restaurant-order' || form.id==='restaurant-order')service='restaurant';
    else if(form.id==='stay-order')service='slide';
    else if(form.id==='service-request-order')service=form.closest('#service-request-dialog')?.dataset.tone;
    else if(form.id==='arrangement-order')service=form.dataset.analyticsService || new URLSearchParams(location.search).get('direct');
    else if(form.id==='extras-order')service=new URLSearchParams(location.search).get('direct') || document.getElementById('service-dialog')?.dataset.tone;
    return serviceData(service,venue)?{service,venue}:null;
  }
  function activity(action,details={}){
    try {
      if(!Object.hasOwn(actions,action) || embedded)return false;
      const c=context(),data={};
      if(action==='service_group' && Number.isInteger(details.index) && details.index>0 && details.index<groups.length){activeService=null;lastServiceView='';}
      if(activeService && action!=='service_group')Object.assign(data,serviceData(activeService.service,activeService.venue));
      if(details.unitId!==undefined){const value=unitData(details.unitId);if(!value)return false;Object.assign(data,value);}
      if(details.venue!==undefined){if(!Object.hasOwn(venueNames,details.venue))return false;Object.assign(data,venueData(details.venue));}
      if(action==='compare_add' && !unitData(details.unitId))return false;
      if(action==='photo_view'){
        const count=catalog.units[String(details.unitId ?? c.unit_id)]?.images || (c.kind==='service'?100:0);
        if(!Number.isInteger(details.index) || details.index<1 || details.index>count)return false;data.image_index=details.index;
      }
      if(action==='tour_point'){
        const rooms=catalog.rooms[new URL(pageLocation()).pathname];if(!rooms || !Object.hasOwn(rooms,details.key) || c.kind!=='tour')return false;data.room_name=rooms[details.key];
      }
      if(action==='map_point'){
        if(c.kind!=='map' || !Object.hasOwn(catalog.mapKeys,details.key))return false;Object.assign(data,unitData(catalog.mapKeys[details.key]));
        rememberInterest(catalog.mapKeys[details.key],'map');
      }
      if(action==='phone' || action==='whatsapp'){
        if(!Object.hasOwn(contactNames,details.team))return false;data.contact_team=contactNames[details.team];
        if(details.team==='restaurant')Object.assign(data,serviceData('restaurant',c.venue_type || 'resort'));
      }
      if(action==='social'){
        if(!['instagram','snapchat','tiktok','facebook','youtube','x'].includes(details.network))return false;data.social_network=details.network;
      }
      if(action==='menu_category' || action==='service_group'){
        const labels=action==='menu_category'?catalog.menuCategories:groups;
        if(!Number.isInteger(details.index) || details.index<0 || details.index>=labels.length)return false;data.section_name=labels[details.index];
      }
      if(action==='faq'){
        const question=catalog.faqs[c.venue_type+':'+details.id];if(!question)return false;data.question_name=Array.from(question).slice(0,100).join('');
      }
      if(action==='spec'){
        const labels=catalog.units[String(c.unit_id)]?.sections;if(!labels || !Number.isInteger(details.index) || details.index<0 || details.index>=labels.length)return false;data.section_name=labels[details.index];
      }
      return ['phone','whatsapp','booking'].includes(action)?contactSend(actions[action],data):send(actions[action],data);
    }catch(_){return false;}
  }
  window.FD_ANALYTICS=Object.freeze({pageView,orderOpen,orderStart,serviceView,activity,orderIssue,catalogIssue});
  // Native validation emits once per invalid field; orderIssue batches the whole attempt.
  document.addEventListener('invalid',event=>{
    try{
      const form=event.target.form;if(!form || !form.getClientRects().length)return;
      const descriptor=formService(form);if(descriptor)orderIssue(descriptor.service,descriptor.venue,'invalid_fields');
    }catch(_){}
  },true);
  if(!enabled || embedded)return;
  window.addEventListener('pageshow',event=>{if(event.persisted){const c=context();if(c.kind==='unit' || c.kind==='tour')rememberInterest(c.unit_id,c.kind==='unit'?'details':'tour');}});
  window.dataLayer=window.dataLayer || [];
  window.gtag=window.gtag || function(){window.dataLayer.push(arguments);};
  const defaults={send_page_view:false,page_location:pageLocation(),page_title:pageTitle(),page_referrer:referrer,content_group:pageData().content_group,allow_google_signals:false,allow_ad_personalization_signals:false,...campaign};
  window.gtag('set',defaults);window.gtag('js',new Date());window.gtag('config',measurementId,defaults);
  const script=document.createElement('script');script.id='familyday-google-tag';script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+measurementId;document.head.append(script);
  pageView();
  // Entrances count top-level arrivals from outside the site, not every SPA change or refresh.
  try {
    const navigation=performance.getEntriesByType('navigation')[0]?.type;
    let internal=false;try{internal=['familydaystay.com','www.familydaystay.com'].includes(new URL(document.referrer).hostname);}catch(_){}
    if(!internal && navigation!=='reload' && navigation!=='back_forward')send('دخول_الموقع',{source_platform:campaign.campaign_source || referrerSource || 'direct_or_unknown',...(campaign.campaign_medium?{source_medium:campaign.campaign_medium}:{})});
  }catch(_){}
  document.addEventListener('click',event=>{
    try {
      if(event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
      const target=event.target instanceof Element?event.target:null;if(!target)return;
      const share=target.closest('[data-share],[data-share-path],#share-page,#share-slide,.resort-service-share');
      if(share)activity('share');
      const category=target.closest('button[data-menu-category]');if(category)activity('menu_category',{index:Number(category.dataset.menuCategory)});
      const group=target.closest('button[data-service-group]');if(group)activity('service_group',{index:Number(group.dataset.serviceGroup)});
      const a=target.closest('a[href]');if(!a || a.hasAttribute('download'))return;
      const url=new URL(a.href,location.href);
      if(url.protocol==='tel:'){
        const digits=url.pathname.replace(/[^0-9]/g,''),phone=digits.startsWith('0')?'966'+digits.slice(1):digits;
        if(contacts[phone])activity('phone',{team:contacts[phone]});return;
      }
      if(url.protocol==='mailto:'){if(url.pathname.toLowerCase()==='family999day@gmail.com')activity('email');return;}
      if(url.protocol!=='https:')return;
      if(url.hostname==='wa.me' || url.hostname==='api.whatsapp.com'){
        const phone=(url.hostname==='wa.me'?url.pathname.slice(1):url.searchParams.get('phone') || '').replace(/^\+/,'');
        if(contacts[phone])activity('whatsapp',{team:contacts[phone]});return;
      }
      const external=catalog.externals[url.origin+url.pathname];if(external)activity(external.action,{...(external.venue_type?{venue:external.venue_type}:{}),...(external.network?{network:external.network}:{})});
    }catch(_){}
  },true);
  document.addEventListener('toggle',event=>{
    try {
      const detail=event.target;if(!(detail instanceof HTMLDetailsElement) || !detail.open || !detail.getClientRects().length)return;
      if(detail.matches('.faq'))activity('faq',{id:detail.id.replace(/^faq-/,'')});
      if(detail.matches('.spec'))activity('spec',{index:[...document.querySelectorAll('.specs .spec')].indexOf(detail)});
    }catch(_){}
  },true);
  document.addEventListener('fd:arrangement-view',()=>{
    const service=document.querySelector('.guide-section.is-active')?.id;
    if(['coordination','seating','dining','cinema'].includes(service))serviceView(service,'resort');else{activeService=null;lastServiceView='';}
  });
})();
