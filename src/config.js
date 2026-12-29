import { readFile } from 'node:fs/promises';

function checkText(value, field, max, optional = false) {
  if (optional && value === undefined) return;
  if (typeof value !== 'string' || !value.trim() || value.length > max ||
      /[^\u0009\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(value)) {
    throw new Error(`config/profile.json: ${field} must be single-line text of 1–${max} characters.`);
  }
}

function checkList(value, field, max, checkEntry) {
  if (!Array.isArray(value) || value.length > max) {
    throw new Error(`config/profile.json: ${field} must be an array with up to ${max} entries.`);
  }
  value.forEach((entry, index) => checkEntry(entry, `${field}[${index}]`));
}

function checkObject(value, field) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`config/profile.json: ${field} must be an object.`);
  }
}

export function validateConfig(profile) {
  checkObject(profile, 'profile');
  if (typeof profile.githubUsername !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(profile.githubUsername) ||
      profile.githubUsername.length > 39) {
    throw new Error('config/profile.json: githubUsername must be a GitHub login.');
  }
  if (!Number.isInteger(profile.year) || profile.year < 2008 || profile.year > 9999) {
    throw new Error('config/profile.json: year must be a calendar year from 2008 onward.');
  }
  checkText(profile.displayName, 'displayName', 64);
  checkText(profile.wrappedName, 'wrappedName', 30);
  checkText(profile.intro, 'intro', 190);
  if (profile.portfolio !== undefined) {
    checkText(profile.portfolio, 'portfolio', 240);
    if (!URL.canParse(profile.portfolio)) throw new Error('config/profile.json: invalid portfolio URL.');
    const url = new URL(profile.portfolio);
    if (url.protocol !== 'https:' || url.username || url.password) {
      throw new Error('config/profile.json: use a public HTTPS portfolio URL.');
    }
  }
  checkText(profile.education, 'education', 120);
  checkList(profile.interests, 'interests', 6, (entry, field) => checkText(entry, field, 45));
  checkList(profile.projects, 'projects', 8, (entry, field) => {
    checkObject(entry, field);
    checkText(entry.name, `${field}.name`, 90);
    checkText(entry.description, `${field}.description`, 240, true);
    checkList(entry.technologies ?? [], `${field}.technologies`, 10, (value, name) => checkText(value, name, 35));
    checkList(entry.achievements ?? [], `${field}.achievements`, 5, (value, name) => checkText(value, name, 150));
  });
  if (profile.projects.length === 0) throw new Error('config/profile.json: add at least one project.');

  if (profile.career !== undefined) {
    const { enabled, entries } = profile.career ?? {};
    if (typeof enabled !== 'boolean') throw new Error('config/profile.json: career.enabled must be true or false.');
    checkList(entries ?? [], 'career.entries', 10, (entry, field) => {
      checkObject(entry, field);
      checkText(entry.role, `${field}.role`, 90);
      checkText(entry.organization, `${field}.organization`, 90, true);
      checkText(entry.period, `${field}.period`, 50, true);
      checkText(entry.description, `${field}.description`, 240, true);
    });
    if (enabled && !entries?.length) throw new Error('config/profile.json: add an entry to the enabled timeline.');
  }
  return profile;
}

export async function loadConfig(file) {
  const source = await readFile(file, 'utf8');
  let parsed;
  try {
    parsed = JSON.parse(source);
  } catch {
    throw new Error('config/profile.json contains invalid JSON.');
  }
  return validateConfig(parsed);
}
