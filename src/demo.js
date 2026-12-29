import { summarizeActivity, summarizeLanguages, yearRange } from './stats.js';

export function demoData(year) {
  const range = yearRange(year, new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999)));
  const weeks = [];
  let totalContributions = 0;
  const pace = [1, 3, 3, 5, 2, 5, 6, 4, 8, 7, 5, 3];
  for (let month = 0; month < 12; month += 1) {
    const contributionDays = [];
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    for (let day = 1; day <= lastDay; day += 1) {
      const date = new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
      const contributionCount = (day * 7 + month * 3) % 13 < 9 ? (day * 3) % pace[month] + pace[month] : 0;
      totalContributions += contributionCount;
      contributionDays.push({ date, contributionCount });
    }
    weeks.push({ contributionDays });
  }
  const activity = summarizeActivity({
    contributionCalendar: { totalContributions, weeks },
    restrictedContributionsCount: 0,
    totalCommitContributions: 1126,
    totalPullRequestContributions: 97,
    totalPullRequestReviewContributions: 143
  }, range);
  const languages = summarizeLanguages([
    ['TypeScript', 34], ['Go', 26], ['Python', 15], ['SQL', 10], ['JavaScript', 8], ['Shell', 5], ['HTML', 2]
  ].map(([name, size]) => ({ node: { name }, size })));
  return { activity, languages, source: 'demo' };
}
