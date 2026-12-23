// Stands in for the project's GitHub releases.

import { readFileSync } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { createServer, type Server } from 'node:https';

import { latestJson } from '../latestJson.ts';
import type { Installer } from './builds.ts';

const PORT = 8443;
const ADDRESS = `https://localhost:${String(PORT)}`;

export const LATEST = `${ADDRESS}/latest.json`;

type Answer = (response: ServerResponse) => void;

/** Sends half of `file`, and calls `then` in place of sending the rest. */
function half(file: Buffer, then: Answer): Answer {
  return (response) => {
    response.setHeader('Content-Length', file.length);
    response.write(file.subarray(0, file.length / 2), () => {
      then(response);
    });
  };
}

export class Releases {
  readonly #server: Server;
  #latest: Answer = (response) => response.end();
  #installer: Answer = (response) => response.end();

  constructor(certificate: { path: string; passphrase: string }) {
    const { path, passphrase } = certificate;
    this.#server = createServer(
      { pfx: readFileSync(path), passphrase },
      ({ url }, response) => {
        const answer = url === '/latest.json' ? this.#latest : this.#installer;
        answer(response);
      },
    );
  }

  /** Makes `installer` the newest version, announced as `version`. */
  publish(version: string, { path, signature }: Installer) {
    const file = readFileSync(path);
    this.#installer = (response) => response.end(file);
    this.answer(
      200,
      latestJson({ version, signature, url: `${ADDRESS}/installer.exe` }),
    );
  }

  /** Answers with `text` when asked for the newest version. */
  answer(status: number, text: string) {
    this.#latest = (response) => response.writeHead(status).end(text);
  }

  /** Publishes `installer`, but cuts each download off half way. */
  publishCutOff(version: string, installer: Installer) {
    this.publish(version, installer);
    this.#installer = half(readFileSync(installer.path), (response) => {
      response.destroy();
    });
  }

  /** Publishes `installer`, but no download gets further than half way. */
  publishStuck(version: string, installer: Installer) {
    this.publish(version, installer);
    this.#installer = half(readFileSync(installer.path), () => undefined);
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
