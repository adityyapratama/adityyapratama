import { card, color, INSET, lines, RIGHT, rule, text } from './base.js';

// Rotating cross sections give the cover a continuous, folded ribbon.
function ribbon() {
  const rings = [];
  const count = 76;
  for (let index = 0; index < count; index++) {
    const angle = 2 * Math.PI * index / count;
    const x = 660 + 89 * Math.cos(angle);
    const y = 157 + 83 * Math.sin(angle);
    const rotation = 360 * index / count + 40 * Math.cos(2 * angle);
    const radius = 54 + 20 * Math.sin(2 * angle);
    rings.push(`<ellipse transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rotation.toFixed(1)})" rx="${radius.toFixed(1)}" ry="23"/>`);
  }
  return `<g class="print" fill="none" stroke="${color.accent}" stroke-width="1.7" aria-hidden="true">
    ${rings.join('\n    ')}
  </g>`;
}

export function heroCard(profile) {
  const { wrappedName, displayName, githubUsername, year, intro, education } = profile;
  const body = [
    ribbon(),
    text(INSET, 48, `@${githubUsername}`, 'label', { tone: 'accent', width: 435 }),
    text(INSET - 2, 127, `${wrappedName}’s ${year}`, 'cover', { width: 445 }),
    text(INSET - 3, 201, 'Wrapped', 'italic')
  ];
  let y = 254;
  for (const line of lines(intro, 435, 'body')) {
    body.push(text(INSET, y, line, 'body', { tone: 'muted' }));
    y += 30;
  }
  y = Math.max(y, 312);
  body.push(rule(y));
  const names = lines(displayName, 195, 'label');
  const school = lines(education, 545, 'label');
  for (const [index, line] of names.entries()) {
    body.push(text(INSET, y + 40 + 26 * index, line, 'label'));
  }
  for (const [index, line] of school.entries()) {
    body.push(text(RIGHT, y + 40 + 26 * index, line, 'label', { align: 'end', tone: 'muted' }));
  }
  return card({
    height: y + 42 + 26 * Math.max(names.length, school.length),
    title: `${wrappedName}’s ${year} Wrapped`,
    description: `${displayName}, @${githubUsername}. ${intro} ${education}.`,
    body
  });
}

export function projectCard(projects, portfolio) {
  const title = 'Selected projects';
  const body = [text(INSET, 56, title, 'heading')];
  if (portfolio) {
    const site = new URL(portfolio).hostname.replace(/^www\./, '');
    body.push(text(RIGHT, 53, `${site} ↗`, 'label', { align: 'end', tone: 'accent', width: 310 }));
  }
  const summary = [];
  let y = 81;
  const column = 385;
  for (const { name, description, technologies, achievements } of projects) {
    body.push(rule(y));
    const stack = technologies?.join(' · ');
    const titles = lines(name, column - INSET - 18, 'name');
    const details = lines(description, RIGHT - column, 'body');
    let left = y + 43;
    for (const line of titles) {
      body.push(text(INSET, left, line, 'name'));
      left += 31;
    }
    for (const line of lines(stack, column - INSET - 18, 'label')) {
      body.push(text(INSET, left, line, 'label', { tone: 'accent' }));
      left += 26;
    }
    let right = y + 43;
    for (const line of details) {
      body.push(text(column, right, line, 'body', { tone: 'muted' }));
      right += 29;
    }
    for (const result of achievements ?? []) {
      if (details.length) right += 6;
      for (const line of lines(result, RIGHT - column, 'label')) {
        body.push(text(column, right, line, 'label'));
        right += 26;
      }
    }
    y = Math.max(left, right);
    summary.push([name, description, stack, ...(achievements ?? [])].filter(Boolean).join(' · '));
  }
  return card({ height: y + 5, title, description: summary.join(' '), body });
}

export function careerCard(entries) {
  const title = 'Experience';
  const body = [text(INSET, 56, title, 'heading'), rule(81)];
  const summary = [];
  let y = 128;
  let previous;
  for (const { role, organization, period, description } of entries) {
    const center = y - 8;
    if (previous) {
      body.push(`<path d="M46 ${previous + 6}V${center - 6}" stroke="${color.rule}" stroke-width="2"/>`);
    }
    body.push(`<circle cx="46" cy="${center}" r="5" fill="${color.accent}"/>`);
    previous = center;
    const roles = lines(role, 425, 'name');
    const employers = lines(organization, 285, 'body');
    for (const [index, line] of roles.entries()) {
      body.push(text(70, y + 31 * index, line, 'name'));
    }
    for (const [index, line] of employers.entries()) {
      body.push(text(RIGHT, y + 31 * index, line, 'body', { align: 'end', tone: 'muted' }));
    }
    y += 31 * Math.max(roles.length, employers.length);
    for (const line of lines([period, description].filter(Boolean).join(' · '), RIGHT - 70, 'label')) {
      body.push(text(70, y, line, 'label', { tone: 'muted' }));
      y += 26;
    }
    y += 25;
    summary.push([role, organization, period, description].filter(Boolean).join(', '));
  }
  return card({ height: y - 16, title, description: summary.join(' '), body });
}
