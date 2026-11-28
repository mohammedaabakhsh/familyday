/* The approved desktop header works without storage, review links or a reload. */
const desktop = matchMedia('(min-width:1000px)');
const identities = new WeakMap();
const serviceLayouts = new WeakMap();
const venueNames = { resort: 'منتجع يوم العائلة', chalet: 'شاليه يوم العائلة', stay: 'استراحة يوم العائلة' };

// Group the existing photo and details without changing content, handlers or form state.
function syncServiceLayouts(enabled) {
  for (const guide of document.querySelectorAll('#main .service-guide, #main .dining-guide')) {
    const saved = serviceLayouts.get(guide);
    if (!enabled) {
      if (saved) {
        for (const node of saved.original) guide.append(node);
        saved.layout.remove();serviceLayouts.delete(guide);
      }
      continue;
    }
    if (saved) continue;
    const photo = [...guide.children].find(node => node.matches('.service-main-photo, .package-gallery'));
    if (!photo) continue;
    const original = [...guide.childNodes];
    const following = [];
    for (let node = photo.nextSibling; node; node = node.nextSibling) {
      if (node.nodeType === 1 && node.matches('.coordination-help, .stay-service-help, .service-guide-help, .dining-guide-prices')) break;
      following.push(node);
    }
    if (!following.some(node => node.nodeType === 1)) continue;
    const layout = document.createElement('div');layout.className = 'desktop-service-layout';
    const content = document.createElement('div');content.className = 'desktop-service-content';
    guide.insertBefore(layout, photo);layout.append(photo, content);content.append(...following);
    serviceLayouts.set(guide, { original, layout });
  }
}

export function syncDesktopLayout() {
  const identity = document.querySelector('.header-identity');
  if (!desktop.matches) {
    syncServiceLayouts(false);
    document.body.removeAttribute('data-desktop-layout');
    const original = identity && identities.get(identity);
    if (original) {
      identity.replaceChildren(...original.children.map(node => node.cloneNode(true)));
      if (original.hidden === null) identity.removeAttribute('aria-hidden');
      else identity.setAttribute('aria-hidden', original.hidden);
      identities.delete(identity);
    }
    return;
  }
  document.body.setAttribute('data-desktop-layout', '');
  syncServiceLayouts(true);
  if (!identity) return;
  if (!identities.has(identity)) {
    identities.set(identity, { children: [...identity.childNodes].map(node => node.cloneNode(true)), hidden: identity.getAttribute('aria-hidden') });
  }
  if (identity.querySelector('.desktop-brand')) return;
  const venue = Object.keys(venueNames).find(name => document.body.classList.contains(name + '-scope'));
  const brand = document.createElement('span');
  brand.className = 'desktop-brand';
  const logo = document.createElement('img');
  logo.src = '/site/brand/logo-original.png';logo.alt = 'شعار يوم العائلة';logo.width = 52;logo.height = 52;
  const name = document.createElement('strong');name.textContent = venueNames[venue] || 'يوم العائلة';
  brand.append(logo, name);identity.replaceChildren(brand);identity.removeAttribute('aria-hidden');
}

if (desktop.addEventListener) desktop.addEventListener('change', syncDesktopLayout);
else desktop.addListener(syncDesktopLayout);
