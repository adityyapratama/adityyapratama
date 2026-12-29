import { MONTHS } from '../stats.js';
import { card, color, heading, INSET, number, percent, RIGHT, rule, text } from './base.js';

const SOURCE_LABELS = { demo: 'SAMPLE DATA', live: 'PUBLIC ACTIVITY', placeholder: 'AWAITING DATA' };

function metrics(activity) {
  return [
    { label: 'Commits', value: activity ? number(activity.commits) : '—' },
    { label: 'Pull requests', value: activity ? number(activity.pullRequests) : '—' },
    { label: 'Code reviews', value: activity ? number(activity.reviews) : '—' },
    { label: 'Active days', value: activity ? number(activity.activeDays) : '—' },
    { label: 'Longest streak', value: activity ? `${number(activity.longestStreak)} d` : '—' },
    { label: 'Busiest month', value: activity?.busiestMonth?.name ?? '—' }
  ];
}

function chartStep(max) {
  if (max <= 4) return 1;
  const unit = 10 ** Math.floor(Math.log10(max / 4));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].find((value) => 4 * unit * value >= max);
  return Math.max(1, Math.ceil(step * unit));
}

function chart(activity) {
  const left = 118;
  const bottom = 551;
  const height = 116;
  const columns = (RIGHT - left) / 12;
  const width = Math.round(columns * .6);
  const months = activity?.monthly ?? MONTHS.map((name) => ({ name, count: null }));
  const max = Math.max(...months.map(({ count }) => count ?? 0));
  const step = chartStep(max);
  const scale = step * 4;
  const grid = Array.from({ length: 5 }, (_, index) => {
    const tick = index * step;
    const y = bottom - index * height / 4;
    const amount = activity ? text(left - 12, y + 6, number(tick), 'axis', 'text-anchor="end"') : '';
    return `${amount}<path d="M${left} ${y}H${RIGHT}" stroke="${color.grid}"/>`;
  }).join('');
  const bars = months.map(({ name, count }, index) => {
    const cx = Math.round(left + (index + .5) * columns);
    const barHeight = count ? Math.max(1, Math.round(count / scale * height)) : 0;
    const bar = count === null
      ? `<path d="M${cx - 5} ${bottom - 6}h10" stroke="${color.muted}" stroke-width="2"/>`
      : count === 0
        ? `<circle cx="${cx}" cy="${bottom - 2}" r="2" fill="${color.softViolet}"/>`
        : `<rect x="${cx - width / 2}" y="${bottom - barHeight}" width="${width}" height="${barHeight}" rx="3"
             fill="${name === activity?.busiestMonth?.name ? color.accent : color.softViolet}"/>`;
    return bar + text(cx, 580, name.slice(0, 3), 'axis', 'text-anchor="middle"');
  }).join('');
  return `<g aria-hidden="true">${grid}${bars}</g>`;
}

export function activityCard(activity, year, source) {
  const values = metrics(activity);
  const placed = values.map(({ label, value }, index) => {
    const x = INSET + (index % 3) * 260;
    const y = index < 3 ? 242 : 326;
    return text(x, y, value, 'metric') + text(x, y + 26, label, 'small muted');
  }).join('');
  const total = activity ? number(activity.contributions) : '—';
  const summary = activity
    ? `${year}. ${source === 'demo' ? 'Sample data. ' : ''}${total} total contributions; ${values.map(({ label, value }) => `${label}: ${value}`).join('; ')}. Monthly contributions: ${activity.monthly.map(({ name, count }) => `${name} ${count === null ? 'upcoming' : number(count)}`).join(', ')}.`
    : `${year}. Awaiting the first authenticated statistics refresh.`;
  const title = 'GitHub activity';
  return {
    alt: `${title}. ${summary}`,
    svg: card({
      height: 610, title, description: summary,
      body: `
        ${heading(title, SOURCE_LABELS[source])}
        ${text(INSET - 3, 165, total, 'display accent', 'style="font-size:74px"')}
        ${text(RIGHT, 133, 'TOTAL CONTRIBUTIONS', 'label', 'text-anchor="end"')}
        ${text(RIGHT, 162, String(year), 'small muted', 'text-anchor="end"')}
        ${rule(190)}
        ${placed}
        ${rule(376)}
        ${text(INSET, 410, 'MONTHLY CONTRIBUTIONS', 'label muted')}
        ${chart(activity)}`
    })
  };
}

export function languageCard(languages, source) {
  const title = 'Languages';
  const demo = source === 'demo';
  const footer = 'Share of language bytes in owned public repositories, excluding forks.';
  const status = languages === null ? 'Awaiting the first authenticated language refresh.'
    : 'GitHub reported no language bytes in the selected repositories.';
  const rows = languages?.map(({ name, percentage }, index) => {
    const y = 131 + index * 54;
    const width = (RIGHT - INSET) * percentage / 100;
    const label = text(INSET, y, name, 'body');
    const amount = text(RIGHT, y, percent(percentage), 'label', 'text-anchor="end"');
    const bar = `<rect x="${INSET}" y="${y + 12}" width="${RIGHT - INSET}" height="8" rx="4" fill="${color.track}"/>` +
      (width ? `<rect x="${INSET}" y="${y + 12}" width="${width.toFixed(3)}" height="8" rx="${Math.min(4, width / 2).toFixed(3)}"
        fill="${index === 0 ? color.accent : color.softViolet}"/>` : '');
    return label + amount + bar;
  }).join('');
  const footerY = languages?.length ? 140 + 54 * languages.length : 194;
  const summary = (demo ? 'Sample data. ' : '') + (languages?.length
    ? `${languages.map(({ name, percentage }) => `${name} ${percent(percentage)}`).join(', ')}. ${footer}`
    : status);
  return {
    alt: `${title}. ${summary}`,
    svg: card({
      height: footerY + 45, title, description: summary,
      body: `
        ${heading(title, demo ? SOURCE_LABELS.demo : 'PUBLIC CODE')}
        ${rows || text(INSET, 138, status, 'body muted')}
        ${rule(footerY - 25)}
        ${text(INSET, footerY + 10, footer, 'small muted')}`
    })
  };
}
