// Turns a scanned QR text or a typed ID into a participant ID.
// Accepts a plain ID, a URL with ?pid= / ?id= / ?user_id=, or JSON {"pid": ...}.
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.\-]{0,63}$/;

export function cleanId(s) {
  const t = String(s ?? '').trim();
  return ID_RE.test(t) ? t : null;
}

export function parseQrPayload(text) {
  const t = String(text ?? '').trim();
  if (t.startsWith('{')) {
    try {
      const o = JSON.parse(t);
      return cleanId(o.pid ?? o.id ?? o.user_id);
    } catch { return null; }
  }
  if (/^https?:\/\//i.test(t)) {
    try {
      const u = new URL(t);
      return cleanId(u.searchParams.get('pid') ?? u.searchParams.get('id') ?? u.searchParams.get('user_id'));
    } catch { return null; }
  }
  return cleanId(t);
}
