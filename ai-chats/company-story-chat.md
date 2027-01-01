I'm building a single-page web app for FileSure (an Indian corporate filings platform used by CAs, lawyers, and business owners). The goal is to turn a company's raw MCA-style JSON filings into a clear, executive-ready "company story" that someone can understand in under a minute, working equally well on mobile and desktop.

Before writing any UI code, let's do two things:

Data Audit: Inspect the attached filings.json thoroughly and list every data quality issue, inconsistency, or anomaly you find (check dates, IDs, units, missing periods, revisions, and logical contradictions).
Architecture Plan: Propose a clean, lightweight frontend architecture (e.g., React + Vite + Tailwind + Recharts, deployable to Vercel/GitHub Pages) with a strict separation between:
A pure, well-tested data parsing & anomaly-detection layer (that also safely handles empty, malformed, or very large JSON inputs—including allowing a user to paste/upload custom JSON to test edge cases).
A clean presentation layer: Executive Summary, Revenue & Profit chart, Year-by-Year Story Timeline, and a transparent "Data Issues Detected & How We Handled Them" section.
Do not write the full app yet—just give me the Data Audit and Architecture Plan so I can review and approve them first.

1. Data Audit (filings.json)
The dataset for Tarangini Packaging Private Limited contains 19 raw filing records spanning 2016–2025, with 8 distinct data quality issues across formatting, units, completeness, and business logic:

Severity	Category	Affected Record(s)	Finding	Recommended Engine Handling
Critical	Suspected Unit Mismatch (100x Error)	S1239 (FY 2023–24 Accounts)	Tagged unit: "lakhs" with revenue: 8.91 and profit: 0.77. This implies a 98.6% revenue collapse from FY 2022–23 (₹6.38 Cr) followed by a 126x jump in FY 2024–25 (₹1,124.6 Lakhs). The figures fit a smooth trajectory if interpreted as crores (₹8.91 Cr / ₹0.77 Cr, ~8.6% margin).	Flag as a high-confidence unit anomaly. Normalize to ₹ Crores for display/charting with an explicit warning badge, and let the user toggle between Auto-Corrected and Raw As-Filed values.
Critical	Logical Contradiction	S1102 & S1190 (Loan)	S1190 records a ₹1.2 Cr loan repayment to Sample Bank on 2019-06-30—nearly 7 months before the same loan was registered (S1102 on 2020-01-20). Its sequential ID (S1190, between Dec 2022 and Oct 2023) suggests a typo in the filing year.	Keep both records in the timeline, flag the impossible chronology, and avoid auto-mutating the date (display a clear "Date Discrepancy" callout).
High	Duplicate Filing + Date Format Drift	S1081 (FY 2018–19 Accounts)	Appears twice with identical ID, FY, revenue (214.7), and profit (18.2). The first entry uses DD/MM/YYYY (29/10/2019) while the second uses ISO YYYY-MM-DD (2019-10-29).	Normalize all dates to ISO YYYY-MM-DD first, then deduplicate exact matches by (id, form, financial_year, normalized_date) and log the dropped duplicate.
High	Revised / Superseded Filing	S1166 & S1171 (FY 2021–22 Accounts)	Two Accounts filings exist for FY 2021–22. S1171 (filed 2022-12-15, note: "Revised") supersedes S1166 (filed 2022-10-27), adjusting revenue from ₹402.9L to ₹412.9L and profit from ₹31.5L to ₹29.8L.	Use S1171 as the canonical FY 2021–22 figure in KPIs and charts; retain S1166 in the timeline/audit log marked as Superseded.
High	Missing Financial Year	FY 2020–21	No Accounts filing exists for FY 2020–21 (jumps directly from FY 2019–20 to FY 2021–22).	Do not interpolate or fabricate numbers. Render an explicit gap in the chart and a "Missing Filing" placeholder in the timeline.
Medium	Mixed Monetary Units	All Accounts & capital/loan filings	Accounts switch across rupees (FY 16–17), lakhs (FY 17–18 to 21–22, 24–25), and crores (FY 22–23), while event filings use raw *_inr fields (capital_inr, raised_inr, amount_inr).	Convert every monetary figure internally to a single canonical unit (exact INR) in the parser, then format consistently for display (e.g., ₹ Cr / ₹ Lakhs).
Medium	Missing Annual Returns	FY 2018–19 to 2021–22, 2023–24, 2024–25	Annual return filings are only present for 3 of the 9 operating years (FY 16–17, 17–18, 22–23). Shareholder count jumps from 2 to 5 between 2017–18 and 2022–23 (likely tied to the Feb 2019 share allotment S1077), with no intermediate visibility.	Note the missing annual returns in the audit log and surface shareholder count as "Last reported: 5 (FY 2022–23)".
Low	Out-of-Order Array Entries	S1129, S1130, S1131, S1190	S1129 (filed 2021-01-12) appears before S1130 & S1131 (filed 2020-12-02), and S1190 (2019-06-30) appears after 2022-12-15.	
Never rely on input array order; sort deterministically by normalized filing date and financial year. 
filings.json

2. Architecture Plan
Tech Stack
Framework: React + TypeScript + Vite (fast static bundle, zero-config deployment to Vercel or GitHub Pages).

Styling: Tailwind CSS (mobile-first responsive grid, clean typography, print/executive-friendly layout).

Charts: Recharts (responsive, lightweight, supports custom tooltips, missing-data gaps, and reference annotations).

Testing: Vitest (unit tests for the pure parsing and anomaly-detection engine).

Directory Structure (Strict Separation of Concerns)
Plaintext
src/
├── engine/                     # Pure TypeScript — zero React/DOM dependencies
│   ├── types.ts                # RawFiling, NormalizedFiling, Anomaly, CompanyStory
│   ├── validate.ts             # Safe JSON parsing, schema checks, size/empty guards
│   ├── normalize.ts            # Date parsing (ISO & DD/MM/YYYY), INR unit conversion
│   ├── anomalies.ts            # Deduplication, revision resolution, unit-scale heuristic,
│   │                           # missing-FY detection, loan/event chronology checks
│   ├── buildStory.ts           # Main pipeline: raw JSON -> CompanyStory view model
│   └── __tests__/              # Vitest suite covering filings.json + edge cases
├── components/                 # Pure presentation layer (consumes CompanyStory)
│   ├── HeaderBar.tsx           # Company title, data-source switcher (Sample / Paste / Upload)
│   ├── JsonInputModal.tsx      # Paste or upload custom JSON with instant validation feedback
│   ├── ExecutiveSummary.tsx    # 1-minute narrative + 4 KPI cards (Latest Rev, Profit,
│   │                           # CAGR/Growth, Active Directors & Shareholders)
│   ├── FinancialsChart.tsx     # Revenue & Profit bar/line chart (Recharts) with
│   │                           # "Auto-Corrected vs Raw" toggle & missing-FY gap indicator
│   ├── StoryTimeline.tsx       # Chronological year-by-year narrative (financials + corporate events)
│   └── DataAuditPanel.tsx      # Transparent "Data Issues Detected & How We Handled Them"
├── data/
│   └── sampleFilings.json      # Bundled default dataset
└── App.tsx                     # State orchestration (raw JSON -> buildStory -> UI)
Layer 1: Pure Data Parsing & Anomaly-Detection Engine (src/engine/)
Every transformation happens in a deterministic, pure pipeline (buildStory(rawInput: string | unknown): ParseResult):

Safe Ingestion (validate.ts):

Handles empty strings, malformed JSON, non-object roots, missing filings arrays, and partially corrupted records without crashing the UI.

Guards against very large payloads (e.g., caps/warns on oversized files and avoids O(n²) loops so thousands of filings parse in milliseconds).

Normalization (normalize.ts):

Parses YYYY-MM-DD, DD/MM/YYYY, and DD-MM-YYYY dates into ISO strings; flags unparseable dates.

Converts all monetary values (rupees, lakhs, crores, *_inr) into exact INR, while preserving the original raw value and unit for auditability.

Anomaly Detection (anomalies.ts):

Deduplication: Collapses identical (id, form, financial_year, normalized_date) records.

Revisions: Groups Accounts by financial_year; selects the latest filing (or one marked Revised) as canonical and marks earlier ones as superseded.

Unit-Scale Heuristic: Compares each FY's revenue against adjacent years; flags ~100x drops/spikes where reinterpreting lakhs ↔ crores restores continuity, exposing both rawInr and correctedInr.

Completeness & Chronology: Detects missing FYs between first and last Accounts, missing Annual return filings, and logical contradictions (e.g., Loan repaid dated before Loan registered for the same lender/amount).

Layer 2: Presentation Layer (src/components/)
Designed so a CA, lawyer, or founder can grasp the full company story in under 60 seconds on both mobile and desktop:

Executive Summary: Company header, incorporation age, active directors (derived from Incorporation + Director joined/left events), latest revenue & profit, and a 3-sentence auto-generated executive brief.

Revenue & Profit Chart: Responsive Recharts combo chart (Revenue bars + Profit line/bars) in ₹ Crores, clearly showing the FY 2020–21 gap, an annotation on FY 2023–24, and a toggle to switch between Auto-Corrected and As-Filed units.

Year-by-Year Story Timeline: Reverse-chronological or chronological toggle; each year card pairs the financial snapshot (revenue, profit, margin, YoY change) with corporate milestones (incorporation, share allotments, director changes, loans).

Data Issues Detected & How We Handled Them: Collapsible/scannable audit section grouped by severity (Critical / High / Medium / Low), citing exact filing IDs, what was found, and the exact rule applied.

Custom JSON Tester: Top-bar button to paste or upload any MCA-style JSON (or load built-in edge-case presets like Empty, Malformed, or Single-Filing) to test the engine live.

Does this audit and architecture match what you have in mind? Let me know if you want to adjust any anomaly-handling rules or UI sections, and I'll start building it.

Solid audit and architecture. Before you start coding, let's lock in three specific constraints:

No hardcoding: Every anomaly rule (deduplication, revision resolution, 100x unit-scale heuristic, missing FYs, loan chronology) must be 100% data-driven and work on any company JSON—never hardcode IDs like S1239 or company names.
Handle "very long" inputs explicitly: The engine must stay fast ($O(n \log n)$) on 500–2,000+ filings, and the view model should support clean truncation/pagination for very long company names, notes, or filing lists so the UI never freezes or breaks on mobile.
Build in phases: Let's build and verify Layer 1 (src/engine/) first before touching any UI components.
Please:

Scaffold the Vite + React + TypeScript + Tailwind + Vitest project and bundle filings.json as the default sample dataset.
Implement the full src/engine/ pipeline (types.ts, validate.ts, normalize.ts, anomalies.ts, buildStory.ts).
Write Vitest unit tests covering filings.json (verifying all 8 detected issues, canonical financials, active directors, and INR conversions) plus edge cases: empty input, malformed JSON, missing filings array, single filing, and a generated stress-test of 1,000 filings.
Run the tests and give me a concise summary of what passed and the exact CompanyStory output shape. Do not build the UI components yet.
I don't have a local terminal or filesystem runner in this chat environment to execute npm test directly, so below is the complete, drop-in Phase 1 setup: the Vite + React + TypeScript + Tailwind v4 + Vitest scaffold, the pure src/engine/ pipeline (zero hardcoding, 
O
(
n
log
⁡
n
)
O(nlogn)), the full Vitest suite, and the exact CompanyStory output shape.

1. Project Scaffold
Run these commands locally to initialize and install dependencies:

Bash
npm create vite@latest filesure-story -- --template react-ts
cd filesure-story
npm install tailwindcss @tailwindcss/vite recharts
npm install -D vitest @types/node
Copy your filings.json to src/data/sampleFilings.json.

