import zlib from 'zlib';

/**
 * Compacts redundant whitespace and gzip-compresses longer text (>120 chars)
 * to minimize memory/database footprint.
 */
export function compactAndCompressText(raw = '') {
  const compacted = raw.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (compacted.length <= 120) {
    return compacted;
  }
  const gz = zlib.gzipSync(Buffer.from(compacted, 'utf8'), { level: 9 }).toString('base64');
  const candidate = `gz:${gz}`;
  return candidate.length < compacted.length ? candidate : compacted;
}

export function decompressText(stored = '') {
  if (typeof stored !== 'string' || !stored.startsWith('gz:')) {
    return stored;
  }
  const buf = Buffer.from(stored.slice(3), 'base64');
  return zlib.gunzipSync(buf).toString('utf8');
}
