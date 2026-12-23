/**
 * Localhost HTTPS Certificate Resolver for Microsoft Word Office.js Add-in
 *
 * Resolution order:
 *  1. Official Microsoft `office-addin-dev-certs` (~/.office-addin-dev-certs/localhost.{crt,key})
 *  2. Local LexCite self-signed SAN cert (~/.lexcite/certs/localhost.{crt,key}), auto-generated via openssl
 *     (on Windows, also checks Git for Windows' bundled openssl.exe; if unavailable, HTTP Studio still runs cleanly)
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

function findOpenSslBinary() {
  if (process.platform !== 'win32') return 'openssl';
  const candidates = [
    'openssl',
    'C:\\Program Files\\Git\\usr\\bin\\openssl.exe',
    'C:\\Program Files (x86)\\Git\\usr\\bin\\openssl.exe',
    'C:\\Program Files\\OpenSSL-Win64\\bin\\openssl.exe'
  ];
  for (const bin of candidates) {
    if (bin === 'openssl') {
      try {
        execFileSync('openssl', ['version'], { stdio: 'ignore' });
        return 'openssl';
      } catch { /* try absolute paths */ }
    } else if (fs.existsSync(bin)) {
      return bin;
    }
  }
  return null;
}

export function resolveHttpsCerts(dataDir) {
  // 1. Prefer Microsoft's official office-addin-dev-certs (trusted by macOS Keychain / Windows Cert Store)
  const officeDir = path.join(os.homedir(), '.office-addin-dev-certs');
  const officeCert = path.join(officeDir, 'localhost.crt');
  const officeKey = path.join(officeDir, 'localhost.key');
  if (fs.existsSync(officeCert) && fs.existsSync(officeKey)) {
    return {
      cert: fs.readFileSync(officeCert),
      key: fs.readFileSync(officeKey),
      source: 'office-addin-dev-certs',
      certPath: officeCert
    };
  }

  // 2. Local fallback certificate generated with openssl (includes SAN DNS:localhost, IP:127.0.0.1)
  const certDir = path.join(dataDir, 'certs');
  const certPath = path.join(certDir, 'localhost.crt');
  const keyPath = path.join(certDir, 'localhost.key');

  if (!fs.existsSync(certPath) || !fs.existsSync(keyPath)) {
    const opensslBin = findOpenSslBinary();
    if (!opensslBin) {
      throw new Error(
        'No local HTTPS certificate found yet. Run "Install for Microsoft Word" to install a trusted localhost certificate for Word.'
      );
    }
    fs.mkdirSync(certDir, { recursive: true });
    const confPath = path.join(certDir, 'openssl.cnf');
    fs.writeFileSync(
      confPath,
      [
        '[req]',
        'default_bits = 2048',
        'prompt = no',
        'default_md = sha256',
        'x509_extensions = v3_req',
        'distinguished_name = dn',
        '[dn]',
        'CN = localhost',
        'O = LexCite Local CA',
        '[v3_req]',
        'basicConstraints = CA:TRUE',
        'subjectAltName = @alt_names',
        '[alt_names]',
        'DNS.1 = localhost',
        'IP.1 = 127.0.0.1'
      ].join('\n')
    );
    execFileSync(opensslBin, [
      'req', '-x509', '-nodes', '-days', '825',
      '-newkey', 'rsa:2048',
      '-keyout', keyPath,
      '-out', certPath,
      '-config', confPath
    ], { stdio: 'ignore' });
  }

  return {
    cert: fs.readFileSync(certPath),
    key: fs.readFileSync(keyPath),
    source: 'lexcite-local-cert',
    certPath
  };
}
