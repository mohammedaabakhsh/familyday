/* The approved desktop header works without storage, review links or a reload. */
const desktop = matchMedia('(min-width:1000px)');
const identities = new WeakMap();
const venueNames = { resort: 'منتجع يوم العائلة', chalet: 'شاليه يوم العائلة', stay: 'استراحة يوم العائلة' };

export function syncDesktopLayout() {
  const identity = document.querySelector('.header-identity');
  if (!desktop.matches) {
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
