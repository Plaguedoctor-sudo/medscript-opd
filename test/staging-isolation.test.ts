import { describe, expect, it } from 'vitest';
import path from 'path';
import { sqlite } from '@/db';

describe('staging database isolation', () => {
  it('opens the staging database and never the live production database', () => {
    const configured = process.env.DATABASE_PATH || '';
    expect(configured).toContain(`${path.sep}.staging${path.sep}`);
    expect(sqlite.name).toBe(configured);
    expect(configured.endsWith(path.join('sqlite.db'))).toBe(true);
  });
});