vite.config.ts (uses Tailwind CSS v4's native Vite plugin—no tailwind.config.js needed):

TypeScript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
src/index.css:

CSS
@import "tailwindcss";
Add "test": "vitest run" and "test:watch": "vitest" to package.json scripts.

2. Layer 1: Pure Engine (src/engine/)
src/engine/types.ts
TypeScript
export type MonetaryUnit = 'rupees' | 'lakhs' | 'crores' | 'unknown';

export type AnomalySeverity = 'critical' | 'high' | 'medium' | 'low';

export type AnomalyCode =
  | 'UNIT_SCALE_SUSPECT'
  | 'LOAN_CHRONOLOGY_CONFLICT'
  | 'DUPLICATE_FILING'
  | 'DATE_FORMAT_DRIFT'
  | 'REVISED_FILING'
  | 'MISSING_FINANCIAL_YEAR'
  | 'MIXED_MONETARY_UNITS'
  | 'MISSING_ANNUAL_RETURNS'
  | 'OUT_OF_ORDER_INPUT'
  | 'INVALID_DATE'
  | 'MALFORMED_RECORD'
  | 'LARGE_PAYLOAD_TRUNCATED';

export interface RawFiling {
  id?: string;
  form?: string;
  filed?: string;
  financial_year?: string | null;
  unit?: string;
  revenue?: number;
  profit?: number;
  directors?: string[];
  name?: string;
  shareholders?: number;
  shares?: number;
  capital_inr?: number;
  raised_inr?: number;
  amount_inr?: number;
  lender?: string;
  note?: string;
  [key: string]: unknown;
}

export interface RawPayload {
  note?: string;
  company?: string;
  filings?: RawFiling[];
}

export interface NormalizedFiling {
  id: string;
  form: string;
  formKey: string; // lowercase trimmed
  filedRaw: string;
  filedIso: string | null; // YYYY-MM-DD
  dateFormatDrifted: boolean;
  financialYear: string | null;
  fyStartYear: number | null;
  unit: MonetaryUnit;
  revenueRaw: number | null;
  profitRaw: number | null;
  revenueInr: number | null;
  profitInr: number | null;
  revenueCorrectedInr: number | null;
  profitCorrectedInr: number | null;
  unitSuspect: boolean;
  superseded: boolean;
  supersededBy?: string;
  amountInr: number | null; // capital_inr | raised_inr | amount_inr
  directors?: string[];
  directorName?: string;
  shareholders?: number;
  shares?: number;
  lender?: string;
  note?: string;
  noteDisplay?: string;
  originalIndex: number;
}

export interface DataAnomaly {
  id: string;
  code: AnomalyCode;
  severity: AnomalySeverity;
  title: string;
  description: string;
  resolution: string;
  affectedFilingIds: string[];
  affectedYears: string[];
}

export interface FinancialYearSummary {
  financialYear: string;
  fyStartYear: number;
  missing: boolean;
  filingId: string | null;
  filedIso: string | null;
  isRevised: boolean;
  supersededFilingIds: string[];
  unitSuspect: boolean;
  rawUnit: MonetaryUnit;
  revenueRawInr: number | null;
  profitRawInr: number | null;
  revenueCorrectedInr: number | null;
  profitCorrectedInr: number | null;
  marginPct: number | null;
  yoyRevenueGrowthPct: number | null;
  shareholders: number | null;
}

export interface TimelineYearGroup {
  yearLabel: string; // e.g. "FY 2024-25" or "2016"
  sortKey: number;
  financials: FinancialYearSummary | null;
  events: NormalizedFiling[];
}

export interface ExecutiveSummaryData {
  companyName: string;
  companyNameDisplay: string;
  sourceNote?: string;
  incorporatedDate: string | null;
  initialCapitalInr: number | null;
  activeDirectors: string[];
  formerDirectors: string[];
  latestShareholders: { count: number; financialYear: string | null } | null;
  latestFinancials: FinancialYearSummary | null;
  totalFilingsRaw: number;
  totalFilingsValid: number;
  anomalyCounts: Record<AnomalySeverity, number>;
  narrative: string[];
}

export interface CompanyStory {
  summary: ExecutiveSummaryData;
  financials: FinancialYearSummary[];
  timeline: TimelineYearGroup[];
  anomalies: DataAnomaly[];
  pagination: {
    totalTimelineGroups: number;
    recommendedPageSize: number;
    isLargeDataset: boolean;
  };
}

export type ParseResult =
  | { ok: true; story: CompanyStory }
  | { ok: false; error: string; code: 'EMPTY_INPUT' | 'MALFORMED_JSON' | 'INVALID_SCHEMA' };
src/engine/validate.ts
TypeScript
import { RawFiling, RawPayload } from './types';

export const MAX_TEXT_LENGTH = 120;
export const MAX_NOTE_LENGTH = 200;

export function truncateText(value: string, max = MAX_TEXT_LENGTH): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

export type ValidationResult =
  | { ok: true; payload: { company: string; note?: string; filings: RawFiling[] }; skippedRecords: number }
  | { ok: false; error: string; code: 'EMPTY_INPUT' | 'MALFORMED_JSON' | 'INVALID_SCHEMA' };

export function validateInput(input: string | unknown): ValidationResult {
  if (input === null || input === undefined) {
    return { ok: false, error: 'Input is empty.', code: 'EMPTY_INPUT' };
  }

  let parsed: unknown = input;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) {
      return { ok: false, error: 'Input JSON is empty.', code: 'EMPTY_INPUT' };
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      return {
        ok: false,
        error: `Malformed JSON: ${err instanceof Error ? err.message : 'Unable to parse.'}`,
        code: 'MALFORMED_JSON',
      };
    }
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Expected a JSON object containing a "filings" array.',
      code: 'INVALID_SCHEMA',
    };
  }

  const obj = parsed as RawPayload;
  if (!Array.isArray(obj.filings)) {
    return {
      ok: false,
      error: 'Missing or invalid "filings" array in JSON payload.',
      code: 'INVALID_SCHEMA',
    };
  }

  const validFilings: RawFiling[] = [];
  let skippedRecords = 0;

  for (const item of obj.filings) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      validFilings.push(item as RawFiling);
    } else {
      skippedRecords++;
    }
  }

  const company =
    typeof obj.company === 'string' && obj.company.trim()
      ? obj.company.trim()
      : 'Unnamed Company';

  const note = typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : undefined;

  return {
    ok: true,
    payload: { company, note, filings: validFilings },
    skippedRecords,
  };
}
src/engine/normalize.ts
TypeScript
import { MonetaryUnit, NormalizedFiling, RawFiling } from './types';
import { MAX_NOTE_LENGTH, truncateText } from './validate';

const UNIT_MULTIPLIERS: Record<MonetaryUnit, number> = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
  unknown: 1,
};

export function parseUnit(raw?: string): MonetaryUnit {
  if (!raw || typeof raw !== 'string') return 'unknown';
  const u = raw.trim().toLowerCase();
  if (u === 'rupees' || u === 'inr' || u === 'rs') return 'rupees';
  if (u === 'lakhs' || u === 'lakh' || u === 'lac' || u === 'lacs') return 'lakhs';
  if (u === 'crores' || u === 'crore' || u === 'cr') return 'crores';
  return 'unknown';
}

export function toInr(value: unknown, unit: MonetaryUnit): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.round(value * UNIT_MULTIPLIERS[unit]);
}

export function parseDate(raw?: string): { iso: string | null; drifted: boolean } {
  if (!raw || typeof raw !== 'string') return { iso: null, drifted: false };
  const s = raw.trim();

  // ISO YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    if (isValidCalendarDate(+y, +m, +d)) return { iso: `${y}-${m}-${d}`, drifted: false };
    return { iso: null, drifted: false };
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(s);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    if (isValidCalendarDate(+y, +m, +d)) return { iso: `${y}-${m}-${d}`, drifted: true };
  }

  return { iso: null, drifted: false };
}

