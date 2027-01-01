import type { RawFiling, RawPayload } from './types';

export const MAX_TEXT_LENGTH = 120;
export const MAX_NOTE_LENGTH = 200;
export function truncateText(value: string, max = MAX_TEXT_LENGTH): string { const trimmed = value.trim(); if (trimmed.length <= max) return trimmed; return `${trimmed.slice(0, max - 1).trimEnd()}…`; }
export type ValidationResult = { ok: true; payload: { company: string; note?: string; filings: RawFiling[] }; skippedRecords: number } | { ok: false; error: string; code: 'EMPTY_INPUT' | 'MALFORMED_JSON' | 'INVALID_SCHEMA' };
export function validateInput(input: string | unknown): ValidationResult {
  if (input === null || input === undefined) return { ok: false, error: 'Input is empty.', code: 'EMPTY_INPUT' };
  let parsed: unknown = input;
  if (typeof input === 'string') { const trimmed = input.trim(); if (!trimmed) return { ok: false, error: 'Input JSON is empty.', code: 'EMPTY_INPUT' }; try { parsed = JSON.parse(trimmed); } catch (err) { return { ok: false, error: `Malformed JSON: ${err instanceof Error ? err.message : 'Unable to parse.'}`, code: 'MALFORMED_JSON' }; } }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return { ok: false, error: 'Expected a JSON object containing a "filings" array.', code: 'INVALID_SCHEMA' };
  const obj = parsed as RawPayload;
  if (!Array.isArray(obj.filings)) return { ok: false, error: 'Missing or invalid "filings" array in JSON payload.', code: 'INVALID_SCHEMA' };
  const validFilings: RawFiling[] = []; let skippedRecords = 0;
  for (const item of obj.filings) { if (item && typeof item === 'object' && !Array.isArray(item)) validFilings.push(item as RawFiling); else skippedRecords++; }
  const company = typeof obj.company === 'string' && obj.company.trim() ? obj.company.trim() : 'Unnamed Company';
  const note = typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : undefined;
  return { ok: true, payload: { company, note, filings: validFilings }, skippedRecords };
}
