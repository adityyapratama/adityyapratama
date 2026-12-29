import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { generate, updateReadme } from '../src/generate.js';

const profile = JSON.parse(await readFile(new URL('../config/profile.json', import.meta.url), 'utf8'));
const outside = '<!-- personal header -->\n<!-- WRAPPED:START -->\n<!-- WRAPPED:END -->\n\nPersonal footer.\n';

async function fixture(t, changes = {}) {
  const root = await mkdtemp(join(tmpdir(), 'wrapped-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'config'));
  await writeFile(join(root, 'config/profile.json'), JSON.stringify({ ...profile, ...changes }));
  await writeFile(join(root, 'README.md'), outside);
  return root;
}

async function snapshot(root, folder) {
  const path = join(root, folder);
  const files = (await readdir(path)).sort();
  return Promise.all(files.map(async (name) => [name, await readFile(join(path, name), 'utf8')]));
}

test('demo is deterministic and uses accessible, escaped, self-contained SVGs', async (t) => {
  const root = await fixture(t, { projects: [{ name: 'A & B <test> "project"', achievements: ['More & less'] }] });
  await generate({ root, mode: 'demo' });
  const files = Object.fromEntries(await snapshot(root, 'docs/demo'));
  assert.equal(Object.keys(files).length, 5);
  for (const [name, svg] of Object.entries(files)) {
    if (!name.endsWith('.svg')) continue;
    assert.match(svg, /viewBox="0 0 840 \d+"/);
    assert.match(svg, /<title id="title">/);
    assert.match(svg, /<desc id="description">/);
    assert.match(svg, /prefers-reduced-motion: no-preference/);
    assert.doesNotMatch(svg, /<script|foreignObject|<test>|url\(https?:/i);
  }
  assert.match(files['projects.svg'], /A &amp; B &lt;test&gt; &quot;project&quot;/);
  assert.match(files['projects.svg'], /More &amp; less/);
  assert.match(files['activity.svg'], /SAMPLE DATA/);
  assert.equal(files['languages.svg'], undefined);
  assert.doesNotMatch(files['README.md'], /languages\.svg/);
  assert.match(files['README.md'], /Engineering interests/);
  assert.equal(await readFile(join(root, 'README.md'), 'utf8'), outside);
  assert.equal(await generate({ root, mode: 'demo' }), 0);
});

test('failure on the activity request preserves every previous profile file', async (t) => {
  const root = await fixture(t);
  await generate({ root, mode: 'placeholder' });
  const before = await snapshot(root, 'assets/wrapped');
  const readme = await readFile(join(root, 'README.md'), 'utf8');
  const request = async () => {
    throw new Error('Temporary GitHub API failure');
  };
  const now = new Date('2026-12-29T00:00:00Z');
  await assert.rejects(generate({ root, request, now }), /Temporary/);
  assert.deepEqual(await snapshot(root, 'assets/wrapped'), before);
  assert.equal(await readFile(join(root, 'README.md'), 'utf8'), readme);
});

test('successful refresh publishes live-format cards, preserves README sections and handles disabled career', async (t) => {
  const root = await fixture(t);
  await generate({ root, mode: 'placeholder' });
  await writeFile(join(root, 'config/profile.json'), JSON.stringify({ ...profile, career: { enabled: false } }));
  const request = async () => ({
    user: {
      contributionsCollection: {
        restrictedContributionsCount: 0,
        totalCommitContributions: 1,
        totalPullRequestContributions: 0,
        totalPullRequestReviewContributions: 0,
        contributionCalendar: {
          totalContributions: 2,
          weeks: [{ contributionDays: [{ date: '2026-12-28', contributionCount: 2 }] }]
        }
      }
    }
  });
  const now = new Date('2026-12-29T00:00:00Z');
  await generate({ root, request, now });
  const output = Object.fromEntries(await snapshot(root, 'assets/wrapped'));
  const readme = await readFile(join(root, 'README.md'), 'utf8');
  assert.match(readme, /^<!-- personal header -->/);
  assert.match(readme, /Personal footer\.\n$/);
  assert.match(readme, /2 contributions, 1 commit/);
  assert.doesNotMatch(readme, /career\.svg|SAMPLE DATA/);
  assert.equal(output['career.svg'], undefined);
  assert.equal(output['languages.svg'], undefined);
  assert.doesNotMatch(readme, /languages\.svg/);
  assert.equal(await generate({ root, request, now }), 0);
  await assert.rejects(generate({ root, mode: 'placeholder' }), /would replace an existing card/);
});

test('README replacement requires an unambiguous managed block', () => {
  assert.throws(() => updateReadme('# User content\n', '<img>'), /markers/);
  assert.throws(() => updateReadme(outside + outside, '<img>'), /markers/);
  assert.match(updateReadme(outside.replaceAll('\n', '\r\n'), '<img>'), /\r\n<img>\r\n/);
});

test('project title, details and portfolio link survive long rows and special characters', async (t) => {
  const root = await fixture(t, {
    portfolio: 'https://example.org/projects?source=github&view=all',
    projects: [{
      name: 'Curriculum documentation and learning outcomes',
      description: 'Academic program catalog with a detailed overview of courses.',
      technologies: ['HTML', 'CSS'],
      achievements: ['Shared with 3 faculties']
    }, { name: 'Second project' }]
  });
  await generate({ root, mode: 'demo' });
  const files = Object.fromEntries(await snapshot(root, 'docs/demo'));
  assert.match(files['README.md'], /href="https:\/\/example.org\/projects\?source=github&amp;view=all"/);
  const svg = files['projects.svg'];
  assert.match(svg, /HTML · CSS/);
  const position = (label) => Number(svg.match(new RegExp('y="(\\d+)"[^>]*>' + label + '<'))[1]);
  assert.ok(position('Second project') > position('Shared with 3 faculties') + 30);
});
