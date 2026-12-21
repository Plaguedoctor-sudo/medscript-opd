import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const dbSource = fs.readFileSync(path.join(process.cwd(), 'src/db/index.ts'), 'utf8');
const actions = fs.readFileSync(path.join(process.cwd(), 'src/app/cctv/actions.ts'), 'utf8');

describe('real CCTV streams only', () => {
  it('does not seed simulated cameras by default', () => {
    expect(dbSource).toContain("process.env.MEDSCRIPT_ALLOW_SIMULATED_CCTV === 'true'");
    expect(dbSource).not.toContain("stream_url TEXT NOT NULL DEFAULT 'simulated:icu'");
    expect(actions).toContain('Simulated or empty camera streams are not permitted.');
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['cctv:verify-sources']).toContain('verify-cctv-sources.ts');
  });
});
