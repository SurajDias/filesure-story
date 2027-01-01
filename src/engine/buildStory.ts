import type { AnomalySeverity, CompanyStory, ParseResult, TimelineYearGroup } from './types';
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
  const { cleanFilings, financials, anomalies } = runAnomalyDetection(normalized, validated.skippedRecords);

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

  const groupMap = new Map<string, TimelineYearGroup>();
  for (const fin of financials) {
    const label = `FY ${fin.financialYear}`;
    groupMap.set(label, { yearLabel: label, sortKey: fin.fyStartYear, financials: fin, events: [] });
  }
  for (const f of cleanFilings) {
    const startYear = f.fyStartYear ?? deriveIndianFyStartYear(f.filedIso);
    const label = startYear !== null ? `FY ${formatFy(startYear)}` : 'Undated';
    const sortKey = startYear !== null ? startYear : -1;
    if (!groupMap.has(label)) groupMap.set(label, { yearLabel: label, sortKey, financials: null, events: [] });
    groupMap.get(label)!.events.push(f);
  }
  const timeline = [...groupMap.values()].sort((a, b) => b.sortKey - a.sortKey);

  const anomalyCounts: Record<AnomalySeverity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const a of anomalies) anomalyCounts[a.severity]++;
  const validFinancials = financials.filter((f) => !f.missing);
  const latestFinancials = validFinancials.length > 0 ? validFinancials[validFinancials.length - 1] : null;
  const firstFinancials = validFinancials.length > 0 ? validFinancials[0] : null;
  const narrative: string[] = [];
  if (incorporatedDate) narrative.push(`${truncateText(company, 80)} was incorporated on ${incorporatedDate}${initialCapitalInr ? ` with initial paid-up capital of ${formatInrShort(initialCapitalInr)}` : ''}.`);
  if (latestFinancials) {
    const firstRevStr = firstFinancials && firstFinancials.financialYear !== latestFinancials.financialYear ? ` (up from ${formatInrShort(firstFinancials.revenueCorrectedInr)} in FY ${firstFinancials.financialYear})` : '';
    narrative.push(`In FY ${latestFinancials.financialYear}, it reported revenue of ${formatInrShort(latestFinancials.revenueCorrectedInr)}${firstRevStr} and net profit of ${formatInrShort(latestFinancials.profitCorrectedInr)}.`);
  }
  if (anomalies.length > 0) narrative.push(`Our engine flagged ${anomalies.length} data quality issue(s) (${anomalyCounts.critical} critical, ${anomalyCounts.high} high) and normalized them transparently below.`);

  const story: CompanyStory = {
    summary: { companyName: company, companyNameDisplay: truncateText(company, 64), sourceNote: note, incorporatedDate, initialCapitalInr, activeDirectors: [...activeSet], formerDirectors: [...formerSet], latestShareholders, latestFinancials, totalFilingsRaw: rawFilings.length, totalFilingsValid: cleanFilings.length, anomalyCounts, narrative },
    financials,
    timeline,
    anomalies,
    pagination: { totalTimelineGroups: timeline.length, recommendedPageSize: timeline.length > 15 ? 8 : timeline.length || 8, isLargeDataset: cleanFilings.length >= LARGE_DATASET_THRESHOLD },
  };
  return { ok: true, story };
}