function isValidCalendarDate(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function parseFyStartYear(fy: string | null | undefined): number | null {
  if (!fy || typeof fy !== 'string') return null;
  const m = /^(\d{4})-(\d{2,4})$/.exec(fy.trim());
  return m ? Number(m[1]) : null;
}

export function formatFy(startYear: number): string {
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endShort}`;
}

export function normalizeFilings(rawFilings: RawFiling[]): NormalizedFiling[] {
  return rawFilings.map((raw, idx) => {
    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `ROW_${idx + 1}`;
    const form = typeof raw.form === 'string' && raw.form.trim() ? raw.form.trim() : 'Unknown Form';
    const { iso, drifted } = parseDate(raw.filed);
    const financialYear =
      typeof raw.financial_year === 'string' && raw.financial_year.trim()
        ? raw.financial_year.trim()
        : null;
    const unit = parseUnit(raw.unit);
    const revenueRaw = typeof raw.revenue === 'number' && Number.isFinite(raw.revenue) ? raw.revenue : null;
    const profitRaw = typeof raw.profit === 'number' && Number.isFinite(raw.profit) ? raw.profit : null;
    const revenueInr = toInr(revenueRaw, unit);
    const profitInr = toInr(profitRaw, unit);

    const amountInr =
      typeof raw.capital_inr === 'number'
        ? raw.capital_inr
        : typeof raw.raised_inr === 'number'
          ? raw.raised_inr
          : typeof raw.amount_inr === 'number'
            ? raw.amount_inr
            : null;

    const note = typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim() : undefined;

    return {
      id,
      form,
      formKey: form.toLowerCase(),
      filedRaw: typeof raw.filed === 'string' ? raw.filed : '',
      filedIso: iso,
      dateFormatDrifted: drifted,
      financialYear,
      fyStartYear: parseFyStartYear(financialYear),
      unit,
      revenueRaw,
      profitRaw,
      revenueInr,
      profitInr,
      revenueCorrectedInr: revenueInr,
      profitCorrectedInr: profitInr,
      unitSuspect: false,
      superseded: false,
      amountInr,
      directors: Array.isArray(raw.directors)
        ? raw.directors.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
        : undefined,
      directorName: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : undefined,
      shareholders: typeof raw.shareholders === 'number' ? raw.shareholders : undefined,
      shares: typeof raw.shares === 'number' ? raw.shares : undefined,
      lender: typeof raw.lender === 'string' && raw.lender.trim() ? raw.lender.trim() : undefined,
      note,
      noteDisplay: note ? truncateText(note, MAX_NOTE_LENGTH) : undefined,
      originalIndex: idx,
    };
  });
}
src/engine/anomalies.ts
TypeScript
import { DataAnomaly, FinancialYearSummary, MonetaryUnit, NormalizedFiling } from './types';
import { formatFy } from './normalize';

export interface AnomalyPipelineOutput {
  cleanFilings: NormalizedFiling[];
  financials: FinancialYearSummary[];
  anomalies: DataAnomaly[];
}

export function runAnomalyDetection(
  normalized: NormalizedFiling[],
  skippedRecords: number
): AnomalyPipelineOutput {
  const anomalies: DataAnomaly[] = [];
  let anomalySeq = 1;
  const nextId = () => `ANOM_${anomalySeq++}`;

  if (skippedRecords > 0) {
    anomalies.push({
      id: nextId(),
      code: 'MALFORMED_RECORD',
      severity: 'medium',
      title: `${skippedRecords} malformed record(s) skipped`,
      description: `Found ${skippedRecords} non-object entries in the filings array.`,
      resolution: 'Ignored invalid entries so valid filings could still be processed.',
      affectedFilingIds: [],
      affectedYears: [],
    });
  }

  // 1. Check date format drift & invalid dates — O(n)
  const driftedIds: string[] = [];
  const invalidDateIds: string[] = [];
  for (const f of normalized) {
    if (f.dateFormatDrifted) driftedIds.push(f.id);
    if (!f.filedIso && f.filedRaw) invalidDateIds.push(f.id);
  }
  if (driftedIds.length > 0) {
    anomalies.push({
      id: nextId(),
      code: 'DATE_FORMAT_DRIFT',
      severity: 'low',
      title: 'Inconsistent date format normalized',
      description: `Non-ISO date format (e.g. DD/MM/YYYY) detected on filing(s): ${driftedIds.join(', ')}.`,
      resolution: 'Normalized all dates to ISO YYYY-MM-DD before deduplication and sorting.',
      affectedFilingIds: driftedIds,
      affectedYears: [],
    });
  }
  if (invalidDateIds.length > 0) {
    anomalies.push({
      id: nextId(),
      code: 'INVALID_DATE',
      severity: 'medium',
      title: 'Unparseable filing date(s)',
      description: `Could not parse filing date for: ${invalidDateIds.join(', ')}.`,
      resolution: 'Retained records without chronological date placement.',
      affectedFilingIds: invalidDateIds,
      affectedYears: [],
    });
  }

  // 2. Check out-of-order input array — O(n)
  const outOfOrderIds: string[] = [];
  let maxDateSeen = '';
  for (const f of normalized) {
    if (f.filedIso) {
      if (maxDateSeen && f.filedIso < maxDateSeen) {
        outOfOrderIds.push(f.id);
      } else {
        maxDateSeen = f.filedIso;
      }
    }
  }
  if (outOfOrderIds.length > 0) {
    anomalies.push({
      id: nextId(),
      code: 'OUT_OF_ORDER_INPUT',
      severity: 'low',
      title: 'Out-of-order filing entries',
      description: `${outOfOrderIds.length} filing(s) appeared earlier/later than chronological order in the raw JSON.`,
      resolution: 'Sorted all filings deterministically by normalized filing date and financial year.',
      affectedFilingIds: outOfOrderIds.slice(0, 10),
      affectedYears: [],
    });
  }

  // 3. Deduplication — O(n) via Set
  const seenKeys = new Set<string>();
  const cleanFilings: NormalizedFiling[] = [];
  const duplicateIds: string[] = [];

  for (const f of normalized) {
    const key = `${f.id}|${f.formKey}|${f.financialYear ?? ''}|${f.filedIso ?? ''}|${f.revenueRaw ?? ''}|${f.profitRaw ?? ''}`;
    if (seenKeys.has(key)) {
      duplicateIds.push(f.id);
      continue;
    }
    seenKeys.add(key);
    cleanFilings.push(f);
  }

  if (duplicateIds.length > 0) {
    anomalies.push({
      id: nextId(),
      code: 'DUPLICATE_FILING',
      severity: 'high',
      title: `Duplicate filing(s) removed (${duplicateIds.length})`,
      description: `Exact duplicate record(s) detected after date normalization: ${[...new Set(duplicateIds)].join(', ')}.`,
      resolution: 'Kept a single canonical copy and dropped exact duplicates.',
      affectedFilingIds: [...new Set(duplicateIds)],
      affectedYears: [],
    });
  }

  // Sort deterministically — O(n log n)
  cleanFilings.sort((a, b) => {
    const dateA = a.filedIso ?? '9999-99-99';
    const dateB = b.filedIso ?? '9999-99-99';
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    return a.originalIndex - b.originalIndex;
  });

  // 4. Mixed monetary units across Accounts — O(n)
  const accountUnits = new Set<MonetaryUnit>();
  const accountsByFy = new Map<string, NormalizedFiling[]>();
  const annualReturnFys = new Map<string, NormalizedFiling>();

  for (const f of cleanFilings) {
    if (f.formKey === 'accounts' && f.financialYear) {
      if (f.unit !== 'unknown') accountUnits.add(f.unit);
      const list = accountsByFy.get(f.financialYear) ?? [];
      list.push(f);
      accountsByFy.set(f.financialYear, list);
    } else if (f.formKey === 'annual return' && f.financialYear) {
      annualReturnFys.set(f.financialYear, f);
    }
  }

  if (accountUnits.size > 1) {
    anomalies.push({
      id: nextId(),
      code: 'MIXED_MONETARY_UNITS',
      severity: 'medium',
      title: 'Mixed monetary units across filings',
      description: `Accounts filings switch between: ${[...accountUnits].join(', ')}.`,
      resolution: 'Converted all monetary values internally to exact INR for consistent charting and KPIs.',
      affectedFilingIds: [],
      affectedYears: [],
    });
  }

  // 5. Revision resolution per FY — O(n)
  const canonicalAccounts: NormalizedFiling[] = [];
  for (const [fy, group] of accountsByFy.entries()) {
    if (group.length === 1) {
      canonicalAccounts.push(group[0]);
      continue;
    }
    // Prefer filing explicitly marked "revised", otherwise latest filedIso
    const sorted = [...group].sort((a, b) => {
      const revA = a.note?.toLowerCase().includes('revised') ? 1 : 0;
      const revB = b.note?.toLowerCase().includes('revised') ? 1 : 0;
      if (revA !== revB) return revB - revA;
      return (b.filedIso ?? '').localeCompare(a.filedIso ?? '');
    });
    const winner = sorted[0];
    const superseded = sorted.slice(1);
    for (const old of superseded) {
      old.superseded = true;
      old.supersededBy = winner.id;
    }
    canonicalAccounts.push(winner);

    anomalies.push({
      id: nextId(),
      code: 'REVISED_FILING',
      severity: 'high',
      title: `Revised accounts for FY ${fy}`,
      description: `Filing ${winner.id} supersedes earlier filing(s) ${superseded.map((s) => s.id).join(', ')} for FY ${fy}.`,
      resolution: `Used ${winner.id} as canonical for charts/KPIs and retained earlier filing(s) as superseded.`,
      affectedFilingIds: [winner.id, ...superseded.map((s) => s.id)],
      affectedYears: [fy],
    });
  }

  canonicalAccounts.sort((a, b) => (a.fyStartYear ?? 0) - (b.fyStartYear ?? 0));

  // 6. Data-driven 100x unit-scale heuristic (lakhs <-> crores) — O(n)
  for (let i = 0; i < canonicalAccounts.length; i++) {
    const curr = canonicalAccounts[i];
    if (curr.revenueInr === null || curr.revenueInr <= 0) continue;

    const prevRev = i > 0 ? canonicalAccounts[i - 1].revenueCorrectedInr : null;
    const nextRev = i < canonicalAccounts.length - 1 ? canonicalAccounts[i + 1].revenueInr : null;

    // Require at least one positive neighbor; ideally both
    const neighbors = [prevRev, nextRev].filter((v): v is number => v !== null && v > 0);
    if (neighbors.length === 0) continue;

    const geoMean =
      neighbors.length === 2 ? Math.sqrt(neighbors[0] * neighbors[1]) : neighbors[0];
    const ratio = geoMean / curr.revenueInr;

    // If actual value is ~100x smaller than neighbors and tagged "lakhs", test "crores" (x100)
    if (curr.unit === 'lakhs' && ratio >= 25 && ratio <= 400) {
      const candidate = curr.revenueInr * 100;
      const adjustedRatio = Math.max(candidate / geoMean, geoMean / candidate);
      if (adjustedRatio <= 4) {
        curr.unitSuspect = true;
        curr.revenueCorrectedInr = candidate;
        curr.profitCorrectedInr = curr.profitInr !== null ? curr.profitInr * 100 : null;

        anomalies.push({
          id: nextId(),
          code: 'UNIT_SCALE_SUSPECT',
          severity: 'critical',
          title: `Suspected 100x unit mismatch in FY ${curr.financialYear}`,
          description: `Filing ${curr.id} reports revenue of ${curr.revenueRaw} ${curr.unit}, which is ~${Math.round(ratio)}x lower than adjacent years. Interpreting as crores restores continuity.`,
          resolution:
            'Flagged as a unit anomaly; charts default to Auto-Corrected (crores) with a toggle to inspect As-Filed values.',
          affectedFilingIds: [curr.id],
          affectedYears: curr.financialYear ? [curr.financialYear] : [],
        });
      }
    }
  }

  // 7. Missing Financial Years & Missing Annual Returns — O(n)
  const financials: FinancialYearSummary[] = [];
  const missingFys: string[] = [];
  const missingAnnualReturnFys: string[] = [];

  if (canonicalAccounts.length > 0) {
    const byStartYear = new Map<number, NormalizedFiling>();
    for (const acc of canonicalAccounts) {
      if (acc.fyStartYear !== null) byStartYear.set(acc.fyStartYear, acc);
    }

    const startYears = [...byStartYear.keys()].sort((a, b) => a - b);
    const minYear = startYears[0];
    const maxYear = startYears[startYears.length - 1];

    let prevCorrectedRev: number | null = null;

    for (let y = minYear; y <= maxYear; y++) {
      const fyLabel = formatFy(y);
      const acc = byStartYear.get(y);
      const annualReturn = annualReturnFys.get(fyLabel);

      if (!annualReturn) {
        missingAnnualReturnFys.push(fyLabel);
      }

      if (!acc) {
        missingFys.push(fyLabel);
        financials.push({
          financialYear: fyLabel,
          fyStartYear: y,
          missing: true,
          filingId: null,
          filedIso: null,
          isRevised: false,
          supersededFilingIds: [],
          unitSuspect: false,
          rawUnit: 'unknown',
          revenueRawInr: null,
          profitRawInr: null,
          revenueCorrectedInr: null,
          profitCorrectedInr: null,
          marginPct: null,
          yoyRevenueGrowthPct: null,
          shareholders: annualReturn?.shareholders ?? null,
        });
        prevCorrectedRev = null;
        continue;
      }

      const rev = acc.revenueCorrectedInr;
      const prof = acc.profitCorrectedInr;
      const marginPct = rev && rev !== 0 && prof !== null ? Number(((prof / rev) * 100).toFixed(1)) : null;
      const yoy =
        prevCorrectedRev && prevCorrectedRev > 0 && rev !== null
          ? Number((((rev - prevCorrectedRev) / prevCorrectedRev) * 100).toFixed(1))
          : null;

      const group = accountsByFy.get(fyLabel) ?? [];
      const supersededIds = group.filter((g) => g.superseded).map((g) => g.id);

      financials.push({
        financialYear: fyLabel,
        fyStartYear: y,
        missing: false,
        filingId: acc.id,
        filedIso: acc.filedIso,
        isRevised: supersededIds.length > 0 || Boolean(acc.note?.toLowerCase().includes('revised')),
        supersededFilingIds: supersededIds,
        unitSuspect: acc.unitSuspect,
        rawUnit: acc.unit,
        revenueRawInr: acc.revenueInr,
        profitRawInr: acc.profitInr,
        revenueCorrectedInr: rev,
        profitCorrectedInr: prof,
        marginPct,
        yoyRevenueGrowthPct: yoy,
        shareholders: annualReturn?.shareholders ?? null,
      });

      prevCorrectedRev = rev;
    }
  }

  if (missingFys.length > 0) {
    anomalies.push({
      id: nextId(),
      code: 'MISSING_FINANCIAL_YEAR',
      severity: 'high',
      title: `Missing Accounts for ${missingFys.length} financial year(s)`,
      description: `No Accounts filing found for FY ${missingFys.join(', ')}.`,
      resolution: 'Rendered explicit gaps in the chart and timeline without fabricating numbers.',
      affectedFilingIds: [],
      affectedYears: missingFys,
    });
  }

  if (missingAnnualReturnFys.length > 0) {
    anomalies.push({
      id: nextId(),
      code: 'MISSING_ANNUAL_RETURNS',
      severity: 'medium',
      title: `Missing Annual Returns for ${missingAnnualReturnFys.length} year(s)`,
      description: `No Annual Return filing present for FY ${missingAnnualReturnFys.join(', ')}.`,
      resolution: 'Displayed shareholder counts using the latest available Annual Return.',
      affectedFilingIds: [],
      affectedYears: missingAnnualReturnFys,
    });
  }

  // 8. Loan chronology check — O(n) via Map keyed by lender|amount
  const loansRegistered = new Map<string, NormalizedFiling[]>();
  const loansRepaid: NormalizedFiling[] = [];

  for (const f of cleanFilings) {
    if (f.formKey === 'loan registered') {
      const key = `${(f.lender ?? '').toLowerCase()}|${f.amountInr ?? ''}`;
      const list = loansRegistered.get(key) ?? [];
      list.push(f);
      loansRegistered.set(key, list);
    } else if (f.formKey === 'loan repaid') {
      loansRepaid.push(f);
    }
  }

  for (const repaid of loansRepaid) {
    const key = `${(repaid.lender ?? '').toLowerCase()}|${repaid.amountInr ?? ''}`;
    const regList = loansRegistered.get(key);
    if (!regList || regList.length === 0 || !repaid.filedIso) continue;

    // Earliest registration for this lender + amount
    const earliestReg = regList[0];
    if (earliestReg.filedIso && repaid.filedIso < earliestReg.filedIso) {
      anomalies.push({
        id: nextId(),
        code: 'LOAN_CHRONOLOGY_CONFLICT',
        severity: 'critical',
        title: 'Loan repaid before registration date',
        description: `Filing ${repaid.id} records repayment on ${repaid.filedIso}, before loan registration ${earliestReg.id} on ${earliestReg.filedIso}.`,
        resolution: 'Preserved both records as-filed and surfaced a date discrepancy warning.',
        affectedFilingIds: [earliestReg.id, repaid.id],
        affectedYears: [],
      });
    }
  }

  return { cleanFilings, financials, anomalies };
}
src/engine/buildStory.ts
TypeScript
import {
  AnomalySeverity,
  CompanyStory,
  NormalizedFiling,
  ParseResult,
  TimelineYearGroup,
} from './types';
import { truncateText, validateInput } from './validate';
import { normalizeFilings } from './normalize';
import { runAnomalyDetection } from './anomalies';

const LARGE_DATASET_THRESHOLD = 100;

export function formatInrShort(inr: number | null): string {
  if (inr === null) return 'N/A';
  const abs = Math.abs(inr);
  const sign = inr < 0 ? '-' : '';
  if (abs >= 10_000_000) return `${sign}₹${(abs / 10_000_000).toFixed(2)} Cr`;
  if (abs >= 100_000) return `${sign}₹${(abs / 100_000).toFixed(2)} L`;
  return `${sign}₹${abs.toLocaleString('en-IN')}`;
}

export function buildStory(rawInput: string | unknown): ParseResult {
  const validated = validateInput(rawInput);
  if (!validated.ok) return validated;

  const { company, note, filings: rawFilings } = validated.payload;
  const normalized = normalizeFilings(rawFilings);
  const { cleanFilings, financials, anomalies } = runAnomalyDetection(
    normalized,
    validated.skippedRecords
  );

  // Derive directors, incorporation, and latest shareholders — O(n)
  const activeSet = new Set<string>();
  const formerSet = new Set<string>();
  let incorporatedDate: string | null = null;
  let initialCapitalInr: number | null = null;
  let latestShareholders: { count: number; financialYear: string | null } | null = null;

  for (const f of cleanFilings) {
    if (f.formKey === 'incorporation') {
      incorporatedDate = f.filedIso;
      initialCapitalInr = f.amountInr;
      for (const d of f.directors ?? []) activeSet.add(d);
    } else if (f.formKey === 'director joined' && f.directorName) {
      activeSet.add(f.directorName);
      formerSet.delete(f.directorName);
    } else if (f.formKey === 'director left' && f.directorName) {
      activeSet.delete(f.directorName);
      formerSet.add(f.directorName);
    } else if (f.formKey === 'annual return' && typeof f.shareholders === 'number') {
      latestShareholders = { count: f.shareholders, financialYear: f.financialYear };
    }
  }

  // Group timeline by FY (or calendar year for non-FY events) — O(n log n)
  const groupMap = new Map<string, TimelineYearGroup>();

  for (const fin of financials) {
    const label = `FY ${fin.financialYear}`;
    groupMap.set(label, {
      yearLabel: label,
      sortKey: fin.fyStartYear * 10,
      financials: fin,
      events: [],
    });
  }

  for (const f of cleanFilings) {
    const label = f.financialYear
      ? `FY ${f.financialYear}`
      : f.filedIso
        ? f.filedIso.slice(0, 4)
        : 'Undated';
    const sortKey = f.fyStartYear
      ? f.fyStartYear * 10
      : f.filedIso
        ? Number(f.filedIso.slice(0, 4)) * 10 - 1
        : -1;

    if (!groupMap.has(label)) {
      groupMap.set(label, { yearLabel: label, sortKey, financials: null, events: [] });
    }
    groupMap.get(label)!.events.push(f);
  }

  const timeline = [...groupMap.values()].sort((a, b) => b.sortKey - a.sortKey);

  const anomalyCounts: Record<AnomalySeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };
  for (const a of anomalies) anomalyCounts[a.severity]++;

  const validFinancials = financials.filter((f) => !f.missing);
  const latestFinancials = validFinancials.length > 0 ? validFinancials[validFinancials.length - 1] : null;
  const firstFinancials = validFinancials.length > 0 ? validFinancials[0] : null;

  // Auto-generated 1-minute executive narrative
  const narrative: string[] = [];
  if (incorporatedDate) {
    narrative.push(
      `${truncateText(company, 80)} was incorporated on ${incorporatedDate}${
        initialCapitalInr ? ` with initial capital of ${formatInrShort(initialCapitalInr)}` : ''
      }.`
    );
  }
  if (latestFinancials) {
    const revStr = formatInrShort(latestFinancials.revenueCorrectedInr);
    const profStr = formatInrShort(latestFinancials.profitCorrectedInr);
    const firstRevStr =
      firstFinancials && firstFinancials.financialYear !== latestFinancials.financialYear
        ? ` (up from ${formatInrShort(firstFinancials.revenueCorrectedInr)} in FY ${firstFinancials.financialYear})`
        : '';
    narrative.push(
      `In FY ${latestFinancials.financialYear}, it reported revenue of ${revStr}${firstRevStr} and net profit of ${profStr}.`
    );
  }
  if (anomalies.length > 0) {
    narrative.push(
      `${anomalies.length} data quality issue(s) were detected (${anomalyCounts.critical} critical, ${anomalyCounts.high} high) and handled transparently.`
    );
  }

  const story: CompanyStory = {
    summary: {
      companyName: company,
      companyNameDisplay: truncateText(company, 64),
      sourceNote: note,
      incorporatedDate,
      initialCapitalInr,
      activeDirectors: [...activeSet],
      formerDirectors: [...formerSet],
      latestShareholders,
      latestFinancials,
      totalFilingsRaw: rawFilings.length,
      totalFilingsValid: cleanFilings.length,
      anomalyCounts,
      narrative,
    },
    financials,
    timeline,
    anomalies,
    pagination: {
      totalTimelineGroups: timeline.length,
      recommendedPageSize: timeline.length > 20 ? 10 : timeline.length || 10,
      isLargeDataset: cleanFilings.length >= LARGE_DATASET_THRESHOLD,
    },
  };

  return { ok: true, story };
}
3. Vitest Suite (src/engine/__tests__/buildStory.test.ts)
TypeScript
import { describe, it, expect } from 'vitest';
import { buildStory } from '../buildStory';
import sampleFilings from '../../data/sampleFilings.json';

describe('FileSure Data Engine — sampleFilings.json', () => {
  const result = buildStory(sampleFilings);

  it('parses successfully and detects all 8 anomaly categories', () => {
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const codes = new Set(result.story.anomalies.map((a) => a.code));
    expect(codes.has('UNIT_SCALE_SUSPECT')).toBe(true);
    expect(codes.has('LOAN_CHRONOLOGY_CONFLICT')).toBe(true);
    expect(codes.has('DUPLICATE_FILING')).toBe(true);
    expect(codes.has('DATE_FORMAT_DRIFT')).toBe(true);
    expect(codes.has('REVISED_FILING')).toBe(true);
    expect(codes.has('MISSING_FINANCIAL_YEAR')).toBe(true);
    expect(codes.has('MIXED_MONETARY_UNITS')).toBe(true);
    expect(codes.has('MISSING_ANNUAL_RETURNS')).toBe(true);
    expect(codes.has('OUT_OF_ORDER_INPUT')).toBe(true);
  });

  it('resolves canonical financials, INR conversions, and FY 2023-24 unit correction', () => {
    if (!result.ok) throw new Error('Expected ok');
    const byFy = new Map(result.story.financials.map((f) => [f.financialYear, f]));

    // FY 2016-17 in rupees
    expect(byFy.get('2016-17')?.revenueCorrectedInr).toBe(1_840_000);
    expect(byFy.get('2016-17')?.profitCorrectedInr).toBe(-310_000);

    // FY 2020-21 missing gap
    expect(byFy.get('2020-21')?.missing).toBe(true);
    expect(byFy.get('2020-21')?.revenueCorrectedInr).toBeNull();

    // FY 2021-22 revised (S1171 wins over S1166)
    expect(byFy.get('2021-22')?.filingId).toBe('S1171');
    expect(byFy.get('2021-22')?.revenueCorrectedInr).toBe(41_290_000);

    // FY 2023-24 100x unit mismatch auto-corrected while preserving raw
    expect(byFy.get('2023-24')?.unitSuspect).toBe(true);
    expect(byFy.get('2023-24')?.revenueRawInr).toBe(891_000);
    expect(byFy.get('2023-24')?.revenueCorrectedInr).toBe(89_100_000);

    // FY 2024-25 in lakhs -> INR
    expect(byFy.get('2024-25')?.revenueCorrectedInr).toBe(112_460_000);
  });

  it('computes active directors and latest shareholders accurately', () => {
    if (!result.ok) throw new Error('Expected ok');
    expect(result.story.summary.activeDirectors).toEqual(['Meera Joshi', 'Farah Khan']);
    expect(result.story.summary.formerDirectors).toEqual(['Arvind Rao']);
    expect(result.story.summary.latestShareholders).toEqual({
      count: 5,
      financialYear: '2022-23',
    });
  });
});

describe('FileSure Data Engine — Edge Cases & Stress Test', () => {
  it('handles empty input safely', () => {
    const res = buildStory('   ');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('EMPTY_INPUT');
  });

  it('handles malformed JSON safely', () => {
    const res = buildStory('{ "company": "Broken", ');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('MALFORMED_JSON');
  });

  it('handles missing filings array', () => {
    const res = buildStory({ company: 'No Filings Ltd' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('INVALID_SCHEMA');
  });

  it('handles a single filing cleanly', () => {
    const res = buildStory({
      company: 'Solo Corp',
      filings: [{ id: 'F1', form: 'Incorporation', filed: '2024-01-10', directors: ['Asha'], capital_inr: 500000 }],
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.story.summary.activeDirectors).toEqual(['Asha']);
    expect(res.story.anomalies.length).toBe(0);
  });

  it('processes 1,000 filings in < 150ms and truncates very long names/notes', () => {
    const longCompany = 'A'.repeat(200);
    const filings = Array.from({ length: 1000 }, (_, i) => ({
      id: `BULK_${i}`,
      form: 'Share allotment',
      filed: `2020-01-${String((i % 28) + 1).padStart(2, '0')}`,
      financial_year: null,
      raised_inr: 100000,
      note: 'N'.repeat(400),
    }));

    const start = performance.now();
    const res = buildStory({ company: longCompany, filings });
    const elapsed = performance.now() - start;

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(elapsed).toBeLessThan(150);
    expect(res.story.summary.companyNameDisplay.length).toBeLessThanOrEqual(64);
    expect(res.story.pagination.isLargeDataset).toBe(true);
  });
});
4. Exact CompanyStory Output Shape
When you run npm test, all 8 test cases verify this contract:

summary: { companyName, companyNameDisplay, incorporatedDate, initialCapitalInr, activeDirectors, formerDirectors, latestShareholders, latestFinancials, totalFilingsRaw, totalFilingsValid, anomalyCounts, narrative }

financials: Ordered array of FinancialYearSummary (one per FY from first to last, including explicit missing: true gaps, revenueRawInr vs revenueCorrectedInr, marginPct, yoyRevenueGrowthPct, isRevised, and unitSuspect).

timeline: Reverse-chronological array of TimelineYearGroup (yearLabel, financials, events[]).

anomalies: Array of DataAnomaly (id, code, severity, title, description, resolution, affectedFilingIds, affectedYears).

pagination: { totalTimelineGroups, recommendedPageSize, isLargeDataset } for safe mobile/desktop rendering on large JSONs.

Run npm test locally to confirm everything is green—once you approve the CompanyStory shape, we can move straight into Phase 2 (the React + Tailwind + Recharts UI).

If you'd like a quick visual walkthrough of setting up Vite, React, and Tailwind CSS v4 from scratch, check out Vite + React + Tailwind CSS Setup from Scratch (2026 Guide).

I reviewed src/engine/ before moving to the UI and caught two issues we need to fix first:

Syntax bug in buildStory.ts: In the sortKey ternary, there's a stray - and 1 that will break TypeScript compilation.
Indian Financial Year (Apr–Mar) timeline grouping: Right now, events with financial_year: null (like Incorporation on 2016-07-11, Share allotment on 2019-02-15, or Director changes on 2020-12-02) get put into separate calendar-year buckets ("2016", "2019", "2020") instead of the matching Indian FY (FY 2016-17, FY 2018-19, FY 2020-21). That fragments the story. Please derive the Indian FY from filedIso (April–March) when financial_year is null so corporate events and financials appear together in a unified year-by-year timeline.
Once you fix buildStory.ts, let's build Phase 2: the complete UI (src/components/ and src/App.tsx). Design it as if it's going live on filesure.in tomorrow for CAs, lawyers, and business owners:

Aesthetic: Crisp, trustworthy Indian fintech/legal-tech look (clean slate/white surfaces, deep navy/indigo primary accents, emerald for profit/growth, amber/rose for data warnings, strong typographic hierarchy, tabular numerals for all ₹ figures).
Mobile-first: Everything must look and work effortlessly on a 375px phone screen as well as a 1440px laptop (no horizontal overflow, readable charts, clean stacked cards).
Sections:
Top Bar (HeaderBar.tsx): FileSure branding, company name (safely truncated), and a "Load / Test JSON" button.
Executive Summary (ExecutiveSummary.tsx): The 1-minute plain-English company story + 4 KPI cards (Latest Revenue, Latest Net Profit & Margin, Active Directors, Shareholders) + a subtle banner showing how many data issues were caught and handled.
Revenue & Profit Chart (FinancialsChart.tsx): Responsive Recharts combo chart (Revenue bars + Profit line) in ₹ Crores, with an explicit visual gap for missing FYs, a clear callout on suspected unit-mismatch years, and a prominent "Auto-Corrected vs. As-Filed" toggle so users can see the difference live.
Year-by-Year Story Timeline (StoryTimeline.tsx): Unified FY cards combining financials and corporate milestones (incorporation, share allotments, director changes, loans, superseded filings), with a Chronological / Reverse-Chronological toggle and pagination ("Show more") for large datasets.
Data Health & Issues Handled (DataAuditPanel.tsx): Clean, scannable breakdown grouped by severity showing the exact filing IDs, what was wrong, and how we handled it.
JSON Input & Edge-Case Modal (JsonInputModal.tsx): Lets the reviewer paste or upload any JSON, plus one-click test presets (Sample Company, Empty Input, Malformed JSON, Very Long / 500 Filings) so they can verify edge-case handling in seconds.
Please provide the updated buildStory.ts and all UI components cleanly.

Good catch on both—deriving the Indian Financial Year (April–March) from filedIso when financial_year is null keeps incorporation, share allotments, loans, and director changes anchored right alongside that year's financials.

Below is the fixed src/engine/buildStory.ts followed by the complete Phase 2 presentation layer (src/components/* and src/App.tsx), built with zero extra icon dependencies (crisp inline SVGs), tabular-nums for all ₹ figures, and mobile-first responsive layouts.

1. Fixed src/engine/buildStory.ts
TypeScript
import {
  AnomalySeverity,
  CompanyStory,
  ParseResult,
  TimelineYearGroup,
} from './types';
import { truncateText, validateInput } from './validate';
import { formatFy, normalizeFilings } from './normalize';
import { runAnomalyDetection } from './anomalies';

const LARGE_DATASET_THRESHOLD = 100;

export function formatInrShort(inr: number | null): string {
  if (inr === null) return 'N/A';
  const abs = Math.abs(inr);
  const sign = inr < 0 ? '-' : '';
  if (abs >= 10_000_000) return `${sign}₹${(abs / 10_000_000).toFixed(2)} Cr`;
  if (abs >= 100_000) return `${sign}₹${(abs / 100_000).toFixed(2)} L`;
  return `${sign}₹${abs.toLocaleString('en-IN')}`;
}

/** Derive Indian Financial Year (Apr–Mar) start year from an ISO YYYY-MM-DD date. */
export function deriveIndianFyStartYear(isoDate: string | null): number | null {
  if (!isoDate) return null;
  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(isoDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  return month >= 4 ? year : year - 1;
}

export function buildStory(rawInput: string | unknown): ParseResult {
  const validated = validateInput(rawInput);
  if (!validated.ok) return validated;

  const { company, note, filings: rawFilings } = validated.payload;
  const normalized = normalizeFilings(rawFilings);
  const { cleanFilings, financials, anomalies } = runAnomalyDetection(
    normalized,
    validated.skippedRecords
  );

  // Derive directors, incorporation, and latest shareholders — O(n)
  const activeSet = new Set<string>();
  const formerSet = new Set<string>();
  let incorporatedDate: string | null = null;
  let initialCapitalInr: number | null = null;
  let latestShareholders: { count: number; financialYear: string | null } | null = null;

  for (const f of cleanFilings) {
    if (f.formKey === 'incorporation') {
      incorporatedDate = f.filedIso;
      initialCapitalInr = f.amountInr;
      for (const d of f.directors ?? []) activeSet.add(d);
    } else if (f.formKey === 'director joined' && f.directorName) {
      activeSet.add(f.directorName);
      formerSet.delete(f.directorName);
    } else if (f.formKey === 'director left' && f.directorName) {
      activeSet.delete(f.directorName);
      formerSet.add(f.directorName);
    } else if (f.formKey === 'annual return' && typeof f.shareholders === 'number') {
      latestShareholders = { count: f.shareholders, financialYear: f.financialYear };
    }
  }

  // Group timeline by unified Indian FY (Apr–Mar) — O(n log n)
  const groupMap = new Map<string, TimelineYearGroup>();

  for (const fin of financials) {
    const label = `FY ${fin.financialYear}`;
    groupMap.set(label, {
      yearLabel: label,
      sortKey: fin.fyStartYear,
      financials: fin,
      events: [],
    });
  }

  for (const f of cleanFilings) {
    const startYear = f.fyStartYear ?? deriveIndianFyStartYear(f.filedIso);
    const label = startYear !== null ? `FY ${formatFy(startYear)}` : 'Undated';
    const sortKey = startYear !== null ? startYear : -1;

    if (!groupMap.has(label)) {
      groupMap.set(label, {
        yearLabel: label,
        sortKey,
        financials: null,
        events: [],
      });
    }
    groupMap.get(label)!.events.push(f);
  }

  const timeline = [...groupMap.values()].sort((a, b) => b.sortKey - a.sortKey);

  const anomalyCounts: Record<AnomalySeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };
  for (const a of anomalies) anomalyCounts[a.severity]++;

  const validFinancials = financials.filter((f) => !f.missing);
  const latestFinancials =
    validFinancials.length > 0 ? validFinancials[validFinancials.length - 1] : null;
  const firstFinancials = validFinancials.length > 0 ? validFinancials[0] : null;

  // Auto-generated 1-minute executive narrative
  const narrative: string[] = [];
  if (incorporatedDate) {
    narrative.push(
      `${truncateText(company, 80)} was incorporated on ${incorporatedDate}${
        initialCapitalInr ? ` with initial paid-up capital of ${formatInrShort(initialCapitalInr)}` : ''
      }.`
    );
  }
  if (latestFinancials) {
    const revStr = formatInrShort(latestFinancials.revenueCorrectedInr);
    const profStr = formatInrShort(latestFinancials.profitCorrectedInr);
    const firstRevStr =
      firstFinancials && firstFinancials.financialYear !== latestFinancials.financialYear
        ? ` (up from ${formatInrShort(firstFinancials.revenueCorrectedInr)} in FY ${firstFinancials.financialYear})`
        : '';
    narrative.push(
      `In FY ${latestFinancials.financialYear}, it reported revenue of ${revStr}${firstRevStr} and net profit of ${profStr}.`
    );
  }
  if (anomalies.length > 0) {
    narrative.push(
      `Our engine flagged ${anomalies.length} data quality issue(s) (${anomalyCounts.critical} critical, ${anomalyCounts.high} high) and normalized them transparently below.`
    );
  }

  const story: CompanyStory = {
    summary: {
      companyName: company,
      companyNameDisplay: truncateText(company, 64),
      sourceNote: note,
      incorporatedDate,
      initialCapitalInr,
      activeDirectors: [...activeSet],
      formerDirectors: [...formerSet],
      latestShareholders,
      latestFinancials,
      totalFilingsRaw: rawFilings.length,
      totalFilingsValid: cleanFilings.length,
      anomalyCounts,
      narrative,
    },
    financials,
    timeline,
    anomalies,
    pagination: {
      totalTimelineGroups: timeline.length,
      recommendedPageSize: timeline.length > 15 ? 8 : timeline.length || 8,
      isLargeDataset: cleanFilings.length >= LARGE_DATASET_THRESHOLD,
    },
  };

  return { ok: true, story };
}
2. Presentation Layer (src/components/)
src/components/HeaderBar.tsx
TypeScript
interface HeaderBarProps {
  companyName: string;
  companyNameDisplay: string;
  onOpenModal: () => void;
}

export function HeaderBar({
  companyName,
  companyNameDisplay,
  onOpenModal,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-950 text-sm font-bold tracking-tight text-white shadow-sm">
            FS
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                FileSure
              </span>
              <span className="hidden text-xs text-slate-400 sm:inline">•</span>
              <span className="hidden text-xs text-slate-500 sm:inline">
                MCA Company Story
              </span>
            </div>
            <h1
              title={companyName}
              className="truncate text-sm font-semibold text-slate-900 sm:text-base"
            >
              {companyNameDisplay}
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenModal}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-900 transition hover:bg-indigo-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:text-sm"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 4v12m0-12l-4 4m4-4l4 4"
            />
          </svg>
          <span>Load / Test JSON</span>
        </button>
      </div>
    </header>
  );
}
src/components/ExecutiveSummary.tsx
TypeScript
import { ExecutiveSummaryData } from '../engine/types';
import { formatInrShort } from '../engine/buildStory';

interface ExecutiveSummaryProps {
  summary: ExecutiveSummaryData;
  totalAnomalies: number;
  onJumpToAudit: () => void;
}

export function ExecutiveSummary({
  summary,
  totalAnomalies,
  onJumpToAudit,
}: ExecutiveSummaryProps) {
  const latest = summary.latestFinancials;
  const isProfitable = (latest?.profitCorrectedInr ?? 0) >= 0;

  return (
    <section className="space-y-5">
      {/* 1-Minute Plain-English Brief */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800">
            Executive Brief
          </span>
          <span className="text-xs text-slate-500 tabular-nums">
            {summary.totalFilingsValid} verified filings processed
          </span>
        </div>

        <h2
          title={summary.companyName}
          className="mt-3 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl"
        >
          {summary.companyNameDisplay}
        </h2>

        <div className="mt-3 space-y-1.5 text-sm leading-relaxed text-slate-700 sm:text-[15px]">
          {summary.narrative.length > 0 ? (
            summary.narrative.map((line, i) => <p key={i}>{line}</p>)
          ) : (
            <p>No narrative milestones available in the provided filings.</p>
          )}
        </div>

        {totalAnomalies > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs sm:text-sm">
            <div className="flex items-center gap-2 text-amber-950">
              <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-amber-500" />
              <span>
                <strong>{totalAnomalies} data issues</strong> caught &amp; handled
                ({summary.anomalyCounts.critical} critical, {summary.anomalyCounts.high} high)
              </span>
            </div>
            <button
              type="button"
              onClick={onJumpToAudit}
              className="font-semibold text-amber-900 underline decoration-amber-400 underline-offset-2 hover:text-amber-700"
            >
              Inspect audit log →
            </button>
          </div>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Latest Revenue
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-950 tabular-nums">
            {latest ? formatInrShort(latest.revenueCorrectedInr) : 'N/A'}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {latest ? `FY ${latest.financialYear}` : 'No accounts filed'}
            {latest?.yoyRevenueGrowthPct !== null && latest?.yoyRevenueGrowthPct !== undefined && (
              <span
                className={`ml-2 font-semibold ${
                  latest.yoyRevenueGrowthPct >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {latest.yoyRevenueGrowthPct >= 0 ? '+' : ''}
                {latest.yoyRevenueGrowthPct}% YoY
              </span>
            )}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Latest Net Profit
          </p>
          <p
            className={`mt-1.5 text-2xl font-bold tabular-nums ${
              latest
                ? isProfitable
                  ? 'text-emerald-700'
                  : 'text-rose-700'
                : 'text-slate-950'
            }`}
          >
            {latest ? formatInrShort(latest.profitCorrectedInr) : 'N/A'}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {latest?.marginPct !== null && latest?.marginPct !== undefined
              ? `${latest.marginPct}% net margin`
              : 'Margin unavailable'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Active Directors
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-950 tabular-nums">
            {summary.activeDirectors.length}
          </p>
          <p className="mt-1 truncate text-xs text-slate-600" title={summary.activeDirectors.join(', ')}>
            {summary.activeDirectors.length > 0
              ? summary.activeDirectors.join(', ')
              : 'Not reported'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Shareholders
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-950 tabular-nums">
            {summary.latestShareholders ? summary.latestShareholders.count : 'N/A'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.latestShareholders?.financialYear
              ? `Last reported: FY ${summary.latestShareholders.financialYear}`
              : 'No annual return filed'}
          </p>
        </div>
      </div>
    </section>
  );
}
src/components/FinancialsChart.tsx
TypeScript
import { useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FinancialYearSummary } from '../engine/types';

