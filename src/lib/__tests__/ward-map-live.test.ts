import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const page = fs.readFileSync(path.join(process.cwd(), 'src/app/wards/map/page.tsx'), 'utf8');
const actions = fs.readFileSync(path.join(process.cwd(), 'src/app/wards/actions.ts'), 'utf8');

describe('live ward map', () => {
  it('loads wards and beds from authoritative server data', () => {
    expect(page).toContain('getWardMapDataAction()');
    expect(page).not.toContain('mockWards');
    expect(page).not.toContain('mockBeds');
    expect(page).not.toContain('Math.random()');
    expect(actions).toContain('hospitalBeds');
    expect(actions).toContain('ipdAdmissions');
    expect(actions).toContain("requirePermission('ipd:view')");
  });
});
