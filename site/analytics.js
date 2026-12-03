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
  const embedded = window.parent !== window;
  const enabled = ['familydaystay.com', 'www.familydaystay.com'].includes(location.hostname);
  let lastPath = '';

  // Queries/fragments can contain customer data or the embedded order configuration.
  function pageLocation(path) {
    const url = new URL(path || location.pathname, location.origin);
    return url.origin === location.origin ? location.origin + url.pathname : location.origin + '/';
  }
  function send(eventName, parameters) {
    try {
      if (!enabled || embedded) return false;
      const safeParameters = {
        send_to: measurementId,
        page_location: pageLocation(),
        page_title: 'يوم العائلة',
        page_referrer: '',
        ...parameters,
      };
      // Google tag's automatic context also needs global defaults, not just event options.
      window.gtag('set', {
        page_location: safeParameters.page_location,
        page_title: 'يوم العائلة',
        page_referrer: '',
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
      return send('wa_' + venue + '_' + service, { service_type: service, venue_type: venue });
    } catch (_) { return false; }
  }
  window.FD_ANALYTICS = Object.freeze({ pageView, orderOpen });
  if (!enabled || embedded) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('set', {
    send_page_view: false,
    page_location: pageLocation(),
    page_title: 'يوم العائلة',
    page_referrer: '',
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    send_page_view: false,
    page_location: pageLocation(),
    page_title: 'يوم العائلة',
    page_referrer: '',
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement('script');
  script.id = 'familyday-google-tag';
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
  document.head.append(script);
  pageView();
})();