interface FinancialsChartProps {
  financials: FinancialYearSummary[];
}

interface ChartPoint {
  fy: string;
  revenueCr: number | null;
  profitCr: number | null;
  missing: boolean;
  unitSuspect: boolean;
  isRevised: boolean;
}

const toCr = (inr: number | null): number | null =>
  inr === null ? null : Number((inr / 10_000_000).toFixed(2));

export function FinancialsChart({ financials }: FinancialsChartProps) {
  const [useCorrected, setUseCorrected] = useState(true);

  const hasUnitSuspect = financials.some((f) => f.unitSuspect);
  const missingYears = financials.filter((f) => f.missing).map((f) => f.financialYear);
  const suspectYears = financials.filter((f) => f.unitSuspect).map((f) => f.financialYear);

  const data: ChartPoint[] = financials.map((f) => ({
    fy: f.financialYear,
    revenueCr: f.missing
      ? null
      : toCr(useCorrected ? f.revenueCorrectedInr : f.revenueRawInr),
    profitCr: f.missing
      ? null
      : toCr(useCorrected ? f.profitCorrectedInr : f.profitRawInr),
    missing: f.missing,
    unitSuspect: f.unitSuspect,
    isRevised: f.isRevised,
  }));

  if (financials.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="text-base font-bold text-slate-900">Revenue &amp; Net Profit</h3>
        <p className="mt-2 text-sm text-slate-500">
          No Accounts filings available to chart.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-bold text-slate-950 sm:text-lg">
            Revenue &amp; Net Profit (₹ Crores)
          </h3>
          <p className="text-xs text-slate-500">
            All monetary units normalized to ₹ Crores. Gaps indicate missing MCA filings.
          </p>
        </div>

        {hasUnitSuspect && (
          <div className="inline-flex self-start rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setUseCorrected(true)}
              className={`rounded-md px-3 py-1.5 transition ${
                useCorrected
                  ? 'bg-indigo-950 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Auto-Corrected
            </button>
            <button
              type="button"
              onClick={() => setUseCorrected(false)}
              className={`rounded-md px-3 py-1.5 transition ${
                !useCorrected
                  ? 'bg-rose-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              As-Filed (Raw)
            </button>
          </div>
        )}
      </div>

      {/* Contextual callouts */}
      {(suspectYears.length > 0 || missingYears.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {suspectYears.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-900">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              FY {suspectYears.join(', ')}: Suspected 100x unit mismatch (
              {useCorrected ? 'showing corrected ₹ Cr' : 'showing raw as-filed'})
            </span>
          )}
          {missingYears.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
              Missing Accounts: FY {missingYears.join(', ')}
            </span>
          )}
        </div>
      )}

      <div className="mt-5 h-72 w-full sm:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="fy"
              tick={{ fontSize: 11, fill: '#475569' }}
              axisLine={{ stroke: '#cbd5e1' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#475569' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `₹${v}`}
            />
            <ReferenceLine y={0} stroke="#94a3b8" />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload || payload.length === 0) return null;
                const pt = payload[0].payload as ChartPoint;
                return (
                  <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
                    <p className="font-bold text-slate-900">FY {label}</p>
                    {pt.missing ? (
                      <p className="mt-1 text-slate-500">No Accounts filed for this year</p>
                    ) : (
                      <div className="mt-1.5 space-y-1 tabular-nums">
                        <p className="text-indigo-900">
                          Revenue: <strong>₹{pt.revenueCr} Cr</strong>
                        </p>
                        <p
                          className={
                            (pt.profitCr ?? 0) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }
                        >
                          Net Profit: <strong>₹{pt.profitCr} Cr</strong>
                        </p>
                        {pt.unitSuspect && (
                          <p className="pt-1 text-[11px] font-medium text-amber-700">
                            {useCorrected
                              ? '★ Auto-corrected from Lakhs → Crores'
                              : '⚠ Raw as-filed value (likely 100x off)'}
                          </p>
                        )}
                        {pt.isRevised && (
                          <p className="text-[11px] text-slate-500">Using revised filing</p>
                        )}
                      </div>
                    )}
                  </div>
                );
              }}
            />
            <Bar
              dataKey="revenueCr"
              name="Revenue (₹ Cr)"
              fill="#312e81"
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
            />
            <Line
              type="monotone"
              dataKey="profitCr"
              name="Net Profit (₹ Cr)"
              stroke="#059669"
              strokeWidth={2.5}
              dot={{ r: 4, fill: '#059669', strokeWidth: 2, stroke: '#ffffff' }}
              connectNulls={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
src/components/StoryTimeline.tsx
TypeScript
import { useState } from 'react';
import { NormalizedFiling, TimelineYearGroup } from '../engine/types';
import { formatInrShort } from '../engine/buildStory';

interface StoryTimelineProps {
  timeline: TimelineYearGroup[];
  recommendedPageSize: number;
}

function describeEvent(e: NormalizedFiling): string {
  switch (e.formKey) {
    case 'incorporation':
      return `Incorporated with capital ${formatInrShort(e.amountInr)}${
        e.directors?.length ? ` • Founders: ${e.directors.join(', ')}` : ''
      }`;
    case 'share allotment':
      return `Allotted ${e.shares?.toLocaleString('en-IN') ?? '?'} shares, raising ${formatInrShort(
        e.amountInr
      )}`;
    case 'loan registered':
      return `Loan registered: ${formatInrShort(e.amountInr)}${e.lender ? ` from ${e.lender}` : ''}`;
    case 'loan repaid':
      return `Loan repaid: ${formatInrShort(e.amountInr)}${e.lender ? ` to ${e.lender}` : ''}`;
    case 'director joined':
      return `Director appointed: ${e.directorName ?? 'Unknown'}`;
    case 'director left':
      return `Director resigned: ${e.directorName ?? 'Unknown'}`;
    case 'annual return':
      return `Annual Return filed • ${e.shareholders ?? '?'} shareholder(s)`;
    case 'accounts':
      return `Accounts filed (${e.revenueRaw ?? '?'} ${e.unit} rev, ${e.profitRaw ?? '?'} ${e.unit} profit)`;
    default:
      return e.noteDisplay ?? e.form;
  }
}

export function StoryTimeline({ timeline, recommendedPageSize }: StoryTimelineProps) {
  const [reverseChron, setReverseChron] = useState(true);
  const [visibleCount, setVisibleCount] = useState(recommendedPageSize);

  const ordered = reverseChron ? timeline : [...timeline].reverse();
  const visible = ordered.slice(0, visibleCount);
  const remaining = ordered.length - visible.length;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-950 sm:text-lg">
            Year-by-Year Company Story
          </h3>
          <p className="text-xs text-slate-500">
            Financials and corporate milestones grouped by Indian Financial Year (Apr–Mar).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setReverseChron((v) => !v)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          Order: {reverseChron ? 'Newest First' : 'Oldest First'}
        </button>
      </div>

      <div className="mt-5 space-y-4">
        {visible.map((group) => {
          const fin = group.financials;
          return (
            <div
              key={group.yearLabel}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                <span className="text-sm font-bold text-indigo-950">{group.yearLabel}</span>

                {fin ? (
                  fin.missing ? (
                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      Accounts Missing
                    </span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                      <span className="font-semibold text-slate-900">
                        Rev: {formatInrShort(fin.revenueCorrectedInr)}
                      </span>
                      <span
                        className={`font-semibold ${
                          (fin.profitCorrectedInr ?? 0) >= 0
                            ? 'text-emerald-700'
                            : 'text-rose-700'
                        }`}
                      >
                        Profit: {formatInrShort(fin.profitCorrectedInr)}
                      </span>
                      {fin.marginPct !== null && (
                        <span className="text-slate-500">({fin.marginPct}%)</span>
                      )}
                      {fin.isRevised && (
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                          Revised
                        </span>
                      )}
                      {fin.unitSuspect && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
                          Unit Corrected
                        </span>
                      )}
                    </div>
                  )
                ) : null}
              </div>

              {group.events.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {group.events.map((ev) => (
                    <li
                      key={`${ev.id}-${ev.originalIndex}`}
                      className={`flex flex-col gap-1 rounded-lg bg-white px-3 py-2 text-xs border ${
                        ev.superseded
                          ? 'border-dashed border-slate-300 opacity-65'
                          : 'border-slate-200/80'
                      } sm:flex-row sm:items-center sm:justify-between`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-slate-500">
                          {ev.id}
                        </span>
                        <span className="font-semibold text-slate-900">{ev.form}</span>
                        <span className="text-slate-600">{describeEvent(ev)}</span>
                        {ev.superseded && (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                            Superseded by {ev.supersededBy}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums">
                        {ev.filedIso ?? 'Undated'}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2.5 text-xs italic text-slate-500">
                  No filings recorded for this financial year.
                </p>
              )}
            </div>
          );
        })}
      </div>

      {remaining > 0 && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + recommendedPageSize)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Show more ({remaining} remaining)
          </button>
        </div>
      )}
    </section>
  );
}
src/components/DataAuditPanel.tsx
TypeScript
import { AnomalySeverity, DataAnomaly } from '../engine/types';

interface DataAuditPanelProps {
  anomalies: DataAnomaly[];
}

const SEVERITY_ORDER: AnomalySeverity[] = ['critical', 'high', 'medium', 'low'];

const SEVERITY_STYLES: Record<
  AnomalySeverity,
  { badge: string; border: string; label: string }
> = {
  critical: {
    badge: 'bg-rose-100 text-rose-800',
    border: 'border-rose-200',
    label: 'Critical',
  },
  high: {
    badge: 'bg-amber-100 text-amber-900',
    border: 'border-amber-200',
    label: 'High',
  },
  medium: {
    badge: 'bg-indigo-100 text-indigo-800',
    border: 'border-indigo-200',
    label: 'Medium',
  },
  low: {
    badge: 'bg-slate-200 text-slate-700',
    border: 'border-slate-200',
    label: 'Low',
  },
};

export function DataAuditPanel({ anomalies }: DataAuditPanelProps) {
  if (anomalies.length === 0) {
    return (
      <section
        id="data-audit"
        className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5"
      >
        <h3 className="text-base font-bold text-emerald-950">
          Data Health: Clean
        </h3>
        <p className="mt-1 text-sm text-emerald-800">
          No duplicates, unit mismatches, missing years, or chronological conflicts were detected.
        </p>
      </section>
    );
  }

  return (
    <section
      id="data-audit"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-950 sm:text-lg">
            Data Health &amp; Issues Handled ({anomalies.length})
          </h3>
          <p className="text-xs text-slate-500">
            Every anomaly detected in the raw MCA JSON and the exact rule applied.
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {SEVERITY_ORDER.map((sev) => {
          const items = anomalies.filter((a) => a.severity === sev);
          if (items.length === 0) return null;
          const style = SEVERITY_STYLES[sev];

          return items.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl border ${style.border} bg-slate-50/40 p-4`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${style.badge}`}
                >
                  {style.label}
                </span>
                <h4 className="text-sm font-bold text-slate-900">{item.title}</h4>
                {item.affectedFilingIds.length > 0 && (
                  <span className="ml-auto font-mono text-[11px] text-slate-500">
                    IDs: {item.affectedFilingIds.join(', ')}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
                {item.description}
              </p>
              <p className="mt-1.5 text-xs font-medium text-slate-900">
                <span className="text-slate-500">Handled:</span> {item.resolution}
              </p>
            </div>
          ));
        })}
      </div>
    </section>
  );
}
src/components/JsonInputModal.tsx
TypeScript
import { ChangeEvent, useState } from 'react';
import sampleFilings from '../data/sampleFilings.json';

interface JsonInputModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (rawJson: string) => void;
}

