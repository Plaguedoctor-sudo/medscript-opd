import { seedDemoClinicalData } from '../src/db/demo-seed';

async function main() {
  process.env.MEDSCRIPT_DEMO_SEED = 'true';
  const { sqlite } = await import('../src/db/index');
  seedDemoClinicalData(sqlite);

  const stats = {
    hospital_assets: (sqlite.prepare('SELECT COUNT(*) as c FROM hospital_assets').get() as { c: number }).c,
    medical_devices: (sqlite.prepare('SELECT COUNT(*) as c FROM medical_devices').get() as { c: number }).c,
    hospital_cctv_cameras: (sqlite.prepare('SELECT COUNT(*) as c FROM hospital_cctv_cameras').get() as { c: number }).c,
    hospital_wards: (sqlite.prepare('SELECT COUNT(*) as c FROM hospital_wards').get() as { c: number }).c,
    hospital_beds: (sqlite.prepare('SELECT COUNT(*) as c FROM hospital_beds').get() as { c: number }).c,
    prescription_templates: (sqlite.prepare('SELECT COUNT(*) as c FROM prescription_templates').get() as { c: number }).c,
    ipd_admissions: (sqlite.prepare('SELECT COUNT(*) as c FROM ipd_admissions').get() as { c: number }).c,
    pharmacy_inventory: (sqlite.prepare('SELECT COUNT(*) as c FROM pharmacy_inventory').get() as { c: number }).c,
    appointments: (sqlite.prepare('SELECT COUNT(*) as c FROM appointments').get() as { c: number }).c,
    hospital_material_requisitions: (sqlite.prepare('SELECT COUNT(*) as c FROM hospital_material_requisitions').get() as { c: number }).c,
  };

  console.log('[db:seed] Demo clinical dataset initialized:', JSON.stringify(stats));
}

main().catch((err) => {
  console.error('[db:seed] Failed to seed demo clinical data:', err);
  process.exit(1);
});
