export const WIDTH = 840;
export const INSET = 38;
export const RIGHT = WIDTH - INSET;

export const color = {
  background: '#151623',
  border: '#36374C',
  grid: '#3A3C53',
  track: '#303249',
  text: '#F6F4EF',
  muted: '#B7B8CB',
  accent: '#CBFFAC',
  violet: '#B6B2FF',
  softViolet: '#8F91CF'
};

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
export function escapeXml(value) {
  return String(value)
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '\uFFFD')
    .replace(/[&<>"']/g, (character) => entities[character]);
}

export const number = new Intl.NumberFormat('en-US').format;
export const percent = (value) => value > 0 && value < 0.05 ? '<0.1%' : `${value.toFixed(1)}%`;

export function text(x, y, value, className = 'body', attrs = '') {
  const [size, tone] = className.split(' ');
  const fill = tone === 'accent' ? color.accent : tone === 'muted' || size === 'axis' ? color.muted : color.text;
  const font = ['label', 'axis'].includes(size) ? ' font-family="SFMono-Regular, Consolas, Liberation Mono, monospace"' : '';
  return `<text x="${x}" y="${y}" class="${size}" fill="${fill}"${font}${attrs ? ` ${attrs}` : ''}>${escapeXml(value)}</text>`;
}

export function wrap(value, width) {
  if (!value) return [];
  const lines = [];
  let line = '';
  for (const word of value.trim().split(/\s+/u)) {
    const letters = Array.from(word);
    if (line && Array.from(line).length + letters.length + 1 <= width) {
      line += ` ${word}`;
      continue;
    }
    if (line) lines.push(line);
    while (letters.length > width) lines.push(letters.splice(0, width).join(''));
    line = letters.join('');
  }
  if (line) lines.push(line);
  return lines;
}

export function textLines(x, y, lines, type = 'body', leading = 27) {
  return lines.map((line, index) => text(x, y + index * leading, line, type)).join('\n');
}

export function rule(y, x = INSET, end = RIGHT) {
  return `<path d="M${x} ${y}H${end}" fill="none" stroke="${color.border}"/>`;
}

export function card({ height, title, description, body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" font-family="Avenir Next, Segoe UI, Arial, sans-serif" role="img" aria-labelledby="title description">
  <title id="title">${escapeXml(title)}</title>
  <desc id="description">${escapeXml(description)}</desc>
  <style>
    .display { font-size: 88px; font-weight: 800; letter-spacing: -2.7px; }
    .heading { font-size: 48px; font-weight: 700; letter-spacing: -1.3px; }
    .subhead { font-size: 32px; font-weight: 700; letter-spacing: -.3px; }
    .body { font-size: 24px; font-weight: 500; }
    .label { font-size: 18px; font-weight: 600; letter-spacing: .65px; }
    .axis { font-size: 18px; }
    .metric { font-size: 41px; font-weight: 700; letter-spacing: -.7px; font-variant-numeric: tabular-nums; }
    .small { font-size: 19px; font-weight: 500; }
    @media (prefers-reduced-motion: no-preference) {
      .signal { animation: signal 2s ease-out 1; transform-origin: center; transform-box: fill-box; }
    }
    @keyframes signal { from { transform: scale(.72); opacity: .55; } to { transform: scale(1); opacity: 1; } }
  </style>
  <rect x="1" y="1" width="${WIDTH - 2}" height="${height - 2}" rx="22" fill="${color.background}" stroke="${color.border}" stroke-width="2"/>
  ${body}
</svg>
`;
}

export function heading(title, context) {
  return `
    ${text(INSET, 58, title, 'heading')}
    ${context ? text(RIGHT, 52, context, 'label muted', 'text-anchor="end"') : ''}
    ${rule(81)}`;
}
