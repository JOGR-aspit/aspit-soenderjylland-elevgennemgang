// Tries updates on Windows from start to end (features/auto-update.md AC-1
// and AC-4): installs an older build, offers it versions from this computer
// in place of GitHub, and looks at what runs afterwards. A mistake in the
// updater is the one mistake an update cannot correct, so this runs before
// each release. It installs the app and trusts a certificate, so it runs only
// on GitHub's throwaway machines.

import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { App } from './app.ts';
import { Builds } from './builds.ts';
import { powershell, trustedCertificate, waitFor } from './machine.ts';
import { LATEST, Releases } from './releases.ts';

if (process.platform !== 'win32' || !process.env.GITHUB_ACTIONS) {
  throw new Error('The update check runs only on GitHub, on Windows.');
}

const OLDER = '0.0.1';
const NEWER = '0.0.2';
const FAILING = '0.0.3';
const NOT_SIGNED = 'the download is not signed for this version';

const folder = mkdtempSync(join(tmpdir(), 'update-check-'));
const builds = new Builds(folder, LATEST);
const older = builds.build(OLDER);
const newer = builds.build(NEWER);
const releases = new Releases(trustedCertificate(join(folder, 'server.pfx')));
const app = new App();

async function step(what: string, check: () => Promise<void>) {
  console.log(what);
  try {
    await check();
  } catch (error) {
    console.log(`The app logged:\n${app.log()}`);
    throw error;
  }
}

/** The app is still open in the older version, and nothing was installed. */
function assertNotUpdated() {
  assert.equal(app.processes().length, 1);
  assert.equal(app.installedVersion(), OLDER);
  app.stop();
}

app.rememberMissingFile();
app.install(older);

await step('Without internet, the app opens the file.', async () => {
  app.start();
  await app.opensTheFile('could not look for an update');
  assertNotUpdated();
});

await releases.open();

await step('With no newer version, it opens the file.', async () => {
  releases.publish(OLDER, older);
  app.start();
  await app.opensTheFile();
  assertNotUpdated();
});

const UNREADABLE = [
  { what: 'no latest.json', status: 404, text: 'Not Found' },
  { what: 'a page instead of latest.json', status: 200, text: '<html></html>' },
  {
    what: 'no installer for Windows',
    status: 200,
    text: JSON.stringify({ version: NEWER, platforms: {} }),
  },
];
for (const { what, status, text } of UNREADABLE) {
  await step(`With ${what}, it opens the file.`, async () => {
    releases.answer(status, text);
    app.start();
    await app.opensTheFile('the answer from GitHub cannot be read');
    assertNotUpdated();
  });
}

await step('A download that is cut off is no attempt.', async () => {
  releases.publishCutOff(NEWER, newer);
  app.start();
  await app.opensTheFile('could not install the update');
  assertNotUpdated();
  assert.equal(app.triedVersion(), undefined);
});

await step('Closing the window stops the download.', async () => {
  releases.publishStuck(NEWER, newer);
  app.start();
  await app.waitForLog(`found version ${NEWER}`);
  app.closeWindow();
  // Sooner than the 20 seconds after which the app drops the download.
  await waitFor('the app to close', () => app.processes().length === 0, 10);
  assert.equal(app.installedVersion(), OLDER);
  assert.equal(app.triedVersion(), undefined);
});

await step('An update signed with another key is refused.', async () => {
  releases.publish(NEWER, builds.sign(newer.path, NEWER, 'other'));
  app.start();
  await app.opensTheFile(NOT_SIGNED);
  assertNotUpdated();
});

await step('An older version announced as a new one is refused.', async () => {
  releases.publish(NEWER, older);
  app.start();
  await app.opensTheFile(NOT_SIGNED);
  assertNotUpdated();
});

await step('A failing installer is tried once a day.', async () => {
  // A program that ends with an error, whatever it is asked.
  const program = 'C:\\Windows\\System32\\where.exe';
  releases.publish(FAILING, builds.sign(program, FAILING, 'trusted'));
  app.start();
  await app.waitForLog(`starting the installer of version ${FAILING}`);
  await waitFor('the app to close', () => app.processes().length === 0);

  app.start();
  await app.opensTheFile(`version ${FAILING} was already tried today`);
  assertNotUpdated();
});

await step('A newer version is installed and opens again.', async () => {
  const shortcut = join(
    powershell("[Environment]::GetFolderPath('Desktop')"),
    'Elevgennemgang.lnk',
  );
  rmSync(shortcut);
  releases.publish(NEWER, newer);
  app.start();
  await app.opensTheFile(`starting the installer of version ${NEWER}`);
  assert.equal(app.processes().length, 1);
  assert.equal(app.installedVersion(), NEWER);
  assert.ok(!existsSync(shortcut), 'a deleted shortcut stays deleted');
  app.stop();
});

await step('The installer closes a running app and starts it.', async () => {
  app.install(older);
  releases.publish(OLDER, older);
  app.start();
  await app.opensTheFile();
  const [running] = app.processes();
  app.installAsUpdate(newer);
  const [started] = await waitFor('the newer version to start', () => {
    const processes = app.processes();
    return processes.length === 1 && processes[0] !== running && processes;
  });
  assert.ok(started);
  assert.equal(app.installedVersion(), NEWER);
  app.stop();
});

releases.close();
console.log('Updates work.');
