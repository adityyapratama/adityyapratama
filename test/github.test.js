import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchWrappedData, githubClient } from '../src/github.js';

const PROFILE = { githubUsername: 'sample-profile', year: 2026 };
const NOW = new Date('2026-02-04T20:00:00Z');
const mockResponse = (payload, status = 200, headers = {}) => new Response(JSON.stringify(payload), { status, headers });
const noNext = { hasNextPage: false, endCursor: null };
const next = (endCursor) => ({ hasNextPage: true, endCursor });

const collection = {
  restrictedContributionsCount: 0,
  totalCommitContributions: 2,
  totalPullRequestContributions: 1,
  totalPullRequestReviewContributions: 1,
  contributionCalendar: {
    totalContributions: 5,
    weeks: [{ contributionDays: [{ date: '2026-02-03', contributionCount: 5 }] }]
  }
};

const connection = (nodes, pageInfo = noNext) => ({ user: { repositories: { nodes, pageInfo } } });
const language = (name, size) => ({ node: { name }, size });
const repo = (id, edges, pageInfo = noNext) => ({
  id, visibility: 'PUBLIC', isFork: false, languages: { edges, pageInfo }
});

test('sends a variable-based request and never follows a redirect with the token', async () => {
  const request = githubClient('test-token', {
    fetcher: async (url, options) => {
      assert.equal(url, 'https://api.github.com/graphql');
      assert.equal(options.headers.Authorization, 'Bearer test-token');
      assert.equal(options.redirect, 'error');
      assert.deepEqual(JSON.parse(options.body), { query: 'test-query', variables: { login: 'sample-profile' } });
      return mockResponse({ data: { count: 1 } });
    }
  });
  assert.deepEqual(await request('test-query', { login: 'sample-profile' }), { count: 1 });
});

test('retries temporary failures with bounded backoff', async () => {
  const waits = [];
  let calls = 0;
  const request = githubClient('test-token', {
    fetcher: async () => {
      calls += 1;
      if (calls === 1) throw new Error('network error');
      if (calls === 2) return mockResponse({}, 429, { 'retry-after': '1' });
      return mockResponse({ data: { ok: true } });
    },
    pause: async (ms) => waits.push(ms)
  });
  assert.deepEqual(await request('test-query', {}), { ok: true });
  assert.equal(calls, 3);
  assert.deepEqual(waits, [500, 1000]);
});

test('rejects partial responses, expired credentials, scopes and exhausted rate limits', async () => {
  const cases = [
    [mockResponse({ data: {}, errors: [{ message: 'private-context-test-token' }] }), /rejected/],
    [mockResponse({ error: 'test-token' }, 401), /HTTP 401/],
    [mockResponse({ data: {} }, 200, { 'x-oauth-scopes': 'repo, read:user' }), /public-only/],
    [mockResponse({}, 403, { 'x-ratelimit-remaining': '0' }), /rate-limited/],
    [mockResponse({ errors: [{ type: 'RATE_LIMITED' }] }), /rate-limited/],
    [new Response('unreadable'), /unreadable/]
  ];
  for (const [response, pattern] of cases) {
    const request = githubClient('test-token', {
      fetcher: async () => response,
      pause: async () => assert.fail('this error should not trigger a retry')
    });
    await assert.rejects(request('test-query', {}), (error) => {
      assert.match(error.message, pattern);
      assert.doesNotMatch(error.message, /test-token/);
      return true;
    });
  }
});

test('paginates both owned public repositories and their language lists', async () => {
  const calls = [];
  const request = async (query, variables) => {
    calls.push(variables);
    if (query.includes('WrappedActivity')) return { user: { contributionsCollection: collection } };
    if (query.includes('WrappedLanguages')) {
      return { node: repo('a', [language('Go', 25)]) };
    }
    assert.match(query, /ownerAffiliations: \[OWNER\], privacy: PUBLIC, isFork: false/);
    assert.doesNotMatch(query, /nameWithOwner|url|description/);
    return variables.after
      ? connection([repo('b', [language('Go', 10)])])
      : connection([repo('a', [language('TypeScript', 65)], next('lang-2'))], next('repo-2'));
  };
  const data = await fetchWrappedData(PROFILE, request, NOW);
  assert.equal(data.source, 'live');
  assert.equal(data.activity.contributions, 5);
  assert.deepEqual(data.languages, [
    { name: 'TypeScript', percentage: 65 },
    { name: 'Go', percentage: 35 }
  ]);
  assert.deepEqual(calls, [
    { login: 'sample-profile', from: '2026-01-01T00:00:00.000Z', to: NOW.toISOString() },
    { login: 'sample-profile', after: null },
    { id: 'a', after: 'lang-2' },
    { login: 'sample-profile', after: 'repo-2' }
  ]);
});

test('fails closed for private repositories and repeated cursors', async () => {
  const privatePage = connection([{ ...repo('a', []), visibility: 'PRIVATE' }]);
  const fixed = (page) => (query) => query.includes('WrappedActivity')
    ? { user: { contributionsCollection: collection } }
    : page;
  await assert.rejects(fetchWrappedData(PROFILE, fixed(privatePage), NOW), /outside the public/);
  await assert.rejects(fetchWrappedData(PROFILE, fixed(connection([], next('repeated'))), NOW), /repeated page cursor/);
});
