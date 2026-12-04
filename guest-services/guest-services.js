/* In-stay ordering; standalone resort services have independent invoices.
   Service copy/prices come from the main site; extras use their visible HTML rows.
   Customer details and selections stay in memory for this visit only. */
(async function () {
  'use strict';
  // Browser-only favicon: link scrapers should keep the guest preview text-only.
  var favicon=document.createElement('link');
  favicon.rel='icon';favicon.type='image/webp';favicon.href='/imgs/img01.webp';
  document.head.appendChild(favicon);
  var isChalet = document.body.dataset.venue==='chalet';
  var portalBase=isChalet?'/chalet/guest-services/':'/guest-services/';
  var venueName=isChalet?'شاليه يوم العائلة':'منتجع يوم العائلة';
  var orderCopy=window.FD_GUEST_ORDER_MESSAGE?.forVenue?.(isChalet?'chalet':'resort')||window.FD_GUEST_ORDER_MESSAGE?.copy;
  function redirectCinema(){
    if(isChalet || !/^#cinema(?:-service)?$/.test(location.hash))return false;
    var destination=new URL('/services-guide/',location.origin);destination.search=location.search;destination.hash='cinema';location.replace(destination.href);return true;
  }
  if(redirectCinema())return;
  var gameOptions = isChalet ? ['box'] : ['box','table'];
  var directService=parent!==window && new URLSearchParams(location.search).get('embed')==='resort-order' ? new URLSearchParams(location.search).get('direct') : '';
  if((isChalet?['water','games']:['restaurant','hospitality','water','games','extras']).indexOf(directService)===-1) directService='';
  var independentRequests=!(parent!==window && new URLSearchParams(location.search).get('embed')==='resort-order');
  var independentActive=false,independentCopy=null;
  var homeTitle=document.title;
  var homeMetadata=Array.from(document.querySelectorAll('meta[name="description"],meta[property="og:title"],meta[property="og:description"],meta[property="og:url"],meta[name="twitter:title"],meta[name="twitter:description"],link[rel="canonical"]')).map(function(node){return {node:node,value:node.getAttribute(node.tagName==='LINK'?'href':'content')};});
  function restaurantLocation(open){
    if(isChalet || directService)return;
    if(open || location.pathname.replace(/index\.html$/,'')==='/guest-services/restaurant/'){
      var destination=new URL(location.href);destination.pathname=open?'/guest-services/restaurant/':'/guest-services/';destination.hash='';history.replaceState(history.state,'',destination.href);
    }
    document.title=open?'المطعم | منتجع يوم العائلة':homeTitle;
    homeMetadata.forEach(function(item){
      var node=item.node,attr=node.tagName==='LINK'?'href':'content',key=node.getAttribute('property')||node.getAttribute('name');
      var value=!open?item.value:attr==='href'||key==='og:url'?new URL('/guest-services/restaurant/',location.origin).href:key==='og:title'||key==='twitter:title'?document.title:document.querySelector('#restaurant-service .section-note').textContent;
      node.setAttribute(attr,value);
    });
  }
  function serviceLocation(key){
    if(!independentRequests){restaurantLocation(key==='restaurant');return;}
    var path=key?portalBase+key+'/':portalBase;
    var destination=new URL(location.href);destination.pathname=path;destination.hash='';history.replaceState(history.state,'',destination.href);
    var title=key?document.getElementById(key+'-title').textContent+' | '+venueName:homeTitle;
    document.title=title;
    var description=key?document.querySelector('#'+key+'-service>.section-note').textContent:'';
    homeMetadata.forEach(function(item){
      var node=item.node,attr=node.tagName==='LINK'?'href':'content',name=node.getAttribute('property')||node.getAttribute('name');
      node.setAttribute(attr,!key?item.value:attr==='href'||name==='og:url'?new URL(path,location.origin).href:name==='og:title'||name==='twitter:title'?title:description);
    });
    window.FD_ANALYTICS?.pageView(path);
  }
  var cabins;
  var state = {name:'', cabin:'', notes:'', restaurantNotes:'', quantities:{}, hospitality:{}, water:null, games:'', menu:{}, removed:{}};
  var catalog;
  document.getElementById('reload-services').addEventListener('click',function(){location.reload();});
  try {catalog=await FD_GUEST_SOURCE.load();}
  catch (_) {
    document.getElementById('services-loading').hidden=true;
    document.getElementById('services-error').hidden=false;
    if(independentRequests)window.FD_ANALYTICS?.catalogIssue?.('guest',isChalet?'chalet':'resort');
    return;
  }
  document.getElementById('services-loading').hidden=true;
  cabins=catalog.cabins;
  var shortcut=document.getElementById('order-shortcut');
  var dialog=document.getElementById('service-dialog');
  var applyButton=document.getElementById('apply-selection');
  var orderSummary=document.getElementById('orders-summary');
  var draft=null,activeService='',dialogTrigger=null;
  function selection(){return draft || state;}
  var menuCatalog = Object.create(null), menuRows = [], hospitalityRows = [];
  var form = document.getElementById('extras-order');
  var restaurantForm = document.getElementById('restaurant-order');
  var extras = Array.from(document.querySelectorAll('[data-extra]')).map(function (row) {
    return {id:row.dataset.extra, name:row.querySelector('h3').textContent,
      price:Number(row.querySelector('.extra-price bdi').textContent), row:row};
  });
  function el(tag, text, className) {
    var node=document.createElement(tag);
    if (text !== undefined) node.textContent=text;
    if (className) node.className=className;
    return node;
  }
  function quantity(value) { return Number.isInteger(value) && value>=0 && value<=99 ? value : 0; }
  function resetOrderDetails({preserveRestaurant=false}={}){
    // Only restaurant selections survive an app switch; real exits still clear everything.
    if(preserveRestaurant)commitDraft();
    var menu=preserveRestaurant?state.menu:{},removed=preserveRestaurant?Object.fromEntries(Object.entries(state.removed||{}).filter(function(entry){return entry[1].service==='restaurant';})):{};
    state={name:'',cabin:'',notes:'',restaurantNotes:'',quantities:{},hospitality:{},water:null,games:'',menu:{},removed:{}};
    state.menu=menu;state.removed=removed;
    draft=activeService?JSON.parse(JSON.stringify(state)):null;
    if(activeService==='water')draft.water=waterSelection(draft);
    document.querySelectorAll('[data-field]').forEach(function(field){field.value='';});
    menuRows.forEach(function(item){if(item.select)item.select.value=item.keys[0];});
    renderOrders();renderEditor();
  }
  function customerFields(container) {
    var scope=container.dataset.scope;
    container.appendChild(document.getElementById('customer-fields-template').content.cloneNode(true));
    container.querySelectorAll('[data-field]').forEach(function(field){
      var key=field.dataset.field;
      field.id=scope+'-'+key;
      container.querySelector('[data-for="'+key+'"]').htmlFor=field.id;
      if(key==='cabin') Object.keys(cabins).forEach(function(name){field.add(new Option(name+' ('+cabins[name]+')',name));});
      if(key==='notes') field.value=scope==='guest' ? state.notes : state.restaurantNotes;
      else field.value=state[key];
      field.addEventListener(key==='cabin' ? 'change' : 'input',function(){
        if(key==='notes') state[scope==='guest' ? 'notes' : 'restaurantNotes']=field.value;
        else {
          state[key]=field.value;
          document.querySelectorAll('[data-field="'+key+'"]').forEach(function(other){if(other!==field) other.value=field.value;});
        }

      });
    });
    if(isChalet)container.querySelector('[data-for="notes"]').textContent='ملاحظات الطلب (اختياري)';
    if(scope==='restaurant'){
      container.querySelector('textarea').placeholder='مثل بدون بصل أو أي تفاصيل تخص طلب المطعم';
      container.querySelector('[data-for="notes"]').textContent='ملاحظات الطلب (اختياري)';
    }
  }
  function counter(label, onStep) {
    var group=el('div',undefined,'quantity');group.setAttribute('role','group');group.setAttribute('aria-label',label);
    [-1,1].forEach(function(step){
      if(step===1){var output=el('output','0');output.dir='ltr';group.appendChild(output);}
      var button=el('button',step===1 ? '+' : '−');button.type='button';button.dataset.step=String(step);
      button.setAttribute('aria-label',(step===1 ? 'زيادة كمية ' : 'تقليل كمية ')+label);
      button.addEventListener('click',function(){onStep(step);});group.appendChild(button);
    });
    return group;
  }
  function setCounter(group, value, max) {
    group.querySelector('output').textContent=String(value);
    group.querySelector('[data-step="-1"]').disabled=value===0;
    group.querySelector('[data-step="1"]').disabled=value>=max;
    var row=group.closest('.extra-row,.menu-row');if(row) row.classList.toggle('is-selected',value>0);
  }
  function buildHospitality() {
    if(!document.getElementById('hospitality-packages')) return;
    document.getElementById('hospitality-title').textContent=catalog.hospitality.title;
    var target=document.getElementById('hospitality-packages');
    catalog.hospitality.packages.forEach(function(pack){
      var card=el('article',undefined,'hospitality-package'),heading=el('div',undefined,'hospitality-heading');
      card.dataset.hospitality=pack.id;
      var price=el('strong',undefined,'hospitality-price');
      price.append(el('span',String(pack.price),'hospitality-price-number'),el('span',' ريال للباقة','hospitality-price-unit'));
      heading.append(el('h3',pack.name),price);card.appendChild(heading);
      var details=el('details',undefined,'hospitality-details'),summary=el('summary','تفاصيل الباقة'),list=el('ul',undefined,'contents-list');
      pack.contents.forEach(function(item){list.appendChild(el('li',item));});
      details.appendChild(summary);
      if(pack.description) details.appendChild(el('p',pack.description,'section-note'));
      details.appendChild(list);
      if(pack.note) details.appendChild(el('p',pack.note,'usage-note'));
      card.appendChild(details);
      var row=el('div',undefined,'hospitality-quantity');row.appendChild(el('span','عدد الباقات'));
      var group=counter(pack.name,function(step){
        var quantities=selection().hospitality;
        quantities[pack.id]=Math.max(0,Math.min(99,(quantities[pack.id] || 0)+step));
        renderEditor();
      });
      row.appendChild(group);card.appendChild(row);target.appendChild(card);
      hospitalityRows.push({id:pack.id,card:card,group:group});
    });
  }
  function buildMenu() {
    var target=document.getElementById('guest-menu');
    if(!target) return;
    Object.keys(catalog.menu).forEach(function(category,index){
      var details=el('details',undefined,'menu-category'), summary=el('summary'), list=el('div',undefined,'menu-list');
      summary.append(el('span',category),el('span','', 'menu-category-count'));
      details.name='guest-menu-category';
      details.dataset.category=category;
      details.addEventListener('toggle',function(){
        if(details.open) target.querySelectorAll('.menu-category').forEach(function(other){if(other!==details)other.open=false;});
        if(details.open) requestAnimationFrame(function(){
          if(!dialog.open || !details.open) return;
          var body=dialog.querySelector('.dialog-body'),rect=summary.getBoundingClientRect(),bounds=body.getBoundingClientRect();
          if(rect.top<bounds.top || rect.bottom>bounds.bottom) body.scrollTop+=rect.top-bounds.top;
        });
      });
      details.append(summary,list);target.appendChild(details);
      catalog.menu[category].forEach(function(item,itemIndex){
        var keys=(item.bbq ? ['لحم','دجاج'] : ['']).map(function(type){
          var key=item.name+(type ? ' — '+type : '');
          menuCatalog[key]={name:key,price:item.price,cheesePrice:item.cheesePrice || 0,group:category};return key;
        });
        var row=el('article',undefined,'menu-row'), copy=el('div',undefined,'extra-copy');
        row.dataset.menuName=item.name;copy.appendChild(el('h3',item.name));
        if(item.desc) copy.appendChild(el('p',item.desc,'extra-note'));
        copy.appendChild(el('p',item.price+' ريال','extra-price'));row.appendChild(copy);
        var select=null, checkbox=null;
        if(item.bbq){
          var label=el('label','نوع البوكس','menu-option');select=el('select');
          select.id='bbq-'+index+'-'+itemIndex;label.htmlFor=select.id;
          keys.forEach(function(key,i){select.add(new Option(i===0 ? 'لحم' : 'دجاج',key));});
          label.appendChild(select);row.appendChild(label);
          select.addEventListener('change',renderEditor);
        }
        var keyFor=function(){return select ? select.value : keys[0];};
        var group=counter(item.name,function(step){
          var focused=group.contains(document.activeElement) ? document.activeElement : null;
          var menu=selection().menu, key=keyFor(), current=menu[key] || {qty:0,cheese:false};
          var next=Math.max(0,Math.min(99,current.qty+step));
          if(next) menu[key]={qty:next,cheese:current.cheese};else delete menu[key];
          renderEditor();
          // At zero (or the maximum), keep keyboard users on an enabled quantity control.
          if(focused && focused.disabled) group.querySelector('button:not(:disabled)').focus({preventScroll:true});
        });row.appendChild(group);
        if(item.cheesePrice){
          var extra=el('label',undefined,'menu-cheese');checkbox=el('input');checkbox.type='checkbox';
          checkbox.addEventListener('change',function(){
            if(selection().menu[keyFor()]) selection().menu[keyFor()].cheese=checkbox.checked;
            renderEditor();
          });
          extra.append(checkbox,el('span','إضافة جبنة · '+item.cheesePrice+' ريال لكل قطعة'));row.appendChild(extra);
        }
        list.appendChild(row);menuRows.push({row:row,group:group,keyFor:keyFor,select:select,keys:keys,checkbox:checkbox});
      });
    });
  }
  function menuLines(data) {
    data=data || state;
    return Object.keys(menuCatalog).filter(function(key){return data.menu[key] && data.menu[key].qty;}).map(function(key){
      var item=data.menu[key],product=menuCatalog[key];
      return {id:key,group:product.group,name:product.name,qty:item.qty,price:(product.price+(item.cheese ? product.cheesePrice : 0))*item.qty,
        details:item.cheese ? ['إضافة جبنة × '+item.qty+' = '+(item.qty*product.cheesePrice)+' ريال'] : []};
    });
  }
  function waterSelection(data) {return (data || state).water || {adults:0,children:0,packages:0};}
  function incompleteWater(data) {var water=(data || state).water;return !!water && water.packages>0 && water.adults+water.children!==catalog.water.size*(water.packages || 0);}
  function resortLines(data) {
    data=data || state;
    var lines=[];
    if(data.water && data.water.packages>0) lines.push({id:'water',group:'water',name:catalog.water.name,qty:data.water.packages || 0,price:incompleteWater(data) ? 0 : catalog.water.price*(data.water.packages || 0),
      pending:incompleteWater(data),details:['للكبار: '+data.water.adults,'للأطفال: '+data.water.children]});
    if(data.games){var pack=catalog.games.packages[data.games];lines.push({id:'games',group:'games',name:pack.name,price:pack.price,details:[]});}
    catalog.hospitality.packages.forEach(function(pack){
      var qty=data.hospitality[pack.id] || 0;
      if(qty) lines.push({id:'hospitality:'+pack.id,group:'hospitality',name:pack.name,qty:qty,price:pack.price*qty,details:[]});
    });
    extras.forEach(function(item){
      var qty=data.quantities[item.id] || 0;
      if(qty) lines.push({id:item.id,group:'extras',name:item.name,qty:qty,price:item.price*qty,details:[]});
    });return lines;
  }
  function groupTitle(key) {
    if(catalog[key]) return catalog[key].title;
    return key==='extras' ? document.getElementById('extras-title').textContent : key;
  }
  function groups(lines) {
    var grouped=[];
    lines.forEach(function(item){
      var group=grouped.find(function(group){return group.key===item.group;});
      if(!group){group={key:item.group,title:groupTitle(item.group),items:[]};grouped.push(group);}
      group.items.push(item);
    });return grouped;
  }
  function sum(lines) {return lines.reduce(function(total,item){return total+item.price;},0);}
  function itemLabel(item) {return item.name+(item.qty ? ' × '+item.qty : '');}
  function renderSummary(target, lines, remove) {
    target.replaceChildren();target.hidden=!lines.length;
    groups(lines).forEach(function(group){
      var section=el('li',undefined,'order-group'), heading=el('div',undefined,'order-group-heading'), list=el('ul',undefined,'order-group-items');
      section.dataset.group=group.key;section.dataset.tone=target.id==='restaurant-items' ? 'restaurant' : group.key;
      var pending=group.items.some(function(item){return item.pending;});
      heading.append(el('h4',group.title),el('strong',pending ? 'اختيار غير مكتمل' : sum(group.items)+' ريال'));
      section.append(heading,list);target.appendChild(section);
      group.items.forEach(function(item){
        var row=el('li'), copy=el('div',undefined,'order-item-copy');copy.appendChild(el('strong',itemLabel(item)));
        item.details.forEach(function(text){copy.appendChild(el('span',text));});
        if(item.pending) copy.appendChild(el('span','أكمل اختيار '+catalog.water.size*item.qty+' ألعاب أو احذف الباقة.','pending-copy'));
        var actions=el('div',undefined,'order-item-actions');
        if(!item.pending) actions.appendChild(el('bdi',item.price+' ريال'));
        var button=el('button','حذف','remove-item');button.type='button';button.setAttribute('aria-label','حذف '+item.name);
        button.addEventListener('click',function(){
          var index=Array.from(target.querySelectorAll('button')).indexOf(button);
          remove(item.id);
          var buttons=target.querySelectorAll('button'),next=buttons[Math.min(index,buttons.length-1)];
          if(next) next.focus();else document.getElementById((target.id==='restaurant-items' ? 'restaurant' : item.group)+'-card').focus();
        });
        actions.appendChild(button);row.append(copy,actions);list.appendChild(row);
      });
    });
    if(directService&&(target.id==='restaurant-items')===(directService==='restaurant')){
      removedLines(directService).forEach(function(record){
        target.hidden=false;
        var row=el('li',undefined,'request-recovery'),label=el('span',record.line.name),button=el('button','+ إضافة من جديد','restore-item');
        button.type='button';button.setAttribute('aria-label','إضافة '+record.line.name);button.dataset.restoreItem=record.line.id;
        button.onclick=function(){restoreLine(record.line.id);};row.append(label,button);target.append(row);
      });
    }
  }
  function renderMenuControls() {
    var data=selection();
    menuRows.forEach(function(item){
      var selected=data.menu[item.keyFor()], qty=selected ? selected.qty : 0;
      setCounter(item.group,qty,99);
      if(item.checkbox){item.checkbox.checked=!!(selected && selected.cheese);item.checkbox.disabled=!qty;}
    });
    var lines=menuLines(data);
    document.querySelectorAll('.menu-category').forEach(function(category){
      var selected=lines.filter(function(line){return line.group===category.dataset.category;});
      category.classList.toggle('is-selected',!!selected.length);
      category.querySelector('.menu-category-count').textContent=selected.length ? '✓ '+sum(selected)+' ريال' : '';
    });
  }
  function renderMenu() {
    if(!restaurantForm) return;
    var lines=menuLines();document.getElementById('restaurant-summary').hidden=!lines.length;
    renderSummary(document.getElementById('restaurant-items'),lines,function(id){delete state.menu[id];renderOrders();});
    document.getElementById('restaurant-count').textContent='عدد الأصناف: '+lines.length;
    document.getElementById('restaurant-total').textContent=String(sum(lines));
    restaurantForm.querySelector('.send-order').disabled=!lines.length;
    updateCard('restaurant',lines);
  }
  function renderServiceControls() {
    var data=selection(),water=waterSelection(data), total=water.adults+water.children,required=catalog.water.size*(water.packages || 0);
    document.getElementById('water-packages-count').textContent=String(water.packages || 0);
    document.getElementById('water-offer').textContent=water.packages>1?'إجمالي الباقات: '+required+' ألعاب بـ'+catalog.water.price*water.packages+' ريال':'باقة '+catalog.water.size+' ألعاب بـ'+catalog.water.price+' ريال';
    document.querySelectorAll('[data-water-packages]').forEach(function(button){button.disabled=Number(button.dataset.step)<0 ? (water.packages || 0)<=0 : (water.packages || 0)>=20;});
    ['adults','children'].forEach(function(key){setCounter(document.getElementById('water-'+key).parentNode,water[key],water[key]+required-total);});
    document.getElementById('water-service').classList.toggle('is-complete',water.packages>0&&total===required);
    document.getElementById('water-count').textContent=!water.packages ? 'اختر عدد الباقات أولًا' : total===required ? '✓ اكتمل اختيار الألعاب' : 'اخترت '+total+' من '+required;
    document.querySelectorAll('[name="games-package"]').forEach(function(input){
      input.checked=input.value===data.games;
      input.closest('label').classList.toggle('is-selected',!!data.games && input.checked);
    });
    document.getElementById('games-status').textContent=data.games ? 'تم اختيار الباقة' : '';
  }
  function updateShortcut() {
    if(independentActive){orderSummary.hidden=true;shortcut.hidden=true;document.body.classList.remove('has-order-shortcut');return;}
    var hasOrders=!!(resortLines().length || menuLines().length);
    orderSummary.hidden=!hasOrders;
    var rect=orderSummary.getBoundingClientRect(),visible=rect.top<innerHeight-110 && rect.bottom>60;
    shortcut.hidden=!hasOrders || visible || dialog.open;
    document.body.classList.toggle('has-order-shortcut',hasOrders);
  }
  function renderResort() {
    var lines=resortLines();
    renderSummary(document.getElementById('order-items'),lines,function(id){
      if(id.startsWith('hospitality:')) delete state.hospitality[id.slice(12)];else if(id==='water') state.water=null;else if(id==='games') state[id]='';else state.quantities[id]=0;
      renderOrders();
    });
    document.getElementById('order-count').textContent=lines.length ? 'عدد الاختيارات: '+lines.length : '';
    document.getElementById('order-total').textContent=String(sum(lines));
    document.getElementById('resort-summary').hidden=!lines.length;
    form.querySelector('.send-order').disabled=!lines.length || incompleteWater();
    var warning=document.getElementById('order-warning');warning.hidden=!incompleteWater();
    warning.textContent=incompleteWater() ? 'أكمل اختيار '+catalog.water.size*(waterSelection().packages || 0)+' ألعاب مائية أو احذف الباقة قبل متابعة الطلب.' : '';
    ['water','games','hospitality','extras'].forEach(function(key){updateCard(key,lines.filter(function(line){return line.group===key;}));});
  }
  function submit(event, restaurant) {
    event.preventDefault();var target=restaurant ? restaurantForm : form;
    var lines=restaurant ? menuLines() : resortLines();
    if(!lines.length || (!restaurant && incompleteWater())){window.FD_ANALYTICS?.orderIssue?.(directService || (restaurant?'restaurant':activeService),isChalet?'chalet':'resort','incomplete_selection');return;}
    if(!target.reportValidity())return;
    if(!state.name.trim() || (!isChalet && !Object.prototype.hasOwnProperty.call(cabins,state.cabin))){window.FD_ANALYTICS?.orderIssue?.(directService || (restaurant?'restaurant':activeService),isChalet?'chalet':'resort','invalid_fields');return;}
    var message;
    if(directService){
      message=window.FD_GUEST_ORDER_MESSAGE.build({service:directService,items:lines,water:directService==='water'?waterSelection(state):null},{venue:isChalet?'chalet':'resort',name:state.name,cabin:state.cabin,number:cabins[state.cabin],notes:restaurant?state.restaurantNotes:state.notes});
    } else if(restaurant){
      message=catalog.menuMessage.build(catalog.menu,function(key){
        var item=state.menu[key];
        return item ? {qty:item.qty,cheeseQty:item.cheese ? item.qty : 0} : null;
      },{name:state.name,cabin:state.cabin,number:cabins[state.cabin],notes:state.restaurantNotes});
      if(!message) return;
    } else {
      var parts=['السلام عليكم، أرغب في طلب الخدمات التالية:', '', 'الاسم: '+state.name.trim()];
      if(isChalet) parts.push('المكان: شاليه يوم العائلة');
      else parts.push('اسم الكوخ: '+state.cabin,'رقم الكوخ: '+cabins[state.cabin]);
      parts.push('','الطلبات:');
      groups(lines).forEach(function(group){
        parts.push('',group.title+':');
        group.items.forEach(function(item){parts.push(item.name+' × '+(item.qty || 1)+' = '+item.price+' ريال');parts=parts.concat(item.details);});
      });
      parts.push('','إجمالي الطلب: '+sum(lines)+' ريال');
      if(state.notes.trim()) parts.push('','ملاحظات: '+state.notes.trim());
      message=parts.join('\n');
    }

    // Prepare a draft only. Opening WhatsApp does not send or confirm the order.
    var trackingServices=directService?[directService]:restaurant?['restaurant']:[...new Set(lines.map(function(line){return line.group;}))];
    trackingServices.forEach(function(service){window.FD_ANALYTICS?.orderOpen(service,isChalet?'chalet':'resort');});
    window.open('https://wa.me/'+(directService ? orderCopy[directService].phone : restaurant ? '966537006531' : '966556156693')+'?text='+encodeURIComponent(message),'_blank','noopener,noreferrer');
    resetOrderDetails();
    return true;
  }

  function renderOrders(){renderResort();renderMenu();updateShortcut();}
  function updateCard(key, lines) {
    var card=document.getElementById(key+'-card');
    if(!card) return;
    var status=card.querySelector('.tile-selection');
    var pending=lines.some(function(line){return line.pending;});
    card.classList.toggle('is-selected',!!lines.length && !pending);
    card.classList.toggle('is-pending',pending);
    card.querySelector('.tile-default').hidden=!!lines.length;
    status.hidden=!lines.length;
    card.setAttribute('aria-describedby',key+(lines.length ? '-selection' : '-default'));
    status.replaceChildren();
    if(pending) status.textContent='أكمل اختيار الألعاب';
    else if(lines.length) status.append(document.createTextNode('✓ تمت الإضافة · '),el('bdi',sum(lines)+' ريال'));
    card.querySelector('.tile-action').textContent=lines.length ? 'تعديل الطلب ←' : key==='restaurant'?'عرض المنيو ←':'عرض التفاصيل ←';
  }
  function serviceLines(key,data){
    return key==='restaurant' ? menuLines(data) : resortLines(data).filter(function(line){return line.group===key;});
  }
  function renderEditor(){
    renderMenuControls();renderServiceControls();
    hospitalityRows.forEach(function(item){
      var qty=selection().hospitality[item.id] || 0;
      setCounter(item.group,qty,99);item.card.classList.toggle('is-selected',qty>0);
    });
    extras.forEach(function(item){setCounter(item.row.querySelector('.quantity'),selection().quantities[item.id] || 0,99);});
    if(!activeService) return;
    var lines=serviceLines(activeService,draft),previous=serviceLines(activeService,state);
    lines.forEach(function(line){if(state.removed)delete state.removed[line.id];});
    var pending=lines.some(function(line){return line.pending;});
    // Show the selected water-package price immediately, but commit only complete distributions.
    document.querySelector('.dialog-total>span').textContent=activeService==='water'?'إجمالي الباقات':'إجمالي الاختيار';
    document.getElementById('dialog-total').textContent=String(activeService==='water' ? catalog.water.price*(waterSelection(draft).packages || 0) : sum(lines));
    applyButton.disabled=pending || (!lines.length && !previous.length);
    applyButton.textContent=previous.length ? (lines.length ? 'حفظ التعديل' : 'حذف من الطلب') : 'إضافة للطلب';
    if(independentActive){applyButton.textContent=independentCopy[activeService].orderLabel;applyButton.disabled=pending||!lines.length;}
    if(directService){
      renderSummary(document.getElementById(directService==='restaurant'?'restaurant-items':'order-items'),lines,removeLine);
    }
    var status=document.getElementById('dialog-status');
    status.textContent=pending ? 'أكمل اختيار '+catalog.water.size*(waterSelection(draft).packages || 0)+' ألعاب لإضافة الباقة.' : '';
  }
  function openEditor(key){
    if(dialog.open) return;
    serviceLocation(key);
    activeService=key;draft=JSON.parse(JSON.stringify(state));
    if(key==='water' && !draft.water) draft.water=waterSelection(draft);
    dialogTrigger=document.getElementById(key+'-card');
    document.getElementById('service-dialog-title').textContent=document.getElementById(key+'-title').textContent;
    dialog.dataset.tone=key;
    document.querySelectorAll('.service-panel').forEach(function(panel){panel.hidden=panel.id!==key+'-service';});
    document.querySelectorAll('.menu-category').forEach(function(category){category.open=false;});
    menuRows.forEach(function(item){if(item.select)item.select.value=item.keys.find(function(key){return draft.menu[key];}) || item.keys[0];});
    renderEditor();document.body.classList.add('dialog-open');dialog.showModal();
    dialog.querySelector('.dialog-body').scrollTop=0;
    document.getElementById('service-dialog-title').focus({preventScroll:true});
    updateShortcut();
  }
  function commitDraft(){
    if(!draft||!activeService)return;
    var key=activeService==='restaurant'?'menu':activeService==='extras'?'quantities':activeService;
    state[key]=draft[key];
  }
  function removeLine(id){
    var data=draft||state,line=activeService&&serviceLines(activeService,data).find(function(item){return item.id===id;});
    if(line){
      var field=menuCatalog[id]?'menu':id==='water'?'water':id==='games'?'games':id.startsWith('hospitality:')?'hospitality':'quantities';
      var key=field==='hospitality'?id.slice(12):id,value=field==='water'||field==='games'?data[field]:data[field][key];
      (state.removed||(state.removed={}))[id]=JSON.parse(JSON.stringify({service:activeService,line:line,field:field,key:key,value:value}));
    }
    function remove(data){
      if(menuCatalog[id])delete data.menu[id];
      else if(id==='water')data.water=null;
      else if(id==='games')data.games='';
      else if(id.startsWith('hospitality:'))delete data.hospitality[id.slice(12)];
      else delete data.quantities[id];
    }
    remove(state);if(draft)remove(draft);renderOrders();renderEditor();
  }
  function removedLines(service){return Object.values(state.removed||{}).filter(function(record){return record.service===service;});}
  function restoreLine(id){
    var record=state.removed&&state.removed[id];if(!record||record.service!==activeService)return;
    [state,draft].filter(Boolean).forEach(function(data){
      var value=JSON.parse(JSON.stringify(record.value));
      if(record.field==='water'||record.field==='games')data[record.field]=value;else data[record.field][record.key]=value;
    });
    delete state.removed[id];renderOrders();renderEditor();
  }
  function closeEditor({commit=false}={}){
    commitDraft();renderOrders();
    serviceLocation('');
    dialog.close();draft=null;activeService='';document.body.classList.remove('dialog-open');
    if(independentActive)document.dispatchEvent(new Event('fd:guest-selection-closed'));
    if(dialogTrigger) dialogTrigger.focus({preventScroll:true});
    updateShortcut();
  }
  function setupDialogs(){
    document.querySelectorAll('[data-service]').forEach(function(card){
      card.disabled=false;card.addEventListener('click',function(){openEditor(card.dataset.service);});
    });
    dialog.querySelectorAll('.dialog-close,.dialog-cancel').forEach(function(button){button.addEventListener('click',closeEditor);});
    dialog.addEventListener('cancel',function(event){event.preventDefault();closeEditor();});
    dialog.addEventListener('keydown',function(event){
      if(event.key!=='Tab') return;
      var controls=Array.from(dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex="0"]')).filter(function(node){return node.getClientRects().length;});
      var first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey && (document.activeElement===first || document.activeElement.id==='service-dialog-title')){event.preventDefault();last.focus();}
      else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first.focus();}
    });
    dialog.addEventListener('click',function(event){
      var rect=dialog.getBoundingClientRect();
      if(event.target===dialog && (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom))closeEditor();
    });
    applyButton.addEventListener('click',function(){
      if(applyButton.disabled || !draft) return;
      var key=activeService==='restaurant' ? 'menu' : activeService==='extras' ? 'quantities' : activeService;
      state[key]=draft[key];
      renderOrders();closeEditor({commit:true});
    });
    function openLinkedService(){
      if(redirectCinema())return;
      var path=location.pathname.replace(/index\.html$/,''),linked=independentRequests?path.match(/^\/(?:chalet\/)?guest-services\/(restaurant|hospitality|extras|water|games)\/?$/):null;
      var key=location.hash.slice(1).replace(/-service$/,'') || (linked?linked[1]:path==='/guest-services/restaurant/'?'restaurant':'');
      if(document.getElementById(key+'-card')){
        if(dialog.open&&activeService!==key)closeEditor();
        openEditor(key);
      }else if(dialog.open)closeEditor();
    }
    function navigateLinkedService(){
      // The standalone invoice owns its Back/edit transition; do not erase its active selection first.
      if(independentActive && document.getElementById('service-request-dialog').open)return;
      openLinkedService();
    }
    window.addEventListener('hashchange',navigateLinkedService);window.addEventListener('popstate',navigateLinkedService);openLinkedService();
  }
  function hydrateServices() {
    ['water','games'].forEach(function(key){
      var section=document.getElementById(key+'-service'), data=catalog[key];
      if(!section) return;
      document.getElementById(key+'-title').textContent=data.title;
      var notes=section.querySelector('.usage-note');if(notes) notes.textContent=data.notes.join(' ');
      var contents=section.querySelector('.contents-list');
      if(contents){contents.replaceChildren();data.contents.forEach(function(text){contents.appendChild(el('li',text));});section.querySelector('.contents-title').textContent=data.contentsTitle;}
    });
    var hours=document.getElementById('restaurant-hours');
    if(hours) hours.textContent=catalog.restaurantHours;
    document.querySelector('#water-service .water-intro').textContent=catalog.water.intro;
    document.querySelector('#water-service .section-note:not(.water-intro)').textContent='وزّع الألعاب بين الكبار والأطفال';
    document.querySelector('#games-service .games-intro').textContent=catalog.games.intro;
    document.querySelector('#games-service .contents-title').textContent=isChalet ? 'الألعاب المشمولة في الباقة' : 'الألعاب المشمولة في الباقتين';
    var packages=document.querySelector('.game-options');
    packages.querySelector('legend').textContent=isChalet ? 'باقة الألعاب' : 'اختر باقة الألعاب';
    gameOptions.forEach(function(key){
      var label=el('label'),input=el('input'),copy=el('span');input.type='radio';input.name='games-package';input.value=key;
      var pack=catalog.games.packages[key];copy.appendChild(el('span',pack.name));copy.appendChild(el('small',key==='box' ? 'يشمل الألعاب الموضّحة أدناه' : pack.description));copy.appendChild(el('strong',pack.price+' ريال'));
      label.append(input,copy);packages.appendChild(label);
    });
  }
  hydrateServices();buildHospitality();buildMenu();
  document.querySelectorAll('.customer-fields').forEach(customerFields);
  document.querySelectorAll('[data-water]').forEach(function(button){button.addEventListener('click',function(){
    var data=selection(),water=waterSelection(data),key=button.dataset.water,step=Number(button.dataset.step),total=water.adults+water.children;
    if(step===1 && total<catalog.water.size*(water.packages || 0) || step===-1 && water[key]>0) water[key]+=step;
    data.water=water;
    renderEditor();
  });});
  document.querySelectorAll('[data-water-packages]').forEach(function(button){button.addEventListener('click',function(){
    var data=selection(),water=waterSelection(data),next=Math.max(0,Math.min(20,(water.packages || 0)+Number(button.dataset.step)));
    if(next===water.packages)return;
    water.packages=next;
    var max=catalog.water.size*next,total=water.adults+water.children;
    if(total>max){water.adults=0;water.children=0;}
    data.water=next?water:null;renderEditor();
  });});
  document.querySelectorAll('[name="games-package"]').forEach(function(input){input.addEventListener('change',function(){selection().games=input.value;renderEditor();});});
  extras.forEach(function(item){item.row.querySelectorAll('[data-step]').forEach(function(button){button.addEventListener('click',function(){
    var quantities=selection().quantities;
    quantities[item.id]=Math.max(0,Math.min(99,(quantities[item.id] || 0)+Number(button.dataset.step)));
    renderEditor();
  });});});
  shortcut.addEventListener('click',function(){
    // Focus first, then jump synchronously: no smooth-scroll/focus race on phones.
    orderSummary.focus({preventScroll:true});
    window.scrollTo(0,Math.max(0,scrollY+orderSummary.getBoundingClientRect().top-14));
    orderSummary.classList.remove('order-highlight');void orderSummary.offsetWidth;orderSummary.classList.add('order-highlight');
    updateShortcut();
  });
  new IntersectionObserver(updateShortcut,{rootMargin:'-60px 0px -110px 0px'}).observe(orderSummary);
  window.addEventListener('resize',updateShortcut);
  form.addEventListener('submit',function(event){submit(event,false);});
  if(restaurantForm) restaurantForm.addEventListener('submit',function(event){submit(event,true);});
  renderOrders();renderEditor();setupDialogs();
  window.FD_ORDER_PRIVACY.register(resetOrderDetails);
  if(independentRequests){
    window.FD_ORDER_VISIT?.register(isChalet?'portal:chalet-selection':'portal:guest-selection',()=>{commitDraft();return JSON.parse(JSON.stringify(state));},saved=>{if(!saved)return;state=JSON.parse(JSON.stringify(saved));draft=activeService?JSON.parse(JSON.stringify(state)):null;renderOrders();renderEditor();});
    var selectionScroll=0;
    window.FD_GUEST_INDEPENDENT_ORDER={
      venue:isChalet?'chalet':'resort',
      cabins:isChalet?{}:Object.assign({},cabins),
      activate:function(copy){independentCopy=copy;independentActive=true;document.body.classList.add('guest-independent-orders');renderOrders();renderEditor();},
      snapshot:function(){
        if(!activeService || !draft)return null;
        var items=serviceLines(activeService,draft);if(!items.length || items.some(function(item){return item.pending;}))return null;
        return JSON.parse(JSON.stringify({service:activeService,title:document.getElementById(activeService+'-title').textContent,items:items,water:activeService==='water'?waterSelection(draft):null}));
      },
      pause:function(){selectionScroll=dialog.querySelector('.dialog-body').scrollTop;dialog.close();},
      resume:function(){renderEditor();document.body.classList.add('dialog-open');dialog.showModal();dialog.querySelector('.dialog-body').scrollTop=selectionScroll;applyButton.focus({preventScroll:true});},
      remove:removeLine,
      removed:removedLines,
      restore:restoreLine,
      reset:resetOrderDetails,
      finish:function({discard=false}={}){
        if(discard&&activeService){removedLines(activeService).forEach(function(record){delete state.removed[record.line.id];});var key=activeService==='restaurant'?'menu':activeService==='extras'?'quantities':activeService;state[key]=key==='games'?'':key==='water'?null:{};if(draft)draft[key]=state[key];}
        closeEditor();
      }
    };
    document.dispatchEvent(new Event('fd:guest-requests-ready'));
  }
  if(directService){
    var directForm=document.getElementById(directService==='restaurant'?'restaurant-order':'extras-order');
    directForm.querySelector('.confirmation-note').textContent=orderCopy[directService].followup;
  }
  if(directService) window.FD_RESORT_DIRECT_ORDER={
    getTitle:function(){return orderCopy[directService].title;},
    exportDraft:function(){commitDraft();return JSON.parse(JSON.stringify(state));},
    restoreDraft:function(saved){
      state=JSON.parse(JSON.stringify(saved));draft=JSON.parse(JSON.stringify(state));
      document.querySelectorAll('[data-field]').forEach(function(field){var key=field.dataset.field;field.value=key==='notes'?state[field.closest('.customer-fields').dataset.scope==='restaurant'?'restaurantNotes':'notes']:state[key];});
      renderOrders();renderEditor();
    },
    formId:directService==='restaurant' ? 'restaurant-order' : 'extras-order',
    canSubmit:function(){
      if(activeService!==directService || !draft) return false;
      var lines=serviceLines(directService,draft);
      return !!lines.length && !lines.some(function(line){return line.pending;});
    },
    submit:function(event){
      event.preventDefault();
      if(!this.canSubmit()){window.FD_ANALYTICS?.orderIssue?.(directService,isChalet?'chalet':'resort','incomplete_selection');return false;}
      var target=directService==='restaurant' ? restaurantForm : form;
      if(!target.reportValidity())return false;
      if(!state.name.trim() || (!isChalet&&!Object.prototype.hasOwnProperty.call(cabins,state.cabin))){window.FD_ANALYTICS?.orderIssue?.(directService,isChalet?'chalet':'resort','invalid_fields');return false;}
      var key=directService==='restaurant' ? 'menu' : directService==='extras' ? 'quantities' : directService;
      state[key]=draft[key];
      return submit(event,directService==='restaurant');
    }
  };
})();
