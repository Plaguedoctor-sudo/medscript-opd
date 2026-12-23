import { describe, expect, it } from 'vitest';
import {
  SETTINGS_SECTIONS,
  SETTINGS_SECTION_IDS,
  parseSettingsSection,
} from '../../app/settings/settings-sections';

describe('settings sub-partition classification', () => {
  it('classifies every capability into exactly one documented section', () => {
    expect(SETTINGS_SECTIONS.map((s) => s.id)).toEqual([...SETTINGS_SECTION_IDS]);
    for (const section of SETTINGS_SECTIONS) {
      expect(section.label.length).toBeGreaterThan(0);
      expect(section.description.length).toBeGreaterThan(0);
      expect(section.classifiedFeatures.length).toBeGreaterThan(0);
      expect(new Set(section.classifiedFeatures).size).toBe(section.classifiedFeatures.length);
    }
    const allFeatures = SETTINGS_SECTIONS.flatMap((s) => s.classifiedFeatures);
    expect(new Set(allFeatures).size).toBe(allFeatures.length);
  });

  it('falls back to doctor details for unknown, duplicate or missing sections', () => {
    expect(parseSettingsSection(undefined)).toBe('doctor');
    expect(parseSettingsSection('nonsense')).toBe('doctor');
    expect(parseSettingsSection(['backup', 'updates'])).toBe('backup');
    for (const id of SETTINGS_SECTION_IDS) {
      expect(parseSettingsSection(id)).toBe(id);
    }
  });
});
