import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const review = fs.readFileSync(path.join(process.cwd(), 'security/FINAL-GO-NO-GO.md'), 'utf8');

describe('final go/no-go review', () => {
  it('records honest blocked gates and requires owner sign-off', () => {
    expect(review).toContain('Validated FIPS module');
    expect(review).toContain('Independent penetration test');
    expect(review).toContain('State-secret certification');
    expect(review).toContain('Owner signature');
    expect(review).toContain('NO-GO');
  });
});
