// Dieter Rams / thermal-tape inspired icon for Blind Tempo.
// Crisp dark-ink casing, warm paper scale strip, tick marks, and signal-red target needle.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function mix(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  const ch = (s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const bg = 0x181715;       // charcoal instrument housing
  const paper = 0xf4f1ea;    // warm thermal paper strip
  const tickInk = 0x3b3731;  // printed ticks
  const red = 0xc83b1e;      // signal red target needle
  const green = 0x1b5e46;    // precision dot

  const stripTop = n * 0.34;
  const stripBot = n * 0.66;
  const stripLeft = n * 0.12;
  const stripRight = n * 0.88;
  const stripRad = n * 0.04;
  const midX = n * 0.5;
  const midY = n * 0.5;

  const inRoundRect = (x, y, l, t, r, b, rad) => {
    const cx = Math.max(l + rad, Math.min(r - rad, x));
    const cy = Math.max(t + rad, Math.min(b - rad, y));
    return Math.hypot(x - cx, y - cy) <= rad;
  };

  for (let y = 0; y < n; y++) {
    const row = y * (n * 3 + 1);
    data[row] = 0;
    for (let x = 0; x < n; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let col = bg;

      // Subtle inner hairline frame
      const borderMargin = n * 0.055;
      const borderThick = Math.max(1, n * 0.012);
      const outerFrame = inRoundRect(px, py, borderMargin, borderMargin, n - borderMargin, n - borderMargin, n * 0.12);
      const innerFrame = inRoundRect(px, py, borderMargin + borderThick, borderMargin + borderThick, n - borderMargin - borderThick, n - borderMargin - borderThick, n * 0.11);
      if (outerFrame && !innerFrame) col = mix(bg, paper, 0.12);

      // Warm thermal paper strip
      if (inRoundRect(px, py, stripLeft, stripTop, stripRight, stripBot, stripRad)) {
        col = paper;
        // Center horizontal rule
        if (Math.abs(py - midY) < Math.max(1, n * 0.008)) {
          col = 0xd2cbc0;
        }
        // Printed scale ticks across the tape
        const tickCount = 10;
        const innerL = stripLeft + n * 0.06;
        const innerR = stripRight - n * 0.06;
        for (let i = 0; i <= tickCount; i++) {
          if (i === 5) continue;
          const tx = innerL + (innerR - innerL) * (i / tickCount);
          const halfH = i % 2 === 0 ? n * 0.075 : n * 0.042;
          const halfW = Math.max(1, n * 0.009);
          if (Math.abs(px - tx) <= halfW && Math.abs(py - midY) <= halfH) {
            col = tickInk;
          }
        }
      }

      // Precision timing dot just left of center (subtle real-world offset)
      const dotX = midX - n * 0.036;
      const dotY = midY;
      const dotR = n * 0.034;
      const dDot = Math.hypot(px - dotX, py - dotY);
      if (dDot <= dotR) col = green;
      else if (dDot <= dotR + 1.2) col = mix(col, green, 1 - (dDot - dotR) / 1.2);

      // Signal-red center zero needle cutting vertically past the tape
      const needleW = Math.max(1.5, n * 0.019);
      if (Math.abs(px - midX) <= needleW && py >= n * 0.21 && py <= n * 0.79) {
        col = red;
      }
      // Top indicator diamond/circle on needle
      const capD = Math.hypot(px - midX, py - n * 0.21);
      if (capD <= n * 0.04) col = red;

      data.writeUIntBE(col, row + 1 + x * 3, 3);
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