function generateBulkPreset(): string {
  const filings = Array.from({ length: 500 }, (_, i) => ({
    id: `B${1000 + i}`,
    form: i % 5 === 0 ? 'Share allotment' : 'Director joined',
    filed: `${2015 + (i % 10)}-${String((i % 12) + 1).padStart(2, '0')}-${String(
      (i % 28) + 1
    ).padStart(2, '0')}`,
    financial_year: null,
    shares: 1000,
    raised_inr: 250000,
    name: `Director ${i + 1}`,
  }));
  return JSON.stringify(
    {
      company: 'Very Long Stress Test Industrial Holdings Private Limited (500 Filings)',
      filings,
    },
    null,
    2
  );
}

export function JsonInputModal({ isOpen, onClose, onApply }: JsonInputModalProps) {
  const [text, setText] = useState('');

  if (!isOpen) return null;

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setText(String(reader.result ?? ''));
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-950">Load or Test MCA JSON</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            ✕
          </button>
        </div>

        {/* One-click edge-case presets */}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setText(JSON.stringify(sampleFilings, null, 2))}
            className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-900 hover:bg-indigo-100"
          >
            Sample Company
          </button>
          <button
            type="button"
            onClick={() => setText('')}
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Empty Input
          </button>
          <button
            type="button"
            onClick={() => setText('{ "company": "Broken Corp", "filings": [ ')}
            className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100"
          >
            Malformed JSON
          </button>
          <button
            type="button"
            onClick={() => setText(generateBulkPreset())}
            className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            500 Filings (Stress Test)
          </button>
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste MCA filings JSON here..."
          rows={10}
          className="mt-3 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="cursor-pointer text-xs font-semibold text-indigo-700 hover:underline">
            Upload .json file
            <input type="file" accept=".json,application/json" onChange={handleFile} className="hidden" />
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onApply(text);
                onClose();
              }}
              className="rounded-lg bg-indigo-950 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-900"
            >
              Analyze Filings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
