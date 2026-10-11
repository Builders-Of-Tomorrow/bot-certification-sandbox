import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { constants } from 'node:fs';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

async function fileExists(path) {
  try {
    await access(new URL(`../${path}`, import.meta.url), constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

test('public registration is disabled and /register redirects to login', async () => {
  const app = await read('src/App.jsx');
  assert.match(app, /<Route path="\/register" element={<Navigate to="\/login" replace \/>} \/>/);
  assert.doesNotMatch(app, /import Register from/);
  assert.doesNotMatch(app, /<Route path="\/register" element={<Register/);
  assert.equal(await fileExists('src/pages/Register.jsx'), false);
});

test('login page is invite-only and exposes no create-account path', async () => {
  const login = await read('src/pages/Login.jsx');
  assert.match(login, /Access is invite-only/);
  assert.doesNotMatch(login, /to=["'{]*\/register/i);
  assert.doesNotMatch(login, /Create one/i);
  assert.doesNotMatch(login, /Sign up/i);
});

test('old referral signup component is removed from Missions and source tree', async () => {
  const missions = await read('src/pages/Missions.jsx');
  assert.doesNotMatch(missions, /ReferralPrompt/);
  assert.doesNotMatch(missions, /\/register\?ref/);
  assert.equal(await fileExists('src/components/bot/ReferralPrompt.jsx'), false);
});

test('CSV prospect import stays wired to the selected business profile', async () => {
  const dialog = await read('src/components/leadsheet/ImportLeadsDialog.jsx');
  assert.match(dialog, /accept="\.csv,text\/csv"/);
  assert.match(dialog, /Required column:\s*<strong>business_name<\/strong>/);
  assert.match(dialog, /base44\.functions\.invoke\("importLeadsFromCsv",\s*\{\s*file_url,\s*business_profile_id:\s*profileId\s*\}\)/);
  assert.match(dialog, /if \(!file \|\| !profileId\) return;/);
});

test('CSV release fixture contains two valid test prospects and one invalid row', async () => {
  const csv = await read('tests/fixtures/prospect-import-contract.csv');
  const lines = csv.trimEnd().split(/\r?\n/);
  assert.equal(lines.length, 4);
  assert.equal(lines[0].split(',')[0], 'business_name');
  assert.match(lines[1], /^BOT_TEST_CSV_FULL,/);
  assert.match(lines[2], /^BOT_TEST_CSV_MINIMAL,/);
  assert.match(lines[3], /^,/);
});

test('five-prospect CSV dry-run fixture is valid, unique, and clearly test-only', async () => {
  const csv = await read('tests/fixtures/prospect-import-five.csv');
  const lines = csv.trimEnd().split(/\r?\n/);
  assert.equal(lines.length, 6);
  const header = lines[0].split(',');
  assert.equal(header[0], 'business_name');
  assert.equal(header.includes('lead_source'), true);
  const names = lines.slice(1).map((line) => line.split(',')[0]);
  assert.deepEqual(names, [
    'BOT_TEST_CSV_01',
    'BOT_TEST_CSV_02',
    'BOT_TEST_CSV_03',
    'BOT_TEST_CSV_04',
    'BOT_TEST_CSV_05',
  ]);
  assert.equal(new Set(names).size, 5);
  for (const line of lines.slice(1)) {
    const cols = line.split(',');
    assert.equal(cols[7], 'csv_test');
    assert.equal(cols[8], 'new_lead');
    assert.match(cols[3], /@example\.invalid$/);
    assert.match(cols[6], /^https:\/\/example\.invalid\//);
  }
});
