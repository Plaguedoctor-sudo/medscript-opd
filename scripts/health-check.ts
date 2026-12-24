#!/usr/bin/env tsx
/** Clinical safety health check. Exits 1 only on CRITICAL (unsafe clinical state). */
import { getSystemHealth } from '../src/lib/safety/system-health';

const health = getSystemHealth();
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(health, null, 2));
} else {
  console.log(`MEDSCRIPT HEALTH: ${health.status} (${health.checkedAt})`);
  for (const c of health.checks) {
    console.log(`  [${c.status.padEnd(8)}] ${c.name}: ${c.detail}`);
  }
}
if (health.status === 'CRITICAL') process.exit(1);
