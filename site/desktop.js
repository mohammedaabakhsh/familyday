/* Compatibility export for older cached documents; the original layout is restored. */
export function syncDesktopLayout() {
  document.body.removeAttribute('data-desktop-layout');
  document.body.removeAttribute('data-desktop-preview');
}
