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
  const handleLoadJson = (nextInput: string | unknown) => { setRawInput(nextInput); setDatasetVersion(v => v + 1); };
  const jumpToAudit = () => document.getElementById('data-audit')?.scrollIntoView({ behavior: 'smooth' });
  return <div className="min-h-screen bg-slate-50 text-slate-900"><HeaderBar companyName={result.ok ? result.story.summary.companyName : 'Invalid Payload'} companyNameDisplay={result.ok ? result.story.summary.companyNameDisplay : 'Unable to Parse Filings'} onOpenModal={() => setModalOpen(true)}/><main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">{!result.ok ? <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-950"><h2 className="font-bold">Could not generate company story</h2><p className="mt-1 text-sm">{result.error}</p><div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => setModalOpen(true)} className="rounded-lg bg-rose-800 px-4 py-2 text-xs font-semibold text-white">Edit JSON</button><button type="button" onClick={() => handleLoadJson(sampleFilings)} className="rounded-lg border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-900">Reset to Sample Company</button></div></div> : <><ExecutiveSummary summary={result.story.summary} totalAnomalies={result.story.anomalies.length} onJumpToAudit={jumpToAudit}/><FinancialsChart financials={result.story.financials}/><StoryTimeline key={datasetVersion} timeline={result.story.timeline} anomalies={result.story.anomalies} recommendedPageSize={result.story.pagination.recommendedPageSize} onJumpToAudit={jumpToAudit}/><DataAuditPanel anomalies={result.story.anomalies}/></>}</main><JsonInputModal isOpen={modalOpen} onClose={() => setModalOpen(false)} onApply={handleLoadJson}/></div>;
}
