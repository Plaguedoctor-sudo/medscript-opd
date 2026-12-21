import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const server = fs.readFileSync(path.join(process.cwd(), 'server.js'), 'utf8');

describe('Next.js internal server isolation', () => {
  it('binds internal HTTPS and HTTP upstreams to loopback only', () => {
    expect(server).toContain("httpsServer.listen(0, '127.0.0.1'");
    expect(server).toContain("httpServer.listen(0, '127.0.0.1'");
    expect(server).not.toContain('httpsServer.listen(0, \'0.0.0.0\'');
    expect(server).not.toContain('httpServer.listen(0, \'0.0.0.0\'');
  });

  it('binds only the hardened gateway to the LAN interface', () => {
    expect(server).toContain('gateway.listen(port, \'0.0.0.0\'');
  });
});
