import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeActivity, summarizeLanguages, yearRange } from '../src/stats.js';

const range = yearRange(2024, new Date('2024-03-03T12:00:00Z'));
function collection(days, overrides = {}) {
  return {
    contributionCalendar: {
      totalContributions: days.reduce((sum, [, count]) => sum + count, 0),
      weeks: [{ contributionDays: days.map(([date, contributionCount]) => ({ date, contributionCount })) }]
    },
    restrictedContributionsCount: 0,
    totalCommitContributions: 3,
    totalPullRequestContributions: 2,
    totalPullRequestReviewContributions: 1,
    ...overrides
  };
}

test('keeps commit and contribution totals distinct and calculates across leap day', () => {
  const data = summarizeActivity(collection([
    ['2024-03-01', 1],
    ['2024-01-03', 4],
    ['2024-02-28', 2],
    ['2024-02-29', 1],
    ['2024-03-03', 1]
  ]), range);
  assert.equal(data.contributions, 9);
  assert.equal(data.commits, 3);
  assert.equal(data.pullRequests, 2);
  assert.equal(data.reviews, 1);
  assert.equal(data.activeDays, 5);
  assert.equal(data.longestStreak, 3);
  assert.deepEqual(data.monthly.slice(0, 4).map(({ count }) => count), [4, 3, 2, null]);
  assert.equal(data.busiestMonth.name, 'January');
});

test('zero is a valid result and earliest busiest month wins a tie', () => {
  const zero = summarizeActivity(collection([], {
    totalCommitContributions: 0, totalPullRequestContributions: 0, totalPullRequestReviewContributions: 0
  }), range);
  assert.equal(zero.longestStreak, 0);
  assert.equal(zero.busiestMonth, null);
  const tied = summarizeActivity(collection([['2024-01-03', 5], ['2024-03-01', 5]]), range);
  assert.equal(tied.busiestMonth.name, 'January');
});

test('rejects restricted, malformed, duplicated and inconsistent activity', () => {
  assert.throws(() => summarizeActivity(collection([], { restrictedContributionsCount: 1 }), range), /restricted/);
  assert.throws(() => summarizeActivity(collection([], { totalCommitContributions: null }), range), /incomplete/);
  assert.throws(() => summarizeActivity(collection([['2024-02-30', 4]]), range), /invalid/);
  assert.throws(() => summarizeActivity(collection([['2024-02-01', 3], ['2024-02-01', 3]]), range), /duplicate/);
  assert.throws(() => summarizeActivity(collection([['2025-02-01', 4]]), range), /did not match/);
});

test('uses calendar years and caps the current year at the given time', () => {
  assert.deepEqual(range, { from: '2024-01-01T00:00:00.000Z', to: '2024-03-03T12:00:00.000Z' });
  const now = new Date('2026-12-29T03:00:00Z');
  assert.equal(yearRange(2025, now).to, '2025-12-31T23:59:59.999Z');
  assert.throws(() => yearRange(2027, now), /starts on January 1/);
});

test('ranks aggregated bytes with a single denominator and an explicit remainder', () => {
  const edge = (name, size) => ({ node: { name }, size });
  const result = summarizeLanguages([
    edge('Go', 12), edge('TypeScript', 30), edge('Go', 28), edge('Rust', 15), edge('SQL', 10), edge('Shell', 5)
  ], 2);
  assert.deepEqual(result, [
    { name: 'Go', percentage: 40 },
    { name: 'TypeScript', percentage: 30 },
    { name: 'All other languages', percentage: 30 }
  ]);
  assert.deepEqual(summarizeLanguages([edge('Shell', 0)]), []);
  assert.throws(() => summarizeLanguages([edge('Go', -1)]), /incomplete/);
});
