import { card, color, INSET, number, RIGHT, rule, text } from './base.js';

function monthlyChart({ monthly, busiestMonth }) {
  const step = (RIGHT - INSET) / 12;
  const baseline = 359;
  const chart = [rule(baseline)];
  for (const [index, { name, count }] of monthly.entries()) {
    const center = Math.round(INSET + (index + .5) * step);
    const height = count ? Math.max(1, Math.round(86 * count / busiestMonth.count)) : 0;
    const highlight = name === busiestMonth?.name;
    if (height) {
      chart.push(`<rect x="${center - 19}" y="${baseline - height}" width="38" height="${height}" rx="2" fill="${highlight ? color.accent : color.bar}"/>`);
    }
    chart.push(text(center, baseline - height - 9, count === null ? '—' : number(count), 'axis', {
      align: 'middle', tone: highlight ? 'accent' : 'muted', width: step - 3
    }));
    chart.push(text(center, baseline + 25, name.slice(0, 3), 'axis', { align: 'middle', tone: 'muted' }));
  }
  return chart;
}

export function activityCard(activity, year, source) {
  const title = 'GitHub activity';
  const sample = source === 'demo';
  const body = [
    text(INSET, 56, title, 'heading'),
    text(RIGHT, 53, sample ? `SAMPLE DATA  /  ${year}` : year, 'label', { align: 'end', tone: 'muted' }),
    rule(81)
  ];
  if (!activity) {
    const description = 'Public activity will appear after the first GitHub Actions refresh.';
    body.push(text(INSET, 131, description, 'body', { tone: 'muted', width: RIGHT - INSET }));
    return card({ title, description, height: 169, body });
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
    const x = [INSET, 280, 462, 647][index];
    body.push(text(x, 146, value, index === 0 ? 'total' : 'metric', {
      tone: index === 0 ? 'accent' : 'text', width: index === 0 ? 220 : 152
    }));
    body.push(text(x, 176, label, 'label', { tone: 'muted' }));
  }
  body.push(text(INSET, 223, 'Monthly contributions', 'label'), ...monthlyChart(activity), rule(412));
  for (const [index, [label, value]] of facts.entries()) {
    const x = [INSET, 280, 550][index];
    body.push(text(x, 450, value, 'fact'), text(x, 477, label, 'label', { tone: 'muted' }));
  }
  const breakdown = totals.map(([label, value]) => {
    const noun = value === '1' ? label.slice(0, -1) : label;
    return `${value} ${noun.toLowerCase()}`;
  });
  const highlights = facts.map(([label, value]) => `${label} ${value}`);
  const months = activity.monthly.map(({ name, count }) => `${name} ${count === null ? 'upcoming' : number(count)}`);
  const description = `${sample ? 'Sample data. ' : ''}${year}. ${breakdown.join(', ')}. ${highlights.join('. ')}. Monthly contributions by date. ${months.join(', ')}.`;
  return card({ title, description, height: 512, body });
}