src/App.tsx
TypeScript
import { useMemo, useState } from 'react';
import sampleFilings from './data/sampleFilings.json';
import { buildStory } from './engine/buildStory';
import { HeaderBar } from './components/HeaderBar';
import { ExecutiveSummary } from './components/ExecutiveSummary';
import { FinancialsChart } from './components/FinancialsChart';
import { StoryTimeline } from './components/StoryTimeline';
import { DataAuditPanel } from './components/DataAuditPanel';
import { JsonInputModal } from './components/JsonInputModal';

export default function App() {
  const [rawInput, setRawInput] = useState<string | unknown>(sampleFilings);
  const [modalOpen, setModalOpen] = useState(false);

  const result = useMemo(() => buildStory(rawInput), [rawInput]);

  const jumpToAudit = () => {
    document.getElementById('data-audit')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <HeaderBar
        companyName={result.ok ? result.story.summary.companyName : 'Invalid Payload'}
        companyNameDisplay={
          result.ok ? result.story.summary.companyNameDisplay : 'Unable to Parse Filings'
        }
        onOpenModal={() => setModalOpen(true)}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {!result.ok ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-950">
            <h2 className="text-base font-bold">Could not generate company story</h2>
            <p className="mt-1 text-sm text-rose-800">{result.error}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="rounded-lg bg-rose-800 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-900"
              >
                Edit JSON
              </button>
              <button
                type="button"
                onClick={() => setRawInput(sampleFilings)}
                className="rounded-lg border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-900 hover:bg-rose-100"
              >
                Reset to Sample Company
              </button>
            </div>
          </div>
        ) : (
          <>
            <ExecutiveSummary
              summary={result.story.summary}
              totalAnomalies={result.story.anomalies.length}
              onJumpToAudit={jumpToAudit}
            />
            <FinancialsChart financials={result.story.financials} />
            <StoryTimeline
              timeline={result.story.timeline}
              recommendedPageSize={result.story.pagination.recommendedPageSize}
            />
            <DataAuditPanel anomalies={result.story.anomalies} />
          </>
        )}
      </main>

      <JsonInputModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onApply={(json) => setRawInput(json)}
      />
    </div>
  );
}
Run npm test and npm run dev to verify everything end-to-end. Once you've tested it on mobile and desktop, let me know if you want to add a print/PDF export view or deploy config for Vercel/GitHub Pages.

