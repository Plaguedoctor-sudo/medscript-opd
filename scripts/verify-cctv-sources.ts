import { sqlite } from '../src/db';

const simulated = sqlite
  .prepare("SELECT id, name FROM hospital_cctv_cameras WHERE stream_url LIKE 'simulated:%' OR stream_url = ''")
  .all() as Array<{ id: number; name: string }>;

if (simulated.length > 0) {
  console.error('CCTV SOURCE VERIFICATION FAILED:');
  for (const camera of simulated) console.error(` - camera ${camera.id} (${camera.name}) uses a simulated/empty stream`);
  process.exit(1);
}

console.log('CCTV SOURCE VERIFICATION PASSED: no simulated camera streams configured.');
