(() => {
  const key='familyday.desktop-preview.v143';
  const pages={resort:['المنتجع','/resort/'],chalet:['الشاليه','/chalet/'],stay:['الاستراحة','/stay/'],cabins:['الأكواخ','/cabins/'],details:['التفاصيل','/chalet/details/'],services:['الخدمات','/services/']};
  const image=document.getElementById('design-image'),full=document.getElementById('full-image'),interactive=document.getElementById('interactive'),current=document.getElementById('current'),status=document.getElementById('image-status');
  function show(name){
    if(!Object.hasOwn(pages,name))name='resort';
    const [label,path]=pages[name];
    document.querySelectorAll('[data-page]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.page===name)));
    image.alt='التصميم الجديد لصفحة '+label+' على الكمبيوتر';full.href='images/'+name+'-v144.webp';image.src=full.href;interactive.href=path+'?v=desktop144';current.href=path;
    status.textContent='اضغط على الصورة لفتحها بالحجم الكامل';history.replaceState(null,'','#'+name);
  }
  document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.page)));
  interactive.addEventListener('click',e=>{try{sessionStorage.setItem(key,'1');}catch(_){e.preventDefault();status.textContent='تعذر فتح التصفح التفاعلي؛ يمكنك مراجعة صور التصميم من الأزرار أعلاه';}});
  current.addEventListener('click',()=>{try{sessionStorage.removeItem(key);}catch(_){}});
  image.addEventListener('error',()=>{status.textContent='تعذر تحميل الصورة، اختر الصفحة مرة أخرى لإعادة المحاولة';});
  show(location.hash.slice(1));
})();
