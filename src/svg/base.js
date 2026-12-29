export const WIDTH = 840;
export const INSET = 40;
export const RIGHT = WIDTH - INSET;

export const color = {
  background: '#101113',
  rule: '#343538',
  text: '#F4F2ED',
  muted: '#B4B5B8',
  accent: '#FF875B',
  bar: '#CACBCE'
};

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
export function escapeXml(value) {
  return String(value)
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '\uFFFD')
    .replace(/[&<>"']/g, (character) => entities[character]);
}

export const number = new Intl.NumberFormat('en-US').format;

const sizes = {
  cover: 65, italic: 88, heading: 34, name: 25, body: 23,
  label: 20, axis: 17, total: 55, metric: 36, fact: 26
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

export function rule(y) {
  return `<path d="M${INSET} ${y}H${RIGHT}" stroke="${color.rule}"/>`;
}

export function card({ height, title, description, body }) {
  return {
    alt: `${title}. ${description}`,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" font-family="Arial, Helvetica, sans-serif" role="img" aria-labelledby="title description">
  <title id="title">${escapeXml(title)}</title>
  <desc id="description">${escapeXml(description)}</desc>
  <style>
    .cover, .heading, .name, .fact, .total, .metric { font-weight: 700; letter-spacing: -.035em; }
    .italic { font-family: Georgia, "Times New Roman", serif; font-style: italic; letter-spacing: -.05em; }
    .axis, .metric, .total, .fact { font-variant-numeric: tabular-nums; }
    @media (prefers-reduced-motion: no-preference) {
      .print { animation: develop .75s ease-out; }
    }
    @keyframes develop { from { opacity: .45; } to { opacity: 1; } }
  </style>
  <rect width="${WIDTH}" height="${height}" rx="12" fill="${color.background}"/>
  ${body.join('\n  ')}
</svg>
`
  };
}
