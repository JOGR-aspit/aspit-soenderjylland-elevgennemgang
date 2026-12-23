// Stands in for the project's GitHub releases.

import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:https';

import { latestJson } from '../latestJson.ts';
import type { Installer } from './builds.ts';

const PORT = 8443;
const ADDRESS = `https://localhost:${String(PORT)}`;

export const LATEST = `${ADDRESS}/latest.json`;

export class Releases {
  readonly #server: Server;
  #latest = '';
  #installer = Buffer.alloc(0);

  constructor(certificate: { path: string; passphrase: string }) {
    const { path, passphrase } = certificate;
    this.#server = createServer(
      { pfx: readFileSync(path), passphrase },
      ({ url }, response) => {
        response.end(url === '/latest.json' ? this.#latest : this.#installer);
      },
    );
  }

  /** Makes `installer` the newest version, announced as `version`. */
  publish(version: string, { path, signature }: Installer) {
    this.#installer = readFileSync(path);
    this.#latest = latestJson({
      version,
      signature,
      url: `${ADDRESS}/installer.exe`,
    });
  }

  async open(): Promise<void> {
    await new Promise<void>((resolve) => {
      this.#server.listen(PORT, resolve);
    });
  }

  close() {
    this.#server.close();
    this.#server.closeAllConnections();
  }
}
