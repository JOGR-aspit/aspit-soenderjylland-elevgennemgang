// What the update check needs from Windows.

import { execFileSync } from 'node:child_process';

export function powershell(script: string): string {
  return execFileSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', script],
    { encoding: 'utf8' },
  ).trim();
}

/** Waits until `check` gives something else than false, null or undefined. */
export async function waitFor<T>(
  what: string,
  check: () => T | false | null | undefined,
  seconds = 60,
): Promise<T> {
  const end = Date.now() + seconds * 1000;
  for (;;) {
    const result = check();
    if (result !== false && result !== null && result !== undefined) {
      return result;
    }
    if (Date.now() > end) {
      throw new Error(`Waited ${String(seconds)} seconds for ${what}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

const PASSWORD = 'throwaway';

/** Makes a certificate for localhost that Windows trusts, as it trusts
 * GitHub's, so the app needs no weaker setting to be tried. */
export function trustedCertificate(path: string): {
  path: string;
  passphrase: string;
} {
  powershell(`
    $ErrorActionPreference = 'Stop'
    $certificate = New-SelfSignedCertificate -DnsName localhost -CertStoreLocation Cert:\\LocalMachine\\My
    $password = ConvertTo-SecureString ${PASSWORD} -AsPlainText -Force
    Export-PfxCertificate -Cert $certificate -FilePath '${path}' -Password $password -CryptoAlgorithmOption AES256_SHA256 | Out-Null
    $roots = New-Object System.Security.Cryptography.X509Certificates.X509Store('Root', 'LocalMachine')
    $roots.Open('ReadWrite')
    $roots.Add($certificate)
    $roots.Close()
  `);
  return { path, passphrase: PASSWORD };
}