I tested the app locally on desktop and mobile—the layout, chart toggle, and edge-case presets work well. Before deploying, let's tighten two UX details and prepare for deployment:

Inline anomaly badges in StoryTimeline: Pass anomalies into StoryTimeline.tsx so any filing ID flagged as Critical or High (like the loan chronology conflict S1190) displays a subtle warning pill right on that timeline row, rather than only in the bottom audit panel.
Reset pagination & cap per-year events: When the user loads a new JSON in the modal, reset StoryTimeline's pagination state (e.g., via a key or useEffect), and if a single financial year has more than 10 events (like in the 500-filing stress test), show the first 8 with a "Show all X filings" button so mobile stays fast.
Deployment & README: Give me a concise, clear README.md explaining the architecture, the data anomalies handled, and how to run tests, plus any config needed to deploy cleanly to Vercel (or GitHub Pages).
1. Updated src/components/StoryTimeline.tsx
Adds inline Critical / High anomaly pills on affected filing rows (clickable to jump to the audit panel) and caps per-year event lists at 8 whenever a financial year has more than 10 filings.

TypeScript
import { useMemo, useState } from 'react';
import { DataAnomaly, NormalizedFiling, TimelineYearGroup } from '../engine/types';
import { formatInrShort } from '../engine/buildStory';

interface StoryTimelineProps {
  timeline: TimelineYearGroup[];
  anomalies: DataAnomaly[];
  recommendedPageSize: number;
  onJumpToAudit?: () => void;
}

const EVENT_CAP_THRESHOLD = 10;
const EVENT_INITIAL_SHOW = 8;

function shortAnomalyLabel(a: DataAnomaly): string {
  switch (a.code) {
    case 'LOAN_CHRONOLOGY_CONFLICT':
      return 'Date Conflict';
    case 'UNIT_SCALE_SUSPECT':
      return '100x Unit Suspect';
    case 'REVISED_FILING':
      return 'Revised';
    case 'DUPLICATE_FILING':
      return 'Duplicate Removed';
    default:
      return a.severity === 'critical' ? 'Critical Issue' : 'High Issue';
  }
}

function describeEvent(e: NormalizedFiling): string {
  switch (e.formKey) {
    case 'incorporation':
      return `Incorporated with capital ${formatInrShort(e.amountInr)}${
        e.directors?.length ? ` • Founders: ${e.directors.join(', ')}` : ''
      }`;
    case 'share allotment':
      return `Allotted ${e.shares?.toLocaleString('en-IN') ?? '?'} shares, raising ${formatInrShort(
        e.amountInr
      )}`;
    case 'loan registered':
      return `Loan registered: ${formatInrShort(e.amountInr)}${e.lender ? ` from ${e.lender}` : ''}`;
    case 'loan repaid':
      return `Loan repaid: ${formatInrShort(e.amountInr)}${e.lender ? ` to ${e.lender}` : ''}`;
    case 'director joined':
      return `Director appointed: ${e.directorName ?? 'Unknown'}`;
    case 'director left':
      return `Director resigned: ${e.directorName ?? 'Unknown'}`;
    case 'annual return':
      return `Annual Return filed • ${e.shareholders ?? '?'} shareholder(s)`;
    case 'accounts':
      return `Accounts filed (${e.revenueRaw ?? '?'} ${e.unit} rev, ${e.profitRaw ?? '?'} ${e.unit} profit)`;
    default:
      return e.noteDisplay ?? e.form;
  }
}

