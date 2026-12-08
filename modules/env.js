// Where the Netlify functions live. On the web the app is served from the same site (relative URLs);
// inside the store apps (Capacitor) the app runs from the device, so it must call the public site.
export const SITE_URL = "https://cyberfort-app.netlify.app";

export function isNative() {
  try {
    return Boolean((window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) || location.protocol === "capacitor:");
  } catch {
    return false;
  }
}

export const API_BASE = isNative() ? SITE_URL : "";
export const fnUrl = (name) => `${API_BASE}/.netlify/functions/${name}`;
