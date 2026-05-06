const UNITS = { s: 1000, m: 60000, h: 3600000, d: 86400000, w: 604800000 };

function parseDuration(str) {
  if (!str || typeof str !== 'string') return null;
  const regex = /(\d+)(w|d|h|m|s)/gi;
  let ms = 0, match;
  while ((match = regex.exec(str)) !== null) {
    ms += parseInt(match[1]) * (UNITS[match[2].toLowerCase()] || 0);
  }
  return ms > 0 ? ms : null;
}

function formatDuration(ms) {
  if (!ms) return '0s';
  const parts = [];
  const w = Math.floor(ms / UNITS.w); if (w) { parts.push(`${w}w`); ms -= w * UNITS.w; }
  const d = Math.floor(ms / UNITS.d); if (d) { parts.push(`${d}d`); ms -= d * UNITS.d; }
  const h = Math.floor(ms / UNITS.h); if (h) { parts.push(`${h}h`); ms -= h * UNITS.h; }
  const m = Math.floor(ms / UNITS.m); if (m) { parts.push(`${m}m`); ms -= m * UNITS.m; }
  const s = Math.floor(ms / UNITS.s); if (s) { parts.push(`${s}s`); }
  return parts.join(' ');
}

function msToTimestamp(ms) {
  return Math.floor((Date.now() + ms) / 1000);
}

module.exports = { parseDuration, formatDuration, msToTimestamp };
