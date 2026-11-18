export const DOSAGE_OPTIONS = [
  { value: "1-0-1", label: "1-0-1 (Morning & Night)" },
  { value: "1-0-0", label: "1-0-0 (Morning only)" },
  { value: "0-0-1", label: "0-0-1 (Night only)" },
  { value: "0-1-0", label: "0-1-0 (Afternoon only)" },
  { value: "1-1-1", label: "1-1-1 (Thrice daily - TDS)" },
  { value: "1-1-1-1", label: "1-1-1-1 (Four times daily - QID)" },
  { value: "1-0-1-0", label: "1-0-1-0 (Morning & Evening)" },
  { value: "0.5-0-0.5", label: "0.5-0-0.5 (Half tab twice)" },
  { value: "0.5-0-0", label: "0.5-0-0 (Half tab morning)" },
  { value: "0-0-0.5", label: "0-0-0.5 (Half tab night)" },
  { value: "SOS", label: "SOS (When required)" },
  { value: "1 Stat", label: "1 Stat (Single dose immediately)" },
  { value: "Alternate days", label: "Alternate days (QOD)" },
  { value: "Weekly once", label: "Weekly once" },
];

export const DURATION_OPTIONS = [
  { value: "1 day", label: "1 day" },
  { value: "2 days", label: "2 days" },
  { value: "3 days", label: "3 days" },
  { value: "5 days", label: "5 days" },
  { value: "7 days", label: "7 days (1 week)" },
  { value: "10 days", label: "10 days" },
  { value: "14 days", label: "14 days (2 weeks)" },
  { value: "15 days", label: "15 days" },
  { value: "21 days", label: "21 days (3 weeks)" },
  { value: "1 month", label: "1 month (30 days)" },
  { value: "2 months", label: "2 months (60 days)" },
  { value: "3 months", label: "3 months (90 days)" },
  { value: "SOS", label: "SOS (When needed)" },
  { value: "Continuous", label: "Continuous / Chronic" },
];

export const TIMING_OPTIONS = [
  { value: "After food", label: "After food (PC)" },
  { value: "Before food", label: "Before food (AC)" },
  { value: "With food", label: "With food" },
  { value: "At bedtime", label: "At bedtime (HS)" },
  { value: "Empty stomach", label: "Empty stomach" },
  { value: "As needed (SOS)", label: "As needed (SOS)" },
];

export const COMMON_DOSAGES = ["1-0-1", "1-1-1", "1-0-0", "0-0-1", "0-1-0", "SOS"];
export const COMMON_TIMINGS = ["After food", "Before food", "With food", "At bedtime", "Empty stomach"];
export const COMMON_DURATIONS = ["3 days", "5 days", "7 days", "10 days", "14 days", "1 month"];

export const DEFAULT_STANDARD_VITALS = {
  weight: "",
  bp: "120/80",
  pulse: "72",
  temp: "37.0",
  spo2: "99",
};

export interface VitalsState {
  weight: string;
  height: string;
  bp: string;
  pulse: string;
  temp: string;
  spo2: string;
  rbs: string;
  respiratoryRate: string;
}

export interface BmiResult {
  bmi: number;
  categoryLabel: string;
  badgeColor: string;
}

