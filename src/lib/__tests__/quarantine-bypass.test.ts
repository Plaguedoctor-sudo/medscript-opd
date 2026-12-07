import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const server = fs.readFileSync(path.join(process.cwd(), 'server.js'), 'utf8');

describe('quarantine enforcement without loopback immunity', () => {
  it('applies the quarantine check to every source IP', () => {
    expect(server).toContain('if (checkQuarantine(cleanIp)) {');
    expect(server).not.toContain("if (cleanIp !== '127.0.0.1' && cleanIp !== '::1' && cleanIp !== 'localhost') {\n    if (checkQuarantine(cleanIp)) {");
  });

  it('records loopback quarantine events rather than ignoring them', () => {
    const sentinel = fs.readFileSync(path.join(process.cwd(), 'src/lib/military-sentinel.ts'), 'utf8');
    expect(sentinel).toContain('INSERT INTO quarantined_ips');
    expect(sentinel).not.toContain('return; // loopback');
  });
});
