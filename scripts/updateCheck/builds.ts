// The builds the update check tries: the app as it is released, except for
// its version, where it looks for updates and whose key it trusts.

import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { INSTALLER_FOLDER, installerName } from '../latestJson.ts';

const TAURI = resolve('node_modules/@tauri-apps/cli/tauri.js');
const PASSWORD = 'throwaway';

/** An installer and the signature it is offered with. */
export interface Installer {
  path: string;
  signature: string;
}

function tauri(args: string[], env: NodeJS.ProcessEnv = {}) {
  execFileSync(process.execPath, [TAURI, ...args], {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}

export class Builds {
  readonly #folder: string;
  readonly #address: string;

  /** Builds go into `folder` and look for updates at `address`. */
  constructor(folder: string, address: string) {
    this.#folder = folder;
    this.#address = address;
    for (const key of ['trusted', 'other']) {
      tauri([
        'signer',
        'generate',
        '--ci',
        ...['--password', PASSWORD],
        ...['--write-keys', join(folder, key)],
      ]);
    }
  }

  /** The app as `version`, signed with the key the builds trust. */
  build(version: string): Installer {
    const pubkey = readFileSync(join(this.#folder, 'trusted.pub'), 'utf8');
    const settings = join(this.#folder, 'settings.json');
    const updater = { endpoints: [this.#address], pubkey: pubkey.trim() };
    writeFileSync(settings, JSON.stringify({ version, plugins: { updater } }));
    tauri(['build', '--config', settings], {
      TAURI_SIGNING_PRIVATE_KEY: join(this.#folder, 'trusted'),
      TAURI_SIGNING_PRIVATE_KEY_PASSWORD: PASSWORD,
    });
    const path = join(INSTALLER_FOLDER, installerName(version));
    return { path, signature: readFileSync(`${path}.sig`, 'utf8') };
  }

  /** A copy of the program at `path`, signed as `version`. */
  sign(path: string, version: string, key: 'trusted' | 'other'): Installer {
    const folder = join(this.#folder, `${key}-${version}`);
    mkdirSync(folder);
    const copy = join(folder, installerName(version));
    copyFileSync(path, copy);
    tauri([
      'signer',
      'sign',
      ...['--private-key-path', join(this.#folder, key)],
      ...['--password', PASSWORD],
      ...['--app-version', version],
      copy,
    ]);
    return { path: copy, signature: readFileSync(`${copy}.sig`, 'utf8') };
  }
}
