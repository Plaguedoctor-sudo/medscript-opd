import Link from 'next/link';
import {
  Archive,
  Database,
  LayoutGrid,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import {
  SETTINGS_SECTIONS,
  type SettingsSectionIcon,
  type SettingsSectionId,
} from '../settings-sections';

const ICONS: Record<SettingsSectionIcon, typeof Stethoscope> = {
  stethoscope: Stethoscope,
  refresh: RefreshCw,
  database: Database,
  shield: ShieldCheck,
  archive: Archive,
  layout: LayoutGrid,
};

/**
 * Server-rendered tab strip. Uses links (not client state) so every section is
 * shareable and reachable without extra browser JavaScript. The active section's
 * feature classification is printed underneath for quick orientation.
 */
export function SettingsSectionNav({ active }: { active: SettingsSectionId }) {
  const current = SETTINGS_SECTIONS.find((section) => section.id === active) ?? SETTINGS_SECTIONS[0];

  return (
    <nav aria-label="Settings sections" className="border-b border-border bg-card/70">
      <div className="container mx-auto px-4">
        <div className="flex gap-2 overflow-x-auto py-3">
          {SETTINGS_SECTIONS.map((section) => {
            const Icon = ICONS[section.icon];
            const isActive = section.id === active;
            return (
              <Link
                key={section.id}
                href={`/settings?section=${section.id}`}
                aria-current={isActive ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{section.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {section.classifiedFeatures.length}
                </span>
              </Link>
            );
          })}
        </div>
        <div className="pb-3">
          <p className="text-[11px] text-slate-500">
            <span className="font-semibold text-slate-700">Feature classification — {current.label}:</span>{' '}
            {current.description} {current.classifiedFeatures.join(' · ')}.
          </p>
        </div>
      </div>
    </nav>
  );
}
