import { mkdtemp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { demoData } from './demo.js';
import { fetchWrappedData, githubClient } from './github.js';
import { activityCard } from './svg/activity.js';
import { escapeXml } from './svg/base.js';
import { careerCard, heroCard, projectCard } from './svg/profile.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const START = '<!-- WRAPPED:START -->';
const END = '<!-- WRAPPED:END -->';

async function readOptional(file) {
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function renderCards(profile, data) {
  const cards = new Map([
    ['hero.svg', heroCard(profile)],
    ['activity.svg', activityCard(data.activity, profile.year, data.source)],
    ['projects.svg', projectCard(profile.projects, profile.portfolio)]
  ]);
  if (profile.career?.enabled) cards.set('career.svg', careerCard(profile.career.entries));
  return cards;
}

function profileBlock(cards, directory, { interests, portfolio }) {
  const images = [...cards].map(([file, { alt }]) => {
    const image = `<img src="${directory}${file}" width="100%" alt="${escapeXml(alt)}">`;
    if (file === 'projects.svg' && portfolio) {
      return `<p><a href="${escapeXml(portfolio)}">${image}</a></p>`;
    }
    return `<p>${image}</p>`;
  }).join('\n\n');
  if (!interests.length) return images;
  return [
    images,
    '<details>',
    '<summary>Engineering interests</summary>',
    '<p>' + interests.map(escapeXml).join(' · ') + '</p>',
    '</details>'
  ].join('\n\n');
}

export function updateReadme(previous, images) {
  const start = previous.indexOf(START);
  const end = previous.indexOf(END);
  if (start < 0 || end < start || previous.indexOf(START, start + START.length) !== -1 ||
      previous.indexOf(END, end + END.length) !== -1) {
    throw new Error('README.md needs one ordered pair of WRAPPED:START and WRAPPED:END markers.');
  }
  const eol = previous.includes('\r\n') ? '\r\n' : '\n';
  const body = [START, '', images, '', END].join('\n').replaceAll('\n', eol);
  return previous.slice(0, start) + body + previous.slice(end + END.length);
}

async function writeOutputs(root, outputs, removeFile, initialize) {
  const changed = [];
  for (const [file, contents] of outputs) {
    const existing = await readOptional(join(root, file));
    if (existing === contents) continue;
    if (initialize && existing !== null && file.endsWith('.svg')) {
      throw new Error('Placeholder generation would replace an existing card. Use authenticated generation to update profile assets.');
    }
    changed.push([file, contents]);
  }
  const remove = removeFile && await readOptional(join(root, removeFile)) !== null;
  if (!changed.length && !remove) return 0;
  if (initialize && remove) throw new Error('Placeholder generation would remove an existing career card.');

  const staging = await mkdtemp(join(root, '.wrapped-'));
  try {
    for (const [file, contents] of changed) {
      const pending = join(staging, file);
      await mkdir(dirname(pending), { recursive: true });
      await writeFile(pending, contents);
    }
    for (const [file] of changed) {
      const target = join(root, file);
      await mkdir(dirname(target), { recursive: true });
      await rename(join(staging, file), target);
    }
    if (remove) await rm(join(root, removeFile), { force: true });
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
  return changed.length + Number(Boolean(remove));
}

export async function generate({ root = ROOT, mode = 'live', request, now, token } = {}) {
  if (!['live', 'demo', 'placeholder'].includes(mode)) throw new Error('Unknown generation mode.');
  const profile = await loadConfig(join(root, 'config/profile.json'));
  const isDemo = mode === 'demo';
  const directory = isDemo ? 'docs/demo/' : 'assets/wrapped/';
  const readme = isDemo ? null : await readOptional(join(root, 'README.md'));
  if (!isDemo && readme === null) throw new Error('README.md is missing.');

  let data;
  switch (mode) {
    case 'demo':
      data = demoData(profile.year);
      break;
    case 'placeholder':
      data = { activity: null, source: 'placeholder' };
      break;
    default:
      data = await fetchWrappedData(profile, request ?? githubClient(token), now);
  }

  const cards = renderCards(profile, data);
  const outputs = new Map([...cards].map(([file, { svg }]) => [`${directory}${file}`, svg]));
  if (isDemo) {
    outputs.set(`${directory}README.md`, [
      '# GitHub Wrapped demo',
      '',
      'The GitHub activity card uses sample data. The other cards use the public profile configuration.',
      '',
      profileBlock(cards, './', profile),
      ''
    ].join('\n'));
  } else {
    outputs.set('README.md', updateReadme(readme, profileBlock(cards, directory, profile)));
  }
  const obsolete = cards.has('career.svg') ? null : `${directory}career.svg`;
  return writeOutputs(root, outputs, obsolete, mode === 'placeholder');
}

async function main(args) {
  if (args.length > 1 || (args.length && !['--demo', '--placeholder'].includes(args[0]))) {
    throw new Error('Usage: node src/generate.js [--demo|--placeholder]');
  }
  const mode = args[0]?.slice(2) ?? 'live';
  const token = process.env.WRAPPED_GITHUB_TOKEN?.trim() ||
    (process.env.GITHUB_ACTIONS === 'true' ? process.env.GITHUB_TOKEN : undefined);
  const changed = await generate({ mode, token });
  console.log(changed ? `Updated ${changed} files (${mode}).` : `Generated files are up to date (${mode}).`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`Wrapped: ${error.message}`);
    process.exitCode = 1;
  });
}
