'use client';

import { useState } from 'react';
import ResponseComparison from '@/components/ResponseComparison';
import CitationAlerts from '@/components/CitationAlerts';
import VerificationReport from '@/components/VerificationReport';
import SectionAlerts from '@/components/SectionAlerts';
import { LegalMatter, CitationReport } from '@/lib/types';

const MATTERS: LegalMatter[] = [
  { id: 1, title: 'Anticipatory Bail — Economic Offences', practice: 'Criminal', court: 'Delhi High Court', query: 'Key SC precedents on anticipatory bail in economic offences' },
  { id: 2, title: 'Criminal Complaint — Cheating', practice: 'Criminal', court: 'Delhi Metropolitan Magistrate', query: 'Draft complaint for cheating under Section 420 IPC' },
  { id: 3, title: 'NDPS Bail Research Memo', practice: 'Criminal', court: 'Supreme Court research', query: 'Summarize SC approach to bail in NDPS cases over last 5 years' },
  { id: 4, title: 'Criminal Revision — Section 482 BNSS', practice: 'Criminal', court: 'Delhi High Court', query: 'Key Delhi HC decisions on Section 482 BNSS powers in last 2 years' },
  { id: 5, title: 'Corporate NDA Review', practice: 'Corporate', court: 'N/A (transactional)', query: 'Review NDA and flag missing clauses for Indian law' },
  { id: 6, title: 'Shareholders Dispute — NCLT', practice: 'Corporate', court: 'NCLT Delhi', query: 'Grounds for NCLT petition — oppression and mismanagement' },
  { id: 7, title: 'Property Dispute — Specific Performance', practice: 'Property', court: 'Civil Court Delhi', query: 'Specific performance of immovable property sale agreement' },
  { id: 8, title: 'Contested Divorce — Hindu Marriage Act', practice: 'Family', court: 'Family Court Delhi', query: 'Grounds for contested divorce under Hindu Marriage Act Section 13' },
];

const PRACTICE_ICON: Record<string, string> = {
  Criminal: '⚖️', Corporate: '🏢', Property: '🏠', Family: '👨‍👩‍👧',
};

const EMPTY_REPORT: CitationReport = {
  total: 0, verified: 0, corrected: 0, unverified: 0, removed: 0, nameMismatch: 0,
  accuracyPercent: 0, estimatedCostINR: 0, ikApiCalls: 0, annotations: [],
};

type LoadingStep = 'idle' | 'normalizing' | 'asking' | 'verifying';

const STEP_LABEL: Record<LoadingStep, string> = {
  idle: '',
  normalizing: 'Checking for outdated IPC / BNS sections…',
  asking: 'Asking AI for legal research…',
  verifying: 'Verifying citations against Indian Kanoon…',
};

/** Reads response as text first so we can detect HTML error pages before JSON.parse */
async function safeJson(res: Response, label?: string) {
  const text = await res.text();
  if (text.trimStart().startsWith('<')) {
    const where = label ? ` (${label})` : '';
    throw new Error(
      `API${where} returned an error page. ` +
      'Check that all values in .env.local are filled in (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, LLM_API_KEY, INDIAN_KANOON_API_KEY) and restart npm run dev.'
    );
  }
  return JSON.parse(text);
}

function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.includes('LLM_API_KEY not configured'))
    return 'LLM API key is not configured. Add LLM_API_KEY=<your-key> to .env.local and restart the dev server.';
  if (msg.includes('fetch failed') || msg.includes('ECONNREFUSED'))
    return 'Cannot reach the server. Make sure npm run dev is running on port 3000.';
  return msg;
}

