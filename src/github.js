import { setTimeout as delay } from 'node:timers/promises';
import { summarizeActivity, yearRange } from './stats.js';

const ENDPOINT = 'https://api.github.com/graphql';
const ACTIVITY_QUERY = `query WrappedActivity($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      restrictedContributionsCount
      totalCommitContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
    }
  }
}`;

function retryDelay(response, attempt) {
  const retryAfter = response.headers.get('retry-after');
  if (!retryAfter) return 500 * 2 ** attempt;
  const seconds = Number(retryAfter);
  const wait = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - Date.now();
  return Number.isFinite(wait) ? Math.max(0, wait) : 500 * 2 ** attempt;
}

export function githubClient(token, { fetcher = fetch, pause = delay } = {}) {
  if (!token?.trim()) throw new Error('Set WRAPPED_GITHUB_TOKEN to a public-only GitHub token or use npm run demo.');
  return async function request(query, variables) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let response;
      try {
        response = await fetcher(ENDPOINT, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            'User-Agent': 'aditya-github-wrapped'
          },
          redirect: 'error',
          signal: AbortSignal.timeout(20_000),
          body: JSON.stringify({ query, variables })
        });
      } catch {
        if (attempt === 2) throw new Error('Unable to reach GitHub GraphQL. Check the network and try again.');
        await pause(500 * 2 ** attempt);
        continue;
      }

      if (response.headers.get('x-oauth-scopes')?.trim()) {
        throw new Error('Use a public-only GitHub token. Remove extra OAuth scopes from the data token.');
      }
      if (!response.ok) {
        const limited = response.status === 429 || (response.status === 403 &&
          (response.headers.has('retry-after') || response.headers.get('x-ratelimit-remaining') === '0'));
        const wait = retryDelay(response, attempt);
        if ((limited || response.status >= 500) && attempt < 2 && wait <= 15_000 &&
            response.headers.get('x-ratelimit-remaining') !== '0') {
          await pause(wait);
          continue;
        }
        if (limited) throw new Error('GitHub GraphQL is rate-limited. Refresh after the limit resets.');
        throw new Error(`GitHub GraphQL returned HTTP ${response.status}. Check the token and public API access.`);
      }

      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new Error('GitHub GraphQL returned an unreadable response.');
      }
      if (payload?.errors !== undefined && !Array.isArray(payload.errors)) {
        throw new Error('GitHub GraphQL returned an invalid error payload.');
      }
      if (payload?.errors?.length) {
        const rateLimited = payload.errors.some((error) => error?.type === 'RATE_LIMITED');
        if (rateLimited) throw new Error('GitHub GraphQL is rate-limited. Refresh after the limit resets.');
        throw new Error('GitHub GraphQL rejected the request. Check the login and API access. In Actions, configure WRAPPED_GITHUB_TOKEN if the repository token is denied.');
      }
      if (!payload?.data || typeof payload.data !== 'object') {
        throw new Error('GitHub GraphQL returned no data.');
      }
      return payload.data;
    }
  };
}

export async function fetchWrappedData(profile, request, now = new Date()) {
  const login = profile.githubUsername;
  const range = yearRange(profile.year, now);
  const { user } = await request(ACTIVITY_QUERY, { login, ...range });
  if (!user) throw new Error('GitHub could not find the configured public user.');
  const activity = summarizeActivity(user.contributionsCollection, range);
  return { activity, source: 'live' };
}
