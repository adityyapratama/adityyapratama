import { card, color, INSET, lines, RIGHT, rule, text } from './base.js';

// Each bend uses the same turn radius. The offset tracks read as one folded strip.
function coverArt() {
  return `<g class="art" aria-hidden="true">
    <clipPath id="cover-art"><rect x="518" y="28" width="282" height="272" rx="14"/></clipPath>
    <g clip-path="url(#cover-art)">
      <rect x="518" y="28" width="282" height="272" fill="${color.ink}"/>
      <path d="M510 90H653a62 62 0 0 1 62 62v25a62 62 0 0 0 62 62h35" fill="none" stroke="${color.pink}" stroke-width="63"/>
      <path d="M510 90H653a62 62 0 0 1 62 62v25a62 62 0 0 0 62 62h35" fill="none" stroke="${color.ink}" stroke-width="2"/>
      <path d="M510 187h59a54 54 0 0 1 54 54v64" fill="none" stroke="${color.lilac}" stroke-width="44"/>
      <path d="M510 187h59a54 54 0 0 1 54 54v64" fill="none" stroke="${color.ink}" stroke-width="2"/>
      <path d="M760 28h40v76c-22 0-40-18-40-40Z" fill="${color.lime}"/>
      <path d="M518 276a24 24 0 0 1 48 0v24h-48Z" fill="${color.pink}"/>
      <rect x="713" y="265" width="34" height="34" rx="17" fill="${color.lime}"/>
    </g>
  </g>`;
}

export function heroCard(profile) {
  const { wrappedName, displayName, githubUsername, year, intro, education } = profile;
  const body = [
    coverArt(),
    text(INSET, 62, `@${githubUsername}`, 'label', { tone: 'ink', width: 445 }),
    text(INSET, 145, `${wrappedName}’s ${year}`, 'cover', { tone: 'ink', width: 450 }),
    text(INSET - 3, 230, 'Wrapped', 'headline', { tone: 'ink', width: 465 })
  ];
  let y = 280;
  for (const line of lines(intro, 450, 'body')) {
    body.push(text(INSET, y, line, 'body', { tone: 'ink' }));
    y += 30;
  }
  y = Math.max(y + 3, 332);
  body.push(rule(y, 'green'));
  const names = lines(displayName, 195, 'label');
  const school = lines(education, 530, 'label');
  for (const [index, line] of names.entries()) {
    body.push(text(INSET, y + 37 + 26 * index, line, 'label', { tone: 'ink' }));
  }
  for (const [index, line] of school.entries()) {
    body.push(text(RIGHT, y + 37 + 26 * index, line, 'label', { tone: 'ink', align: 'end' }));
  }
  return card({
    height: y + 37 + 26 * Math.max(names.length, school.length),
    title: `${wrappedName}’s ${year} Wrapped`,
    description: `${displayName}, @${githubUsername}. ${intro} ${education}.`,
    body,
    background: 'lime'
  });
}

function projectArt(y, index) {
  const first = index % 2 === 0;
  const background = first ? color.lilac : color.pink;
  const accent = first ? color.lime : color.lilac;
  const mark = first
    ? `<path d="M16 54V42a23 23 0 0 1 46 0v12" fill="none" stroke="${color.ink}" stroke-width="13"/><circle cx="39" cy="50" r="11" fill="${accent}"/>`
    : `<path d="M39 11 67 39 39 67 11 39Z" fill="${color.ink}"/><path d="M39 20v38M20 39h38" stroke="${accent}" stroke-width="7"/>`;
  return `<g transform="translate(${INSET} ${y})" aria-hidden="true">
    <rect width="78" height="78" rx="10" fill="${background}"/>
    ${mark}
  </g>`;
}

export function projectCard(projects, portfolio) {
  const title = 'Selected projects';
  const body = [text(INSET, 75, title, 'heading')];
  if (portfolio) {
    const site = new URL(portfolio).hostname.replace(/^www\./, '');
    body.push(text(RIGHT, 68, `${site} ↗`, 'label', { align: 'end', tone: 'lime', width: 270 }));
  }
  const summary = [];
  const column = 142;
  let y = 99;
  for (const [index, { name, description, technologies, achievements }] of projects.entries()) {
    body.push(rule(y), projectArt(y + 19, index));
    const stack = technologies?.join(' · ');
    let lineY = y + 49;
    for (const line of lines(name, RIGHT - column, 'name')) {
      body.push(text(column, lineY, line, 'name'));
      lineY += 33;
    }
    for (const line of lines(description, RIGHT - column, 'body')) {
      body.push(text(column, lineY, line, 'body', { tone: 'muted' }));
      lineY += 30;
    }
    for (const line of lines(stack, RIGHT - column, 'label')) {
      body.push(text(column, lineY, line, 'label', { tone: 'lime' }));
      lineY += 27;
    }
    for (const result of achievements ?? []) {
      for (const line of lines(result, RIGHT - column, 'label')) {
        body.push(text(column, lineY, line, 'label'));
        lineY += 27;
      }
    }
    y = Math.max(y + 116, lineY + 6);
    summary.push([name, description, stack, ...(achievements ?? [])].filter(Boolean).join(' · '));
  }
  return card({ height: y + 6, title, description: summary.join(' '), body });
}

export function careerCard(entries) {
  const title = 'Experience';
  const body = [text(INSET, 75, title, 'heading', { tone: 'ink' }), rule(99, 'ink')];
  const summary = [];
  let y = 147;
  let previous;
  for (const { role, organization, period, description } of entries) {
    const center = y - 9;
    if (previous) {
      body.push(`<path d="M49 ${previous + 8}V${center - 8}" stroke="${color.ink}" stroke-width="1.5" opacity=".45"/>`);
    }
    body.push(`<path d="M49 ${center - 8}l8 8-8 8-8-8Z" fill="${color.ink}"/>`);
    previous = center;
    const roles = lines(role, organization ? 425 : RIGHT - 73, 'name');
    const employers = lines(organization, 275, 'body');
    for (const [index, line] of roles.entries()) {
      body.push(text(73, y + 35 * index, line, 'name', { tone: 'ink' }));
    }
    for (const [index, line] of employers.entries()) {
      body.push(text(RIGHT, y + 35 * index, line, 'body', { align: 'end', tone: 'ink' }));
    }
    y += 35 * Math.max(roles.length, employers.length);
    for (const line of lines([period, description].filter(Boolean).join(' · '), RIGHT - 73, 'label')) {
      body.push(text(73, y, line, 'label', { tone: 'ink' }));
      y += 27;
    }
    y += 24;
    summary.push([role, organization, period, description].filter(Boolean).join(', '));
  }
  return card({ height: y - 20, title, description: summary.join(' '), body, background: 'pink' });
}
