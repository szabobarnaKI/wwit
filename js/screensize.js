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

// Android model-code prefix (navigator.userAgentData model) -> native panel ppi and native short side in px
// (maker's spec sheet). CSS px per inch = cssShort * ppi / panelShort, which stays right under Samsung's
// screen-zoom and resolution settings because it uses the CSS width actually reported.
export const ANDROID_PPI = {
  'SM-S901': { ppi: 425, panelShort: 1080, name: 'Galaxy S22' },   // 6.1" 2340x1080, Samsung spec 425 ppi
};

export function androidLookup(model) {
  let best = null;
  for (const k of Object.keys(ANDROID_PPI)) if (model.startsWith(k) && (!best || k.length > best.length)) best = k;
  return best ? ANDROID_PPI[best] : null;
}

/** CSS px per mm for a table entry given the CSS screen size reported by the browser */
export function androidPxPerMm(entry, cssW, cssH) {
  return Math.min(cssW, cssH) * entry.ppi / entry.panelShort / MM_PER_IN;
}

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
  const hit = androidLookup(model);
  if (hit) return { pxPerMm: androidPxPerMm(hit, screen.width, screen.height), method: 'android_table',
    model: `${model} (${hit.name})`, accuracy: '+-2%' };
  return { pxPerMm: 160 / MM_PER_IN, method: 'android_nominal_160dpi', model, accuracy: '+-15% (model not in table)' };
}
