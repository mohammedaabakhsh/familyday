/* Count attempts to open order drafts; never collect form values or WhatsApp URLs. */
(function () {
  'use strict';
  if (window.FD_ANALYTICS) return;
  const measurementId = 'G-E7PE6EB6MX';
  const services = {
    resort: ['restaurant', 'hospitality', 'extras', 'water', 'games', 'coordination', 'seating', 'dining', 'cinema'],
    chalet: ['water', 'games'],
    stay: ['slide'],
  };
  const serviceNames = {restaurant:'المطعم',hospitality:'الضيافة',extras:'المستلزمات الإضافية',water:'الألعاب المائية',games:'الألعاب الترفيهية',coordination:'التنسيقات',seating:'الجلسات الخارجية',dining:'طاولات الطعام',cinema:'جلسة السينما',slide:'الزحليقة'};
  const venueNames = {resort:'منتجع يوم العائلة',chalet:'شاليه يوم العائلة',stay:'استراحة يوم العائلة'};
  const embedded = window.parent !== window;
  const enabled = ['familydaystay.com', 'www.familydaystay.com'].includes(location.hostname);
  let lastPath = '';
  // Classify public acquisition sources without forwarding arbitrary referrer URLs or query values.
  const sources = ['snapchat','instagram','tiktok','google','facebook','bing','youtube','x'];
  const media = ['paid_social','organic_social','social','cpc','referral','email'];
  const query = new URLSearchParams(location.search);
  const source = query.get('utm_source')?.toLowerCase();
  const medium = query.get('utm_medium')?.toLowerCase();
  const campaign = sources.includes(source) && media.includes(medium)
    ? {campaign_source: source, campaign_medium: medium} : {};
  let referrer = '';
  try {
    const url = new URL(document.referrer);
    const allowed = ['google.com','google.com.sa','bing.com','instagram.com','snapchat.com','tiktok.com','facebook.com','youtube.com','t.co','x.com'];
    if (url.protocol === 'https:' && allowed.some(host => url.hostname === host || url.hostname.endsWith('.' + host))) referrer = url.origin + '/';
  } catch (_) {}

  // Queries/fragments can contain customer data or the embedded order configuration.
  function pageLocation(path) {
    const url = new URL(path || location.pathname, location.origin);
    return url.origin === location.origin && Object.hasOwn(window.FD_ANALYTICS_PAGES || {}, url.pathname)
      ? location.origin + url.pathname : location.origin + '/';
  }
  function pageTitle(path) {
    const pathname = new URL(pageLocation(path)).pathname;
    return window.FD_ANALYTICS_PAGES?.[pathname] || 'يوم العائلة';
  }
  function send(eventName, parameters) {
    try {
      if (!enabled || embedded) return false;
      const safeParameters = {
        send_to: measurementId,
        page_location: pageLocation(),
        page_title: pageTitle(parameters?.page_location),
        page_referrer: referrer,
        ...parameters,
      };
      // Google tag's automatic context also needs global defaults, not just event options.
      window.gtag('set', {
        page_location: safeParameters.page_location,
        page_title: safeParameters.page_title,
        page_referrer: referrer,
      });
      window.gtag('event', eventName, safeParameters);
      return true;
    } catch (_) {
      // Analytics must never interrupt a request, including when blocked by the browser.
      return false;
    }
  }
  function pageView(path) {
    try {
      if (!enabled || embedded) return false;
      const url = pageLocation(path);
      if (url === lastPath) return false;
      const sent = send('page_view', { page_location: url });
      if (sent) lastPath = url;
      return sent;
    } catch (_) { return false; }
  }
  function orderOpen(service, venue) {
    try {
      if (!Object.hasOwn(services, venue) || !services[venue].includes(service)) return false;
      if (embedded) {
        // The same-origin parent records one event; the order iframe loads no Google tag.
        if (parent.location.origin !== location.origin) return false;
        return parent.FD_ANALYTICS?.orderOpen(service, venue) || false;
      }
      // Separate names work in the standard Events report without custom dimensions.
      return send('wa_' + venue + '_' + service, { service_type: service, venue_type: venue, service_name: serviceNames[service], venue_name: venueNames[venue], transport_type: 'beacon' });
    } catch (_) { return false; }
  }
  window.FD_ANALYTICS = Object.freeze({ pageView, orderOpen });
  if (!enabled || embedded) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('set', {
    send_page_view: false,
    page_location: pageLocation(),
    page_title: pageTitle(),
    page_referrer: referrer,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    ...campaign,
  });
  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    send_page_view: false,
    page_location: pageLocation(),
    page_title: pageTitle(),
    page_referrer: referrer,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    ...campaign,
  });
  const script = document.createElement('script');
  script.id = 'familyday-google-tag';
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
  document.head.append(script);
  pageView();
})();
