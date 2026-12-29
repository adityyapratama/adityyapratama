import { card, color, heading, INSET, RIGHT, rule, text, textLines, wrap } from './base.js';

const P = INSET;

// The planes share an isometric axis and alternate between filled and outlined surfaces.
function sculpture() {
  return `<g aria-hidden="true">
    <path d="M528 185 653 119 786 189 658 258zM528 221 653 155 786 225 658 294zM528 257 653 191 786 261 658 330z"
      fill="none" stroke="#474966" stroke-width="1.5"/>
    <path d="M528 185v72m130 1v72m128-141v72" fill="none" stroke="#474966" stroke-width="1.5"/>
    <path d="M558 225 658 278 771 218v22l-113 60-100-53z" fill="#4C4D7F"/>
    <path d="M558 225 671 165 771 218 658 278z" fill="#8C8DE0"/>
    <path d="M633 185 733 238m-138-33 100 53m-108-18 113-60m-80 77 113-60"
      fill="none" stroke="#D8D6FF" stroke-opacity=".54" stroke-width="1.2"/>
    <path d="M545 163 640 213 736 162v16l-96 51-95-50z" fill="#5C825C"/>
    <path d="M545 163 641 112 736 162 640 213z" fill="${color.accent}"/>
    <path d="M569 150 664 200m-71-63 95 50m-71-63 95 50m-143 1 96-50m-72 63 96-50m-72 63 96-50"
      fill="none" stroke="#527754" stroke-opacity=".64" stroke-width="1.2"/>
    <path d="M641 112V90M786 189h16M528 257h-17" fill="none" stroke="#8F91CF"/>
    <circle cx="641" cy="87" r="4" fill="${color.accent}" class="signal"/>
    <circle cx="802" cy="189" r="3" fill="${color.violet}"/>
    <circle cx="511" cy="257" r="3" fill="${color.violet}"/>
  </g>`;
}

export function heroCard(profile) {
  const title = `${profile.wrappedName}’s ${profile.year} Wrapped`;
  const titleLines = wrap(`${profile.wrappedName}’s ${profile.year}`, 14);
  const display = (line, index) => {
    const maxSize = Math.min(64, Math.floor(740 / Array.from(line).length));
    return text(P - 3, 157 + index * 85, line, 'display', `style="font-size:${maxSize}px"`);
  };
  const titleEnd = 157 + titleLines.length * 85;
  const intro = wrap(profile.intro, 38);
  const education = wrap(profile.education, 62);
  const divider = Math.max(titleEnd + 158, titleEnd + 51 + intro.length * 30);
  const interests = [];
  for (let index = 0; index < profile.interests.length; index += 2) {
    interests.push(...wrap(profile.interests.slice(index, index + 2).join(' · '), 68));
  }
  const height = divider + 38 + education.length * 28 + interests.length * 27;
  return {
    alt: `${title}. ${profile.displayName}, @${profile.githubUsername}. ${profile.intro} ${profile.education}.${profile.interests.length ? ` Interests: ${profile.interests.join(', ')}.` : ''}`,
    svg: card({
      height, title,
      description: `${profile.displayName}, @${profile.githubUsername}. ${profile.intro} ${profile.education}. ${profile.interests.join(', ')}.`,
      body: `
        ${text(P, 50, 'GITHUB YEAR IN REVIEW', 'label muted')}
        ${text(RIGHT, 50, `@${profile.githubUsername}`, 'label accent', 'text-anchor="end"')}
        ${rule(73)}
        ${sculpture()}
        ${titleLines.map(display).join('\n')}
        ${text(P - 3, titleEnd, 'Wrapped', 'display accent')}
        ${textLines(P, titleEnd + 56, intro, 'body', 30)}
        ${rule(divider)}
        ${textLines(P, divider + 32, education, 'small', 28)}
        ${textLines(P, divider + 34 + education.length * 28, interests, 'small muted', 27)}`
    })
  };
}

