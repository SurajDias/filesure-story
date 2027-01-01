# FileSure — MCA Company Story

FileSure transforms Indian MCA-style filing JSON into an executive-ready company story for CAs, lawyers, and business owners.

## Architecture

- `src/engine/` is pure TypeScript: validation, date/unit normalization, anomaly detection, and `CompanyStory` aggregation.
- `src/components/` is the React presentation layer: executive summary, Recharts financials, Indian FY timeline, audit panel, and JSON test modal.
- Timeline events without a supplied financial year are assigned to the Indian Financial Year (April–March) from their filing date.

## Data quality handled

The engine detects duplicate filings, date-format drift, invalid dates, revised filings, missing financial years, mixed units, suspected 100x lakhs/crores mismatches, missing annual returns, out-of-order input, malformed records, and loan chronology conflicts. Values are normalized to INR while raw and corrected values remain available to the UI.

## Run locally

```bash
npm install
npm test
npm run dev
npm run build
```

The JSON modal includes sample, empty, malformed, upload, and 500-filing stress-test presets.

## Deploy

The project is Vercel-ready: import the repository, use `npm run build`, and serve the generated `dist` directory. `vercel.json` provides SPA rewrites so client-side routes resolve to `index.html`.
