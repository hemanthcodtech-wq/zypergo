export const SUPPORT_EMAIL = 'zypergo2026@gmail.com';

/**
 * Opens the support email composer safely across browser, updated native APKs,
 * and older installed WebView APKs that don't intercept mailto: yet.
 */
export function openSupportEmail(subject = 'ZyperGo Support') {
  const encodedSubject = encodeURIComponent(subject);
  const inRnWebView = typeof window !== 'undefined' && Boolean(window.ReactNativeWebView);
  const hasNativeMailto = typeof window !== 'undefined' && Boolean(window.__ZYPERGO_NATIVE_MAILTO__);

  if (!inRnWebView || hasNativeMailto) {
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodedSubject}`;
    return;
  }

  window.location.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${SUPPORT_EMAIL}&su=${encodedSubject}`;
}
