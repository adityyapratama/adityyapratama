export const WIDTH = 840;
export const INSET = 40;
export const RIGHT = WIDTH - INSET;

export const color = {
  background: '#211633',
  rule: '#544567',
  text: '#FFFBF2',
  muted: '#D7CAE5',
  ink: '#211633',
  lime: '#E4FE58',
  lilac: '#C4ADFF',
  pink: '#FFACD6',
  green: '#527A00'
};

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
export function escapeXml(value) {
  return String(value)
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '\uFFFD')
    .replace(/[&<>"']/g, (character) => entities[character]);
}

export const number = new Intl.NumberFormat('en-US').format;

const sizes = {
  cover: 61, headline: 108, heading: 47, name: 29, body: 24,
  label: 21, axis: 19, total: 83, metric: 43, fact: 29
};

export function text(x, y, value, style = 'body', { tone = 'text', align = 'start', width } = {}) {
  const size = width ? Math.min(sizes[style], Math.floor(width / measure(String(value)))) : sizes[style];
  return `<text x="${x}" y="${y}" class="${style}" font-size="${size}" fill="${color[tone]}" text-anchor="${align}">${escapeXml(value)}</text>`;
}

// Approximate advances in ems, with extra space for fallback fonts on GitHub.
function measure(value) {
  let length = 0;
  for (const letter of value) {
    if (/[ilIjtfr .,:'’|!]/.test(letter)) length += .36;
    else if (/[MWmw@]/.test(letter) || letter.codePointAt(0) > 0x2fff) length += 1;
    else if (/[A-Z]/.test(letter)) length += .77;
    else length += .61;
  }
  return length;
}

export function lines(value, width, style) {
  if (!value) return [];
  const max = width / sizes[style];
  const result = [];
  let line = '';
  for (const word of value.trim().split(/\s+/u)) {
    const candidate = line ? line + ' ' + word : word;
    if (measure(candidate) <= max) {
      line = candidate;
      continue;
    }
    if (line) result.push(line);
    line = '';
    for (const letter of word) {
      if (measure(line + letter) > max) {
        result.push(line);
        line = '';
      }
      line += letter;
    }
  }
  if (line) result.push(line);
  return result;
}

export function rule(y, tone = 'rule') {
  return `<path d="M${INSET} ${y}H${RIGHT}" stroke="${color[tone]}" opacity=".7"/>`;
}

export function card({ height, title, description, body, background = 'background' }) {
  return {
    alt: `${title}. ${description}`,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" font-family="Arial, Helvetica, sans-serif" role="img" aria-labelledby="title description">
  <title id="title">${escapeXml(title)}</title>
  <desc id="description">${escapeXml(description)}</desc>
  <style>
    .cover, .headline, .heading, .name, .fact, .total, .metric { font-weight: 800; letter-spacing: -.045em; }
    .axis, .metric, .total, .fact { font-variant-numeric: tabular-nums; }
    @media (prefers-reduced-motion: no-preference) {
      .art { animation: settle .55s ease-out; }
    }
    @keyframes settle { from { opacity: .45; } to { opacity: 1; } }
  </style>
  <rect width="${WIDTH}" height="${height}" rx="18" fill="${color[background]}"/>
  ${body.join('\n  ')}
</svg>
`
  };
}
