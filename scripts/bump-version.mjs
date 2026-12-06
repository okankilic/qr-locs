#!/usr/bin/env node
/**
 * Post-commit version bump (run by .githooks/post-commit).
 *
 * Reads the conventional-commit prefix of HEAD's message:
 *   type!: ... or a "BREAKING CHANGE:" footer → major
 *   feat: ...                                → minor
 *   anything else                            → patch
 * and always increments the build number. Updates package.json, package-lock.json,
 * android/app/build.gradle and the iOS project, then amends them into the same commit.
 *
 * Opt out for one commit with SKIP_VERSION_BUMP=1.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

if (process.env.VERSION_BUMP_RUNNING === '1' || process.env.SKIP_VERSION_BUMP === '1') process.exit(0);

// Not during merges, rebases, cherry-picks or reverts.
for (const marker of ['MERGE_HEAD', 'rebase-merge', 'rebase-apply', 'CHERRY_PICK_HEAD', 'REVERT_HEAD']) {
  if (existsSync(git('rev-parse', '--git-path', marker))) process.exit(0);
}
// Not for amends (the user's own, which already carry a bump) or merge commits.
const reflog = git('reflog', '-1', '--format=%gs');
if (/^commit \((amend|merge)\)/.test(reflog)) process.exit(0);

const root = git('rev-parse', '--show-toplevel');
const files = {
  pkg: path.join(root, 'package.json'),
  lock: path.join(root, 'package-lock.json'),
  gradle: path.join(root, 'android/app/build.gradle'),
  pbxproj: path.join(root, 'ios/App/App.xcodeproj/project.pbxproj'),
};

// --- decide the bump -------------------------------------------------------
const message = git('log', '-1', '--format=%B');
const header = message.split(/\r?\n/)[0];
const conventional = header.match(/^(\w+)(\([^)]*\))?(!)?:/);
const bump =
  conventional?.[3] || /^BREAKING[ -]CHANGE:/m.test(message)
    ? 'major'
    : conventional?.[1] === 'feat'
      ? 'minor'
      : 'patch';

// --- read current values ---------------------------------------------------
const pkgText = readFileSync(files.pkg, 'utf8');
const pkg = JSON.parse(pkgText);
const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(pkg.version);
if (!match) fail(`package.json version "${pkg.version}" is not x.y.z`);
let [major, minor, patch] = match.slice(1).map(Number);
if (bump === 'major') [major, minor, patch] = [major + 1, 0, 0];
else if (bump === 'minor') [minor, patch] = [minor + 1, 0];
else patch += 1;
const version = `${major}.${minor}.${patch}`;

const gradleText = readFileSync(files.gradle, 'utf8');
const codeMatch = /versionCode\s+(\d+)/.exec(gradleText);
if (!codeMatch) fail('versionCode not found in android/app/build.gradle');
const build = Number(codeMatch[1]) + 1;

// --- compute every file first, then write (never leave a half-updated set) --
const outputs = new Map();
outputs.set(files.pkg, editJson(pkgText, (json) => {
  json.version = version;
}));
if (existsSync(files.lock)) {
  outputs.set(files.lock, editJson(readFileSync(files.lock, 'utf8'), (json) => {
    json.version = version;
    if (json.packages?.['']) json.packages[''].version = version;
  }));
}
outputs.set(files.gradle, replaceAll(files.gradle, [
  [/versionCode\s+\d+/g, `versionCode ${build}`],
  [/versionName\s+"[^"]*"/g, `versionName "${version}"`],
]));
outputs.set(files.pbxproj, replaceAll(files.pbxproj, [
  [/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${version};`],
  [/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${build};`],
]));
for (const [file, text] of outputs) writeFileSync(file, text);

// --- fold into the commit --------------------------------------------------
const changed = [...outputs.keys()];
execFileSync('git', ['add', '--', ...changed], { stdio: 'inherit' });
execFileSync('git', ['commit', '--amend', '--no-edit', '--no-verify', '--quiet'], {
  stdio: 'inherit',
  env: { ...process.env, VERSION_BUMP_RUNNING: '1' },
});
console.log(`version ${version} (build ${build}) [${bump}]`);

// --- helpers ---------------------------------------------------------------
function editJson(text, mutate) {
  const json = JSON.parse(text);
  mutate(json);
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  return JSON.stringify(json, null, 2).replace(/\n/g, eol) + (/\r?\n$/.test(text) ? eol : '');
}

function replaceAll(file, rules) {
  let text = readFileSync(file, 'utf8');
  for (const [pattern, replacement] of rules) {
    if (!pattern.test(text)) fail(`${pattern} not found in ${path.relative(root, file)}`);
    pattern.lastIndex = 0;
    text = text.replace(pattern, replacement);
  }
  return text;
}

function fail(msg) {
  console.error(`bump-version: ${msg} (commit kept, version not bumped)`);
  process.exit(1);
}