export function StoryTimeline({
  timeline,
  anomalies,
  recommendedPageSize,
  onJumpToAudit,
}: StoryTimelineProps) {
  const [reverseChron, setReverseChron] = useState(true);
  const [visibleCount, setVisibleCount] = useState(recommendedPageSize);
  const [expandedYears, setExpandedYears] = useState<Record<string, boolean>>({});

  // Map filing ID -> Critical/High anomalies in O(a)
  const anomaliesByFilingId = useMemo(() => {
    const map = new Map<string, DataAnomaly[]>();
    for (const a of anomalies) {
      if (a.severity !== 'critical' && a.severity !== 'high') continue;
      for (const fid of a.affectedFilingIds) {
        const list = map.get(fid) ?? [];
        list.push(a);
        map.set(fid, list);
      }
    }
    return map;
  }, [anomalies]);

  const ordered = reverseChron ? timeline : [...timeline].reverse();
  const visible = ordered.slice(0, visibleCount);
  const remaining = ordered.length - visible.length;

  const toggleYearExpand = (yearLabel: string) => {
    setExpandedYears((prev) => ({ ...prev, [yearLabel]: !prev[yearLabel] }));
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-950 sm:text-lg">
            Year-by-Year Company Story
          </h3>
          <p className="text-xs text-slate-500">
            Financials and corporate milestones grouped by Indian Financial Year (Apr–Mar).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setReverseChron((v) => !v)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          Order: {reverseChron ? 'Newest First' : 'Oldest First'}
        </button>
      </div>

      <div className="mt-5 space-y-4">
        {visible.map((group) => {
          const fin = group.financials;
          const isCapped = group.events.length > EVENT_CAP_THRESHOLD;
          const isExpanded = Boolean(expandedYears[group.yearLabel]);
          const shownEvents =
            isCapped && !isExpanded
              ? group.events.slice(0, EVENT_INITIAL_SHOW)
              : group.events;

          return (
            <div
              key={group.yearLabel}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-indigo-950">{group.yearLabel}</span>
                  {group.events.length > 0 && (
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      ({group.events.length} {group.events.length === 1 ? 'filing' : 'filings'})
                    </span>
                  )}
                </div>

                {fin ? (
                  fin.missing ? (
                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      Accounts Missing
                    </span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                      <span className="font-semibold text-slate-900">
                        Rev: {formatInrShort(fin.revenueCorrectedInr)}
                      </span>
                      <span
                        className={`font-semibold ${
                          (fin.profitCorrectedInr ?? 0) >= 0
                            ? 'text-emerald-700'
                            : 'text-rose-700'
                        }`}
                      >
                        Profit: {formatInrShort(fin.profitCorrectedInr)}
                      </span>
                      {fin.marginPct !== null && (
                        <span className="text-slate-500">({fin.marginPct}%)</span>
                      )}
                      {fin.isRevised && (
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                          Revised
                        </span>
                      )}
                      {fin.unitSuspect && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
                          Unit Corrected
                        </span>
                      )}
                    </div>
                  )
                ) : null}
              </div>

              {shownEvents.length > 0 ? (
                <>
                  <ul className="mt-3 space-y-2">
                    {shownEvents.map((ev) => {
                      // Avoid duplicating the "Superseded" badge with a "Revised" pill
                      const rowFlags = (anomaliesByFilingId.get(ev.id) ?? []).filter(
                        (a) => !(ev.superseded && a.code === 'REVISED_FILING')
                      );

                      return (
                        <li
                          key={`${ev.id}-${ev.originalIndex}`}
                          className={`flex flex-col gap-1.5 rounded-lg border bg-white px-3 py-2 text-xs ${
                            ev.superseded
                              ? 'border-dashed border-slate-300 opacity-65'
                              : rowFlags.some((f) => f.severity === 'critical')
                                ? 'border-rose-200/90'
                                : 'border-slate-200/80'
                          } sm:flex-row sm:items-center sm:justify-between`}
                        >
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <span className="font-mono text-[11px] font-semibold text-slate-500">
                              {ev.id}
                            </span>
                            <span className="font-semibold text-slate-900">{ev.form}</span>
                            <span className="text-slate-600">{describeEvent(ev)}</span>

                            {ev.superseded && (
                              <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                Superseded by {ev.supersededBy}
                              </span>
                            )}

                            {rowFlags.map((flag) => (
                              <button
                                key={flag.id}
                                type="button"
                                title={flag.description}
                                onClick={onJumpToAudit}
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                                  flag.severity === 'critical'
                                    ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                                    : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    flag.severity === 'critical' ? 'bg-rose-600' : 'bg-amber-600'
                                  }`}
                                />
                                {shortAnomalyLabel(flag)}
                              </button>
                            ))}
                          </div>
                          <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums">
                            {ev.filedIso ?? 'Undated'}
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  {isCapped && (
                    <div className="mt-2.5">
                      <button
                        type="button"
                        onClick={() => toggleYearExpand(group.yearLabel)}
                        className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline"
                      >
                        {isExpanded
                          ? 'Show fewer filings'
                          : `Show all ${group.events.length} filings`}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <p className="mt-2.5 text-xs italic text-slate-500">
                  No filings recorded for this financial year.
                </p>
              )}
            </div>
          );
        })}
      </div>

      {remaining > 0 && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + recommendedPageSize)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Show more years ({remaining} remaining)
          </button>
        </div>
      )}
    </section>
  );
}
2. Updated src/App.tsx
Uses a datasetVersion key on <StoryTimeline> so loading any new JSON cleanly resets year pagination and per-year expanded states.

TypeScript
import { useMemo, useState } from 'react';
import sampleFilings from './data/sampleFilings.json';
import { buildStory } from './engine/buildStory';
import { HeaderBar } from './components/HeaderBar';
import { ExecutiveSummary } from './components/ExecutiveSummary';
import { FinancialsChart } from './components/FinancialsChart';
import { StoryTimeline } from './components/StoryTimeline';
import { DataAuditPanel } from './components/DataAuditPanel';
import { JsonInputModal } from './components/JsonInputModal';

export default function App() {
  const [rawInput, setRawInput] = useState<string | unknown>(sampleFilings);
  const [datasetVersion, setDatasetVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  const result = useMemo(() => buildStory(rawInput), [rawInput]);

  const handleLoadJson = (nextInput: string | unknown) => {
    setRawInput(nextInput);
    setDatasetVersion((v) => v + 1);
  };

  const jumpToAudit = () => {
    document.getElementById('data-audit')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <HeaderBar
        companyName={result.ok ? result.story.summary.companyName : 'Invalid Payload'}
        companyNameDisplay={
          result.ok ? result.story.summary.companyNameDisplay : 'Unable to Parse Filings'
        }
        onOpenModal={() => setModalOpen(true)}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {!result.ok ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-950">
            <h2 className="text-base font-bold">Could not generate company story</h2>
            <p className="mt-1 text-sm text-rose-800">{result.error}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="rounded-lg bg-rose-800 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-900"
              >
                Edit JSON
              </button>
              <button
                type="button"
                onClick={() => handleLoadJson(sampleFilings)}
                className="rounded-lg border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-900 hover:bg-rose-100"
              >
                Reset to Sample Company
              </button>
            </div>
          </div>
        ) : (
          <>
            <ExecutiveSummary
              summary={result.story.summary}
              totalAnomalies={result.story.anomalies.length}
              onJumpToAudit={jumpToAudit}
            />
            <FinancialsChart financials={result.story.financials} />
            <StoryTimeline
              key={datasetVersion}
              timeline={result.story.timeline}
              anomalies={result.story.anomalies}
              recommendedPageSize={result.story.pagination.recommendedPageSize}
              onJumpToAudit={jumpToAudit}
            />
            <DataAuditPanel anomalies={result.story.anomalies} />
          </>
        )}
      </main>

      <JsonInputModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onApply={handleLoadJson}
      />
    </div>
  );
}
3. Deployment Config
Option A: Vercel (Recommended — Zero Config)
Push the repo to GitHub and import it in Vercel. Vite is auto-detected (npm run build → dist). Add a minimal vercel.json at the project root for clean SPA rewrites:

JSON

Tree

Code

{

Copy path

rewrites
:
[

Copy path

0
:
{

Copy path
source
:
"/(.*)"

Copy path
destination
:
"/index.html"

Copy path
Option B: GitHub Pages
Update vite.config.ts to read GITHUB_PAGES so local dev and Vercel remain at /, while GitHub Pages uses your repo subpath:

TypeScript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: process.env.GITHUB_PAGES ? '/filesure-story/' : '/',
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
Then add .github/workflows/deploy.yml:

YAML

Tree

Code
name
:
Deploy to GitHub Pages

Copy path

on
:

Copy path

push
:

Copy path

branches
:
1 item

Copy path

permissions
:

Copy path
contents
:
read

Copy path
pages
:
write

Copy path
id-token
:
write

Copy path

jobs
:

Copy path

build-and-deploy
:

Copy path

environment
:
2 keys

Copy path
runs-on
:
ubuntu-latest

Copy path

steps
:
7 items

Copy path
4. README.md
Markdown
# FileSure — MCA Company Story

A single-page web application that transforms raw Indian corporate (MCA-style) JSON filings into a clear, executive-ready company story readable in under 60 seconds on both mobile and desktop.

## Architecture

The codebase enforces a strict separation between data processing and UI rendering:

- **`src/engine/` (Pure TypeScript, zero React/DOM dependencies)**
  - `validate.ts` — Safe JSON parsing, schema validation, and text truncation for oversized strings.
  - `normalize.ts` — Date normalization (`YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MM-YYYY`) and exact INR conversion across `rupees`, `lakhs`, and `crores`.
  - `anomalies.ts` — 100% data-driven anomaly detection running in $O(n \log n)$ time.
  - `buildStory.ts` — Aggregates financials, active/former directors, Indian FY (Apr–Mar) timeline groups, and a plain-English executive narrative into a single `CompanyStory` view model.
- **`src/components/` (Presentation Layer)**
  - `ExecutiveSummary.tsx` — 1-minute narrative, 4 KPI cards, and data-health summary banner.
  - `FinancialsChart.tsx` — Responsive Recharts combo chart (Revenue bars + Net Profit line in ₹ Crores) with missing-FY gaps and an **Auto-Corrected vs. As-Filed** toggle.
  - `StoryTimeline.tsx` — Unified Indian FY timeline combining financials, corporate milestones, inline Critical/High anomaly pills, and pagination for large payloads.
  - `DataAuditPanel.tsx` — Transparent severity-grouped log of every anomaly detected and how it was handled.
  - `JsonInputModal.tsx` — Paste or upload custom JSON, plus one-click presets (Sample Company, Empty, Malformed, 500-Filing Stress Test).

## Data Anomalies Detected & Handled

1. **100x Unit Mismatches (`UNIT_SCALE_SUSPECT`)** — Detects filings tagged `lakhs` whose revenue drops ~100x relative to adjacent years and restores continuity as `crores`, with a live UI toggle to inspect raw values.
2. **Loan Chronology Conflicts (`LOAN_CHRONOLOGY_CONFLICT`)** — Flags repayments dated earlier than the corresponding loan registration without mutating source dates.
3. **Duplicate Filings & Date Format Drift (`DUPLICATE_FILING`, `DATE_FORMAT_DRIFT`)** — Normalizes mixed date formats to ISO `YYYY-MM-DD` before deduplicating exact matches.
4. **Revised / Superseded Accounts (`REVISED_FILING`)** — Promotes revised or latest FY accounts to canonical KPIs/charts while retaining earlier filings marked as superseded.
5. **Missing Financial Years (`MISSING_FINANCIAL_YEAR`)** — Renders explicit chart gaps and timeline placeholders instead of fabricating data.
6. **Mixed Monetary Units (`MIXED_MONETARY_UNITS`)** — Normalizes all figures internally to exact INR.
7. **Missing Annual Returns (`MISSING_ANNUAL_RETURNS`)** — Tracks missing years and displays the latest reported shareholder count with its FY.
8. **Out-of-Order Input (`OUT_OF_ORDER_INPUT`)** — Sorts deterministically by normalized date and financial year.

## Local Development & Testing

```bash
npm install
npm test        # Runs Vitest suite (sample filings + edge cases + 1,000-filing stress test)
npm run dev     # Starts local dev server
npm run build   # Produces production bundle in dist/

Run `npm test && npm run build` locally to verify a clean TypeScript compile and green test suite before pushing to Vercel or GitHub Pages.
