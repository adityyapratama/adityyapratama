import { card, color, INSET, number, RIGHT, text } from './base.js';

function monthlyChart({ monthly, busiestMonth }) {
  const left = INSET + 21;
  const right = RIGHT - 21;
  const step = (right - left) / 12;
  const baseline = 382;
  const chart = [
    `<rect x="${INSET}" y="222" width="${RIGHT - INSET}" height="204" rx="12" fill="${color.ink}"/>`,
    text(left, 257, 'Monthly contributions', 'label'),
    `<path d="M${left} ${baseline}H${right}" stroke="${color.rule}"/>`
  ];
  for (const [index, { name, count }] of monthly.entries()) {
    const center = Math.round(left + (index + .5) * step);
    const height = count ? Math.max(1, Math.round(86 * count / busiestMonth.count)) : 0;
    const highlight = name === busiestMonth?.name;
    if (height) {
      chart.push(`<rect x="${center - 17}" y="${baseline - height}" width="34" height="${height}" rx="3" fill="${highlight ? color.lime : color.lilac}"/>`);
    }
    chart.push(text(center, baseline - height - 9, count === null ? '—' : number(count), 'axis', {
      align: 'middle', tone: highlight ? 'lime' : 'muted', width: step - 3
    }));
    chart.push(text(center, baseline + 25, name.slice(0, 3), 'axis', { align: 'middle', tone: 'muted' }));
  }
  return chart;
}

export function activityCard(activity, year, source) {
  const title = 'GitHub activity';
  const sample = source === 'demo';
  const body = [
    text(INSET, 74, title, 'heading', { tone: 'ink' }),
    text(RIGHT, 65, sample ? `SAMPLE DATA  /  ${year}` : year, 'label', { align: 'end', tone: 'ink' })
  ];
  if (!activity) {
    const description = 'Public activity will appear after the first GitHub Actions refresh.';
    body.push(text(INSET, 125, description, 'body', { tone: 'ink', width: RIGHT - INSET }));
    return card({ title, description, height: 166, body, background: 'lilac' });
  }

  const totals = [
    ['Contributions', number(activity.contributions)],
    ['Commits', number(activity.commits)],
    ['Pull requests', number(activity.pullRequests)],
    ['Code reviews', number(activity.reviews)]
  ];
  const facts = [
    ['Active days', number(activity.activeDays)],
    ['Longest streak', `${activity.longestStreak} ${activity.longestStreak === 1 ? 'day' : 'days'}`],
    ['Busiest month', activity.busiestMonth?.name ?? '—']
  ];
  for (const [index, [label, value]] of totals.entries()) {
    const x = [INSET, 316, 474, 647][index];
    body.push(text(x, 169, value, index === 0 ? 'total' : 'metric', {
      tone: 'ink', width: index === 0 ? 254 : 145
    }));
    body.push(text(x, 199, label, 'label', { tone: 'ink' }));
  }
  body.push(...monthlyChart(activity));
  for (const [index, [label, value]] of facts.entries()) {
    const x = [INSET, 280, 550][index];
    body.push(text(x, 475, value, 'fact', { tone: 'ink' }), text(x, 502, label, 'label', { tone: 'ink' }));
  }
  const breakdown = totals.map(([label, value]) => {
    const noun = value === '1' ? label.slice(0, -1) : label;
    return `${value} ${noun.toLowerCase()}`;
  });
  const highlights = facts.map(([label, value]) => `${label} ${value}`);
  const months = activity.monthly.map(({ name, count }) => `${name} ${count === null ? 'upcoming' : number(count)}`);
  const description = `${sample ? 'Sample data. ' : ''}${year}. ${breakdown.join(', ')}. ${highlights.join('. ')}. Monthly contributions by date. ${months.join(', ')}.`;
  return card({ title, description, height: 534, body, background: 'lilac' });
}
