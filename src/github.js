import { setTimeout as delay } from 'node:timers/promises';
import { summarizeActivity, summarizeLanguages, yearRange } from './stats.js';

const ENDPOINT = 'https://api.github.com/graphql';
const PAGE = 'pageInfo { hasNextPage endCursor }';
const LANGUAGES = `edges { size node { name } } ${PAGE}`;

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

const REPOSITORIES_QUERY = `query WrappedRepositories($login: String!, $after: String) {
  user(login: $login) {
    repositories(first: 25, after: $after, ownerAffiliations: [OWNER], privacy: PUBLIC, isFork: false) {
      ${PAGE}
      nodes { id visibility isFork languages(first: 50) { ${LANGUAGES} } }
    }
  }
}`;

const LANGUAGES_QUERY = `query WrappedLanguages($id: ID!, $after: String) {
  node(id: $id) {
    ... on Repository {
      visibility isFork languages(first: 50, after: $after) { ${LANGUAGES} }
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

function cursorFor(connection, seen) {
  const { hasNextPage, endCursor } = connection?.pageInfo ?? {};
  if (typeof hasNextPage !== 'boolean') throw new Error('GitHub returned incomplete pagination metadata.');
  if (!hasNextPage) return null;
  if (typeof endCursor !== 'string' || !endCursor || seen.has(endCursor)) {
    throw new Error('GitHub returned a missing or repeated page cursor.');
  }
  seen.add(endCursor);
  return endCursor;
}

function assertPublic(repository) {
  if (repository?.visibility !== 'PUBLIC' || repository.isFork !== false) {
    throw new Error('GitHub returned a repository outside the public, non-fork language scope.');
  }
}

async function languageEdges(request, login) {
  const edges = [];
  const repositoryCursors = new Set();
  const repositories = new Set();
  let after = null;
  do {
    const page = (await request(REPOSITORIES_QUERY, { login, after })).user?.repositories;
    if (!Array.isArray(page?.nodes)) throw new Error('GitHub returned an incomplete repository list.');
    for (const repository of page.nodes) {
      assertPublic(repository);
      if (typeof repository.id !== 'string' || !repository.id || repositories.has(repository.id)) {
        throw new Error('GitHub returned a missing or repeated repository ID.');
      }
      repositories.add(repository.id);
      const languageCursors = new Set();
      let { languages } = repository;
      while (true) {
        if (!Array.isArray(languages?.edges)) throw new Error('GitHub returned an incomplete language list.');
        edges.push(...languages.edges);
        const cursor = cursorFor(languages, languageCursors);
        if (!cursor) break;
        const { node } = await request(LANGUAGES_QUERY, { id: repository.id, after: cursor });
        assertPublic(node);
        ({ languages } = node);
      }
    }
    after = cursorFor(page, repositoryCursors);
  } while (after);
  return edges;
}

export async function fetchWrappedData(profile, request, now = new Date()) {
  const login = profile.githubUsername;
  const range = yearRange(profile.year, now);
  const { user } = await request(ACTIVITY_QUERY, { login, ...range });
  if (!user) throw new Error('GitHub could not find the configured public user.');
  const activity = summarizeActivity(user.contributionsCollection, range);
  const languages = summarizeLanguages(await languageEdges(request, login));
  return { activity, languages, source: 'live' };
}
