// Physical screen scale without a user calibration step.
// iPhone: CSS screen size + devicePixelRatio identify the display (table below; physical ppi from
// Apple's published specs divided by the CSS-to-panel scale). Android: Chrome's User-Agent Client
// Hints give the model, looked up in ANDROID_PPI; otherwise Android's nominal 160 CSS px per inch.

const MM_PER_IN = 25.4;

// key "shortSide x longSide @ dpr" (CSS px) -> CSS px per inch
export const IPHONE_CSS_PPI = {
  '320x568@2': 163,      // iPhone 5/5s/SE (1st gen): 326 ppi / 2
  '375x667@2': 163,      // iPhone 6/6s/7/8/SE (2nd, 3rd gen)
  '414x736@3': 153.7,    // 6/7/8 Plus: 1080 px panel at 401 ppi spans 414 CSS px
  '375x812@3': 159,      // X/XS/11 Pro (152.7) and 12/13 mini (165.3) share this size: midpoint, +-4 %
  '414x896@2': 163,      // XR, 11
  '414x896@3': 152.7,    // XS Max, 11 Pro Max: 458 ppi / 3
  '390x844@3': 153.3,    // 12, 12 Pro, 13, 13 Pro, 14, 16e: 460 ppi / 3
  '428x926@3': 152.7,    // 12/13 Pro Max, 14 Plus: 458 ppi / 3
  '393x852@3': 153.3,    // 14 Pro, 15, 15 Pro, 16
  '430x932@3': 153.3,    // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  '402x874@3': 153.3,    // 16 Pro, 17, 17 Pro
  '420x912@3': 153.3,    // iPhone Air
  '440x956@3': 153.3,    // 16 Pro Max, 17 Pro Max
};

// Android model code (navigator.userAgentData model) -> physical ppi and default dpr.
// CSS px per inch = ppi / dpr. Add the study phones here (from the maker's spec sheet).
export const ANDROID_PPI = {
  // 'SM-S911B': { ppi: 425 },   // example entry format
};

function isIOS() {
  return /iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1 && /Mobile/.test(navigator.userAgent));
}

export function iphoneKey(w, h, dpr) {
  return `${Math.min(w, h)}x${Math.max(w, h)}@${Math.round(dpr)}`;
}

/** @returns {Promise<{pxPerMm:number, method:string, model:string, accuracy:string}>} */
export async function detectScale() {
  const dpr = window.devicePixelRatio || 1;
  if (isIOS()) {
    const key = iphoneKey(screen.width, screen.height, dpr);
    const ppi = IPHONE_CSS_PPI[key];
    if (ppi) return { pxPerMm: ppi / MM_PER_IN, method: 'iphone_table', model: key,
      accuracy: key === '375x812@3' ? '+-4%' : '+-1%' };
    return { pxPerMm: (dpr >= 3 ? 153.3 : 163) / MM_PER_IN, method: 'iphone_default', model: key, accuracy: '+-8% (unknown size, maybe Display Zoom)' };
  }
  let model = '';
  try {
    const h = await navigator.userAgentData?.getHighEntropyValues?.(['model']);
    model = h?.model ?? '';
  } catch { /* not available */ }
  if (!model) model = (navigator.userAgent.match(/Android [^;]+; ([^)]+)\)/) || [])[1] ?? '';
  const hit = ANDROID_PPI[model];
  if (hit) {
    // CSS px per physical px is 1/dpr; physical px per inch = ppi
    return { pxPerMm: hit.ppi / dpr / MM_PER_IN, method: 'android_table', model, accuracy: '+-2%' };
  }
  return { pxPerMm: 160 / MM_PER_IN, method: 'android_nominal_160dpi', model, accuracy: '+-15% (model not in table)' };
}
