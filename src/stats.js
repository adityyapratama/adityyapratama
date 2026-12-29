const DAY = 86_400_000;
const integer = (value) => Number.isSafeInteger(value) && value >= 0;

export const MONTHS = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2020, index, 1)))
);

export function yearRange(year, now = new Date()) {
  const from = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));
  if (now < from) throw new Error(`The ${year} recap starts on January 1 of that year.`);
  const to = new Date(Math.min(now, end));
  return { from: from.toISOString(), to: to.toISOString() };
}

export function summarizeActivity(collection, range) {
  const {
    contributionCalendar: calendar,
    restrictedContributionsCount: restricted,
    totalCommitContributions: commits,
    totalPullRequestContributions: pullRequests,
    totalPullRequestReviewContributions: reviews
  } = collection ?? {};

  if (![restricted, commits, pullRequests, reviews, calendar?.totalContributions].every(integer) ||
      !Array.isArray(calendar.weeks)) {
    throw new Error('GitHub returned incomplete activity totals.');
  }
  if (restricted > 0) {
    throw new Error('GitHub reported restricted contributions. Turn off Private contributions in your GitHub profile contribution settings to refresh the public-only cards.');
  }

  const first = range.from.slice(0, 10);
  const last = range.to.slice(0, 10);
  const daily = new Map();
  for (const week of calendar.weeks) {
    if (!Array.isArray(week?.contributionDays)) throw new Error('GitHub returned an incomplete contribution week.');
    for (const day of week.contributionDays) {
      const date = day?.date;
      const time = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(date) : NaN;
      if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date ||
          !integer(day.contributionCount) || daily.has(date)) {
        throw new Error('GitHub returned an invalid or duplicate contribution day.');
      }
      daily.set(date, day.contributionCount);
    }
  }

  const elapsedMonths = Number(last.slice(5, 7));
  const monthly = MONTHS.map((name, index) => ({ name, count: index < elapsedMonths ? 0 : null }));
  let contributions = 0;
  let activeDays = 0;
  let streak = 0;
  let longestStreak = 0;
  for (let time = Date.parse(first); time <= Date.parse(last); time += DAY) {
    const date = new Date(time).toISOString().slice(0, 10);
    const count = daily.get(date) ?? 0;
    monthly[Number(date.slice(5, 7)) - 1].count += count;
    contributions += count;
    activeDays += Number(count > 0);
    streak = count > 0 ? streak + 1 : 0;
    longestStreak = Math.max(longestStreak, streak);
  }
  if (calendar.totalContributions !== contributions) {
    throw new Error('GitHub calendar total did not match the requested daily counts.');
  }
  const busiestMonth = monthly.reduce((best, month) => month.count > (best?.count ?? 0) ? month : best, null);
  return { contributions, commits, pullRequests, reviews, activeDays, longestStreak, monthly, busiestMonth };
}

export function summarizeLanguages(edges, limit = 5) {
  const totals = new Map();
  for (const edge of edges) {
    const name = edge?.node?.name;
    if (typeof name !== 'string' || !name.trim() || !integer(edge.size)) {
      throw new Error('GitHub returned incomplete language byte counts.');
    }
    if (edge.size > 0) totals.set(name, (totals.get(name) ?? 0) + edge.size);
  }
  const ranked = [...totals].sort(([a, aBytes], [b, bBytes]) =>
    bBytes - aBytes || a.localeCompare(b, 'en')
  );
  const total = ranked.reduce((sum, [, bytes]) => sum + bytes, 0);
  const visible = ranked.slice(0, limit);
  if (ranked.length > limit) {
    visible.push(['All other languages', ranked.slice(limit).reduce((sum, [, bytes]) => sum + bytes, 0)]);
  }
  return visible.map(([name, bytes]) => ({ name, percentage: 100 * bytes / total }));
}
