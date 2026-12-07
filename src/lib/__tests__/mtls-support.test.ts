import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const server = fs.readFileSync(path.join(process.cwd(), 'server.js'), 'utf8');

describe('optional LAN mutual TLS', () => {
  it('requires signed client certificates when a CA is configured', () => {
    expect(server).toContain('MEDSCRIPT_CLIENT_CA_PATH');
    expect(server).toContain('httpsOptions.requestCert = true');
    expect(server).toContain('httpsOptions.rejectUnauthorized = true');
    expect(server).toContain('httpsOptions.ca = fs.readFileSync');
  });
});
