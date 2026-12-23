// The installed app, seen from outside: its process, its log and its version.

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Installer } from './builds.ts';
import { powershell, waitFor } from './machine.ts';

const IDENTIFIER = 'dk.aspit.elevgennemgang';
const PROCESS = 'elevgennemgang';

function folder(variable: 'APPDATA' | 'LOCALAPPDATA', ...parts: string[]) {
  const path = process.env[variable];
  if (!path) throw new Error(`${variable} is not set`);
  return join(path, ...parts);
}

const PROGRAM = folder('LOCALAPPDATA', 'Elevgennemgang', `${PROCESS}.exe`);
const LOG = folder('LOCALAPPDATA', IDENTIFIER, 'logs', 'Elevgennemgang.log');
const CONFIG_FOLDER = folder('APPDATA', IDENTIFIER);
const CONFIG = join(CONFIG_FOLDER, 'config.json');

/** What the app logs when it comes to open the file: the check remembers a
 * file that does not exist. */
const OPENS_THE_FILE = 'could not open the remembered file';

export class App {
  /** How much of the log earlier starts wrote. */
  #seen = 0;

  rememberMissingFile() {
    mkdirSync(CONFIG_FOLDER, { recursive: true });
    const databasePath = 'C:\\findes-ikke\\elevgennemgang.sqlite';
    const config = JSON.stringify({ databasePath });
    writeFileSync(CONFIG, config);
  }

  /** The version the app remembers that it tried to install. */
  triedVersion(): string | undefined {
    const config = JSON.parse(readFileSync(CONFIG, 'utf8')) as {
      lastUpdateAttempt?: { version: string } | null;
    };
    return config.lastUpdateAttempt?.version;
  }

  install({ path }: Installer) {
    execFileSync(path, ['/S']);
  }

  /** Starts the installer as the app does for an update. */
  installAsUpdate({ path }: Installer) {
    execFileSync(path, ['/S', '/UPDATE', '/R', '/ARGS']);
  }

  start() {
    this.#seen = this.#wholeLog().length;
    spawn(PROGRAM, { detached: true, stdio: 'ignore' }).unref();
  }

  stop() {
    powershell(`Stop-Process -Name ${PROCESS} -Force`);
  }

  /** Closes the window as the user does. */
  closeWindow() {
    powershell(`(Get-Process -Name ${PROCESS}).CloseMainWindow()`);
  }

  processes(): string[] {
    return powershell(
      `(Get-Process -Name ${PROCESS} -ErrorAction SilentlyContinue).Id`,
    )
      .split(/\s+/)
      .filter(Boolean);
  }

  installedVersion(): string {
    return powershell(`(Get-Item '${PROGRAM}').VersionInfo.ProductVersion`);
  }

  #wholeLog(): string {
    return existsSync(LOG) ? readFileSync(LOG, 'utf8') : '';
  }

  /** What was logged since the check last started the app. */
  log(): string {
    return this.#wholeLog().slice(this.#seen);
  }

  async waitForLog(text: string) {
    await waitFor(`"${text}" in the log`, () => this.log().includes(text));
  }

  /** Waits until the app opens the file, `after` something else it logs. */
  async opensTheFile(after = '') {
    await waitFor(`the app to open the file after "${after}"`, () => {
      const log = this.log();
      const from = log.indexOf(after);
      return from !== -1 && log.includes(OPENS_THE_FILE, from);
    });
  }
}