function projectGlyph(index, y) {
  const glyphs = [
    'M10 17 26 8l16 9-16 9-16-9Zm0 9 16 9 16-9M10 35l16 9 16-9',
    'M10 13h32v8a5 5 0 0 0 0 10v8H10v-8a5 5 0 0 0 0-10zm18 7v4m0 4v4',
    'M14 9h18l8 8v26H14zm18 0v8h8M20 29l4 4 10-10'
  ];
  return `<g transform="translate(${P} ${y})" aria-hidden="true">
    <rect width="52" height="52" rx="9" fill="#25273F" stroke="${color.border}"/>
    <path d="${glyphs[index % glyphs.length]}" fill="none" stroke="${index % 2 ? color.accent : color.violet}"
      stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/>
  </g>`;
}

export function projectCard(projects) {
  const x = P + 75;
  const rows = [];
  let y = 105;
  for (const [index, project] of projects.entries()) {
    const names = wrap(project.name, 32);
    const description = wrap(project.description, 54);
    const tech = wrap(project.technologies?.join(' · '), 58);
    rows.push(projectGlyph(index, y));
    let baseline = y + 29;
    rows.push(textLines(x, baseline, names, 'subhead', 37));
    baseline += (names.length - 1) * 37;
    if (description.length) {
      rows.push(textLines(x, baseline + 30, description, 'body muted', 29));
      baseline += 30 + (description.length - 1) * 29;
    }
    if (tech.length) {
      rows.push(textLines(x, baseline + 28, tech, 'small accent', 26));
      baseline += 28 + (tech.length - 1) * 26;
    }
    for (const achievement of project.achievements ?? []) {
      const lines = wrap(achievement, 58);
      rows.push(text(x, baseline + 28, '•', 'small accent'));
      rows.push(textLines(x + 17, baseline + 28, lines, 'small muted', 26));
      baseline += 28 + (lines.length - 1) * 26;
    }
    y = Math.max(y + 52, baseline + 6) + 22;
    if (index !== projects.length - 1) rows.push(rule(y));
    y += 22;
  }
  const detail = projects.map(({ name, description, technologies, achievements }) =>
    [name, description, technologies?.join(', '), achievements?.join(' ')].filter(Boolean).join('. ')
  ).join(' · ');
  return {
    alt: `Project highlights. ${detail}`,
    svg: card({ height: y - 8, title: 'Project highlights', description: detail,
      body: heading('Project highlights') + rows.join('\n') })
  };
}

export function careerCard(entries) {
  const rows = [];
  const dots = [];
  const x = P + 35;
  let y = 130;
  for (const entry of entries) {
    const { role, organization, period, description } = entry;
    const titles = wrap(role, 34);
    const metadata = wrap([organization, period].filter(Boolean).join(' · '), 49);
    const detail = wrap(description, 54);
    dots.push(y - 9);
    rows.push(textLines(x, y, titles, 'subhead', 38));
    y += (titles.length - 1) * 38;
    if (metadata.length) {
      rows.push(textLines(x, y + 29, metadata, 'body accent', 30));
      y += 29 + (metadata.length - 1) * 30;
    }
    if (detail.length) {
      rows.push(textLines(x, y + 29, detail, 'body muted', 30));
      y += 29 + (detail.length - 1) * 30;
    }
    y += 56;
  }
  const timeline = `<path d="M${P + 7} ${dots[0]}V${dots.at(-1)}" stroke="${color.grid}" stroke-width="2"/>` +
    dots.map((y, index) => `<circle cx="${P + 7}" cy="${y}" r="6" fill="${index === 0 ? color.accent : color.violet}"/>`).join('');
  const summary = entries.map((entry) => [entry.role, entry.organization, entry.period, entry.description].filter(Boolean).join(', ')).join(' · ');
  return {
    alt: `Career journey. ${summary}`,
    svg: card({ height: y - 18, title: 'Career journey', description: summary,
      body: heading('Career journey') + timeline + rows.join('\n') })
  };
}
