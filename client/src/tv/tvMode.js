// TV mode turns on remote-control navigation, the larger layout and QR login.
// It is detected from the browser, and can be forced on at /tv or from the footer.
const STORAGE_KEY = 'tvMode';

const TV_BROWSER =
  /VIDAA|Hisense|SMART-?TV|HbbTV|Tizen|Web0S|WebOS|NetCast|BRAVIA|GoogleTV|Android ?TV|\bAFT[A-Z]|AQUOS|MiTV|Roku|CrKey/i;

export function isTvBrowser(userAgent) {
  // Some of these brands also make phones, which report "Mobile"
  return TV_BROWSER.test(userAgent) && !/Mobile/i.test(userAgent);
}

function readTvMode() {
  let saved = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage can be blocked; fall back to detection
  }
  if (saved) return saved === 'on';
  return isTvBrowser(navigator.userAgent);
}

// Fixed for the life of the page; switchTvMode reloads
export const isTv = readTvMode();

if (isTv) document.documentElement.classList.add('tv-mode');

export function switchTvMode(on, path = '/') {
  localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  window.location.replace(path);
}
