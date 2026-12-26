/**
 * Requests explicit foreground location consent via the native LocationDisclosureModal
 * when running inside ZyperGo Customer WebView before calling navigator.geolocation.
 */
export function requestForegroundLocationConsent() {
  if (
    typeof window !== 'undefined' &&
    window.ReactNativeWebView &&
    window.ReactNativeWebView.postMessage
  ) {
    return new Promise((resolve) => {
      window.__onCustomerLocationDisclosureResult = (res) => {
        resolve(Boolean(res?.granted));
      };
      window.ReactNativeWebView.postMessage(
        JSON.stringify({ type: 'REQUEST_FOREGROUND_LOCATION' })
      );
    });
  }
  return Promise.resolve(true);
}