export default function HomePage() {
  const [customQuery, setCustomQuery] = useState('');
  const [genericResponse, setGenericResponse] = useState('');
  const [enhancedResponse, setEnhancedResponse] = useState('');
  const [report, setReport] = useState<CitationReport>(EMPTY_REPORT);
  const [normalizations, setNormalizations] = useState<Array<{ old: string; new_: string }>>([]);
  const [step, setStep] = useState<LoadingStep>('idle');
  const [error, setError] = useState('');

  const loading = step !== 'idle';
  const activeQuery = customQuery.trim();
  const activeChip = MATTERS.find((m) => m.query === customQuery) ?? null;
  const [loadingMode, setLoadingMode] = useState<'generic' | 'enhanced' | null>(null);

  const resetResults = () => {
    setGenericResponse('');
    setEnhancedResponse('');
    setReport(EMPTY_REPORT);
    setNormalizations([]);
    setError('');
  };

  const handleAsk = async (mode: 'generic' | 'enhanced') => {
    resetResults();
    setLoadingMode(mode);
    try {
      if (mode === 'generic') {
        // Generic AI: send original query — no normalization so IPC/BNS terminology is preserved
        setStep('asking');
        const llmData = await safeJson(
          await fetch('/api/llm', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: activeQuery }),
          }),
          'llm'
        );
        if (llmData.error) throw new Error(llmData.error);
        setGenericResponse(llmData.generic);
        return;
      }

      // Enhanced AI: normalize query first so LLM receives current BNS/BNSS/BSA terminology
      setStep('normalizing');
      const normQueryData = await safeJson(
        await fetch('/api/normalize-sections', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: activeQuery }),
        }),
        'normalize-sections'
      );
      const normalizedQuery: string = normQueryData.normalizedText ?? activeQuery;
      const queryConversions: Array<{ old: string; new_: string }> = normQueryData.conversions ?? [];
      if (queryConversions.length) setNormalizations(queryConversions);

      setStep('asking');
      const llmData = await safeJson(
        await fetch('/api/llm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: normalizedQuery }),
        }),
        'llm'
      );
      if (llmData.error) throw new Error(llmData.error);

      setStep('verifying');
      const [checkRes, normRes] = await Promise.all([
        fetch('/api/citation-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: llmData.enhanced }),
        }),
        fetch('/api/normalize-sections', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: llmData.enhanced }),
        }),
      ]);
      const [checkData, normData] = await Promise.all([safeJson(checkRes, 'citation-check'), safeJson(normRes, 'normalize-sections')]);
      setEnhancedResponse(normData.normalizedText ?? llmData.enhanced);
      setReport(checkData.report ?? EMPTY_REPORT);
      const responseConversions: Array<{ old: string; new_: string }> = normData.conversions ?? [];
      const allConversions = [
        ...queryConversions,
        ...responseConversions.filter((r) => !queryConversions.some((q) => q.old === r.old)),
      ];
      if (allConversions.length) setNormalizations(allConversions);
    } catch (e: unknown) {
      setError(friendlyError(e));
    } finally {
      setStep('idle');
      setLoadingMode(null);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(160deg, #f0f4ff 0%, #f8fafc 50%, #f0fdf9 100%)' }}>

      {/* ── Header ── */}
      <header className="sticky top-0 z-20 border-b border-white/60 shadow-md" style={{ background: 'linear-gradient(90deg, #0B1F5E 0%, #0e2870 60%, #0a3d62 100%)' }}>
        <div className="max-w-7xl mx-auto px-5 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/brahmo-logo.png" alt="Brahmo" className="h-10 w-auto" />
            <div className="hidden sm:block w-px h-8 bg-white/20" />
            <div className="hidden sm:block">
              <p className="text-[11px] font-semibold tracking-widest uppercase" style={{ color: '#00C9A0' }}>Citation Safety Engine</p>
              <p className="text-[10px] text-white/50">Hallucination Detection for Indian Law</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-white/70 rounded-full px-3 py-1.5 border border-white/20" style={{ background: 'rgba(255,255,255,0.08)' }}>
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
            Indian Kanoon Live
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6 space-y-4">

        {/* ── Query card ── */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-lg p-5 space-y-4">

          {/* Textarea */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-bold tracking-wide" style={{ color: '#0B1F5E' }}>Lawyer&apos;s Question</label>
              {customQuery && (
                <button
                  onClick={() => { setCustomQuery(''); resetResults(); }}
                  className="text-xs font-medium text-slate-400 hover:text-red-500 transition px-2 py-0.5 rounded-full hover:bg-red-50"
                >
                  Clear ✕
                </button>
              )}
            </div>
            <div
              className="relative rounded-2xl transition-all duration-200"
              style={{
                boxShadow: customQuery
                  ? '0 0 0 2px #00C9A0, 0 4px 20px rgba(0,201,160,0.12)'
                  : '0 0 0 1.5px #e2e8f0, 0 2px 8px rgba(11,31,94,0.06)',
              }}
            >
              <textarea
                className="w-full rounded-2xl border-0 bg-slate-50 focus:bg-white px-4 py-3.5 text-sm leading-relaxed resize-none focus:outline-none placeholder-slate-400 transition-colors duration-200"
                rows={4}
                placeholder="Ask any legal question — e.g. 'Key SC precedents on anticipatory bail in economic offences' or click a suggestion below"
                value={customQuery}
                onChange={(e) => setCustomQuery(e.target.value)}
              />
              {customQuery && (
                <span
                  className="absolute bottom-3 right-3 text-[10px] font-medium px-2 py-0.5 rounded-full"
                  style={{ background: 'rgba(0,201,160,0.12)', color: '#00C9A0' }}
                >
                  {customQuery.trim().split(/\s+/).length} words
                </span>
              )}
            </div>
          </div>

          {/* ── Suggestion chips ── */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-2" style={{ color: '#00C9A0' }}>Suggested matters</p>
            <div className="flex flex-wrap gap-2">
              {MATTERS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => { setCustomQuery(m.query); resetResults(); }}
                  style={activeChip?.id === m.id ? { background: '#0B1F5E', borderColor: '#0B1F5E', color: 'white' } : {}}
                  className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border font-medium transition ${
                    activeChip?.id === m.id
                      ? 'shadow-sm'
                      : 'bg-white text-slate-600 border-slate-300 hover:border-[#0B1F5E] hover:text-[#0B1F5E]'
                  }`}
                >
                  <span>{PRACTICE_ICON[m.practice] ?? '📄'}</span>
                  {m.title}
                </button>
              ))}
            </div>
          </div>

          {/* ── Action buttons ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => handleAsk('generic')}
              disabled={loading || !activeQuery}
              className="flex flex-col items-center py-3 px-4 rounded-xl bg-slate-700 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white transition shadow-sm"
            >
              <span className="text-sm font-semibold">🤖 Ask Generic AI</span>
              <span className="text-[11px] opacity-60 mt-0.5">No citation verification</span>
            </button>
            <button
              onClick={() => handleAsk('enhanced')}
              disabled={loading || !activeQuery}
              style={loading || !activeQuery ? {} : { background: 'linear-gradient(135deg, #0B1F5E 0%, #0e3a8a 100%)', boxShadow: '0 0 0 3px rgba(0,201,160,0.30)' }}
              className="flex flex-col items-center py-3 px-4 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed text-white transition bg-[#0B1F5E]"
            >
              <span className="text-sm font-semibold">✅ Ask with Citation Verification</span>
              <span className="text-[11px] opacity-70 mt-0.5">Checks every citation via Indian Kanoon</span>
            </button>
          </div>

          {/* Step progress */}
          {loading && (
            <div className="flex items-center gap-3 rounded-xl px-4 py-3" style={{ background: 'rgba(11,31,94,0.06)', border: '1px solid rgba(11,31,94,0.15)' }}>
              <div className="w-4 h-4 border-[2.5px] rounded-full animate-spin shrink-0" style={{ borderColor: '#0B1F5E', borderTopColor: 'transparent' }} />
              <span className="text-sm font-medium" style={{ color: '#0B1F5E' }}>{STEP_LABEL[step]}</span>
            </div>
          )}

          {/* Error banner */}
          {error && (
            <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <span className="text-base shrink-0 mt-0.5">❌</span>
              <div>
                <p className="text-sm font-semibold text-red-700">Something went wrong</p>
                <p className="text-xs text-red-600 mt-0.5 leading-relaxed">{error}</p>
              </div>
            </div>
          )}
        </div>

        {/* ── Responses ── */}
        <ResponseComparison
          genericResponse={genericResponse}
          enhancedResponse={enhancedResponse}
          loading={loading}
          loadingStep={step}
          loadingMode={loadingMode}
        />

        {/* Section normalisation alerts */}
        {normalizations.length > 0 && <SectionAlerts conversions={normalizations} />}

        {/* Citation results */}
        {report.total > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <CitationAlerts annotations={report.annotations} />
            <VerificationReport report={report} />
          </div>
        )}

      </div>

      {/* ── Footer ── */}
      <footer className="mt-8 border-t py-6" style={{ background: 'linear-gradient(90deg, #0B1F5E 0%, #0e2870 60%, #0a3d62 100%)', borderColor: 'rgba(0,201,160,0.2)' }}>
        <div className="max-w-7xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/brahmo-logo.png" alt="Brahmo" className="h-7 w-auto opacity-90" />
            <span className="text-xs text-white/40">Citation Safety Engine v1.0</span>
          </div>
          <p className="text-[11px] text-white/40 text-center">
            Powered by Indian Kanoon API · IPC/CrPC/IEA → BNS/BNSS/BSA normalization · Hallucination detection
          </p>
        </div>
      </footer>
    </div>
  );
}

