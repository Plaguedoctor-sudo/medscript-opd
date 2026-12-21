import { sqlite } from '../src/db';
import { flushSiemQueue } from '../src/lib/siem-forwarder';

const webhook = process.env.MEDSCRIPT_SIEM_WEBHOOK;
if (!webhook) {
  console.error('SIEM FLUSH FAILED: MEDSCRIPT_SIEM_WEBHOOK is not configured.');
  process.exit(1);
}

flushSiemQueue(sqlite, webhook)
  .then((result) => {
    console.log(`SIEM FLUSH COMPLETE: ${result.sent} sent, ${result.failed} pending retries.`);
    if (result.failed > 0) process.exitCode = 1;
  })
  .catch((err) => {
    console.error('SIEM FLUSH FAILED:', err);
    process.exitCode = 1;
  });
