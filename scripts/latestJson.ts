// latest.json is the file an installed app reads the newest version from
// (features/auto-update.md). Run as a script, this writes the one for a
// release next to the signed installer that `tauri build` made.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Where `tauri build` puts the installer and its signature. */
export const INSTALLER_FOLDER = 'src-tauri/target/release/bundle/nsis';

/** The name `tauri build` gives the installer. */
export function installerName(version: string): string {
  return `Elevgennemgang_${version}_x64-setup.exe`;
}

interface Release {
  version: string;
  /** What is in the `.sig` file next to the installer. */
  signature: string;
  /** Where the installer is downloaded from. */
  url: string;
}

export function latestJson({ version, signature, url }: Release): string {
  const platforms = { 'windows-x86_64': { signature, url } };
  return `${JSON.stringify({ version, platforms }, null, 2)}\n`;
}

/** The address of a file in a release on GitHub. Not the API's address of
 * it: GitHub answers only 60 requests an hour there from one IP address,
 * which a whole school shares. */
function releaseFile(version: string, name: string): string {
  const repository = process.env.GITHUB_REPOSITORY;
  if (!repository) throw new Error('GITHUB_REPOSITORY is not set');
  return `https://github.com/${repository}/releases/download/v${version}/${name}`;
}

if (import.meta.main) {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as {
    version: string;
  };
  const name = installerName(version);
  const signature = readFileSync(join(INSTALLER_FOLDER, `${name}.sig`), 'utf8');
  writeFileSync(
    join(INSTALLER_FOLDER, 'latest.json'),
    latestJson({ version, signature, url: releaseFile(version, name) }),
  );
}
