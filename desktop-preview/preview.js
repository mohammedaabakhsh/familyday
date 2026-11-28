/* Opt-in, tab-scoped design review; uses the actual native routes and order lifecycle. */
export function mount() {
  const key='familyday.desktop-preview.v143';
  const names={resort:'منتجع يوم العائلة',chalet:'شاليه يوم العائلة',stay:'استراحة يوم العائلة'};
  const style=document.createElement('link');style.rel='stylesheet';style.href='/desktop-preview/layout.css?v=20261129-desktop-v143';document.head.append(style);
  const bar=document.createElement('aside');bar.className='desktop-review-bar';bar.setAttribute('aria-label','معاينة تصميم الكمبيوتر');
  bar.innerHTML='<strong>معاينة تصميم الكمبيوتر</strong><nav aria-label="الوجهات"><a href="/resort/" data-review-venue="resort" data-section-tab>المنتجع</a><a href="/chalet/" data-review-venue="chalet" data-section-tab>الشاليه</a><a href="/stay/" data-review-venue="stay" data-section-tab>الاستراحة</a><a href="/" data-review-venue="destinations" data-section-tab>الوجهات</a></nav><button type="button" data-review-exit>العودة للتصميم الحالي</button>';
  document.body.append(bar);
  bar.querySelector('[data-review-exit]').addEventListener('click',()=>{sessionStorage.removeItem(key);location.reload();});
  const render=()=>{
    document.body.dataset.desktopPreview='';
    const current=Object.keys(names).find(v=>document.body.classList.contains(v+'-scope'));
    const identity=document.querySelector('.header-identity');
    if(identity&&!identity.querySelector('.desktop-brand')){
      identity.replaceChildren();identity.removeAttribute('aria-hidden');
      const brand=document.createElement('span');brand.className='desktop-brand';
      const image=document.createElement('img');image.src='/site/brand/logo-original.png';image.alt='شعار يوم العائلة';image.width=52;image.height=52;
      const text=document.createElement('strong');text.textContent=names[current]||'يوم العائلة';brand.append(image,text);identity.append(brand);
    }
    bar.querySelectorAll('[data-review-venue]').forEach(a=>{if(a.dataset.reviewVenue===(current||'destinations'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  };
  window.FD_DESKTOP_PREVIEW={render};render();
}
