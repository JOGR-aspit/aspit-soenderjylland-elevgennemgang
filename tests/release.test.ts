// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { installerName, latestJson } from '../scripts/latestJson.ts';

const workflows = new URL('../.github/workflows/', import.meta.url);

function workflow(name: string): string {
  return readFileSync(new URL(name, workflows), 'utf8');
}

describe('the signing key (ARCHITECTURE.md)', () => {
  it('goes only to the step of the release that builds the installer', () => {
    const steps = readdirSync(workflows)
      .flatMap((name) => workflow(name).split(/\n {6}- /))
      .filter((step) => step.includes('secrets.TAURI_SIGNING_PRIVATE_KEY'));

    expect(steps).toHaveLength(1);
    expect(steps[0]).toContain('run: npm run tauri build');
    expect(steps[0]).not.toContain('uses:');
  });

  it('is in a workflow whose actions are pinned to commits', () => {
    const actions = [...workflow('release.yml').matchAll(/uses: (.*)/g)]
      .map(([, action]) => action ?? '')
      .filter((action) => !action.startsWith('./'));

    expect(actions).not.toHaveLength(0);
    for (const action of actions) {
      expect(action).toMatch(/^[\w-]+\/[\w-]+@[0-9a-f]{40} # v[\d.]+$/);
    }
  });
});

describe('the update check', () => {
  it('passes before a release is drafted', () => {
    const release = workflow('release.yml');

    expect(release).toContain('uses: ./.github/workflows/update-check.yml');
    expect(release).toContain('needs: update-check');
  });
});

describe('latest.json', () => {
  it('gives the version, and where its installer for Windows is', () => {
    const url = `https://example.com/${installerName('0.4.0')}`;

    expect(
      JSON.parse(latestJson({ version: '0.4.0', signature: 'signed', url })),
    ).toEqual({
      version: '0.4.0',
      platforms: {
        'windows-x86_64': {
          signature: 'signed',
          url: 'https://example.com/Elevgennemgang_0.4.0_x64-setup.exe',
        },
      },
    });
  });
});
