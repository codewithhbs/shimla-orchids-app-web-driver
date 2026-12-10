// Loads Google Maps JS once per key
let loading = null;
let loadedKey = null;

export function loadGoogleMaps(key) {
  if (!key) return Promise.reject(new Error('Web / JavaScript key not set'));
  if (window.google?.maps && loadedKey === key) return Promise.resolve(window.google.maps);
  if (loading && loadedKey === key) return loading;
  loadedKey = key;
  loading = new Promise((resolve, reject) => {
    const cb = `__gm_cb_${Date.now()}`;
    window[cb] = () => { resolve(window.google.maps); delete window[cb]; };
    window.gm_authFailure = () => reject(new Error('Google rejected this key (check restrictions / billing)'));
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=${cb}&loading=async`;
    s.async = true;
    s.onerror = () => { loading = null; reject(new Error('Could not load Google Maps')); };
    document.head.appendChild(s);
  });
  return loading;
}
