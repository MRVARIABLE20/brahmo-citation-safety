'use client';
import { CitationReport } from '@/lib/types';

interface Props {
  report: CitationReport;
}

export default function VerificationReport({ report }: Props) {
  const { total, verified, corrected, unverified, removed, nameMismatch, accuracyPercent, estimatedCostINR, ikApiCalls, annotations } = report;

  const stats = [
    { label: 'Total', value: total, color: 'text-gray-800' },
    { label: '✅ Verified', value: verified, color: 'text-green-700' },
    { label: '⚠️ Corrected', value: corrected, color: 'text-yellow-700' },
    { label: '⚠️ Unverified', value: unverified, color: 'text-orange-700' },
    { label: '❌ Removed', value: removed, color: 'text-red-700' },
  ];

  // Innovation: top cited cases sorted by authority (numcitedby from IK docmeta)
  const authoritative = annotations
    .filter((a) => a.citedByCount && a.citedByCount > 0)
    .sort((a, b) => (b.citedByCount ?? 0) - (a.citedByCount ?? 0))
    .slice(0, 3);

  // Summary verdict — distinguish "unverifiable" (no removes) from "hallucinated" (has removes)
  const verdict =
    total === 0
      ? { label: 'No citations found', color: 'text-gray-500', bg: 'bg-gray-50 border-gray-200' }
      : removed > 0 && accuracyPercent < 50
      ? { label: 'Unreliable — hallucinations detected', color: 'text-red-700', bg: 'bg-red-50 border-red-200' }
      : accuracyPercent >= 80
      ? { label: 'Reliable', color: 'text-green-700', bg: 'bg-green-50 border-green-200' }
      : accuracyPercent >= 50
      ? { label: 'Use with caution', color: 'text-yellow-700', bg: 'bg-yellow-50 border-yellow-200' }
      : verified === 0 && removed === 0
      ? { label: 'Unverified — manual check needed', color: 'text-orange-700', bg: 'bg-orange-50 border-orange-200' }
      : { label: 'Partially verified — use with caution', color: 'text-yellow-700', bg: 'bg-yellow-50 border-yellow-200' };

  // Build complete sentence-by-sentence summary
  const sentences: string[] = [];

  if (total === 0) {
    sentences.push('The AI response contained no legal citations — no verification was required.');
  } else {
    sentences.push(
      `The AI response cited ${total} legal reference${total > 1 ? 's' : ''}, which ${total > 1 ? 'were' : 'was'} checked against the Indian Kanoon database.`
    );
    if (verified > 0) {
      const topCase = authoritative[0];
      const topCaseNote = topCase ? ` (including ${topCase.caseTitle ?? topCase.original} with ${topCase.citedByCount?.toLocaleString()} citations)` : '';
      sentences.push(
        `✅ ${verified} citation${verified > 1 ? 's were' : ' was'} independently verified and found in the database${topCaseNote}.`
      );
    }
    if (corrected > 0) {
      sentences.push(
        `🔧 ${corrected} citation${corrected > 1 ? 's' : ''} contained a minor error (e.g. wrong volume or page) and ${corrected > 1 ? 'were' : 'was'} auto-corrected to the closest matching judgment.`
      );
    }
    if (unverified > 0) {
      sentences.push(
        `⚠️ ${unverified} citation${unverified > 1 ? 's' : ''} could not be located in Indian Kanoon — ${unverified > 1 ? 'they' : 'it'} may be genuine but pre-2000 or from a reporter not indexed by the database.`
      );
    }
    if (removed > 0) {
      sentences.push(
        `❌ ${removed} citation${removed > 1 ? 's were' : ' was'} identified as likely hallucinated (no matching judgment found with any reasonable variation) and ${removed > 1 ? 'have' : 'has'} been removed from the response.`
      );
    }
    if (nameMismatch > 0) {
      sentences.push(
        `⚠️ ${nameMismatch} citation${nameMismatch > 1 ? 's were' : ' was'} found in the database but under a different case name than the AI stated — the citation number is correct but the party names should be verified.`
      );
    }
    // Recommendation
    if (removed > 0 && accuracyPercent < 50) {
      sentences.push('One or more citations appear to be hallucinated — not found under any reasonable variation. Do not rely on this response without thorough independent verification.');
    } else if (accuracyPercent >= 80) {
      sentences.push('The citations in this response are largely trustworthy. Standard professional verification is still recommended before filing.');
    } else if (verified === 0 && removed === 0) {
      sentences.push('None of the citations could be confirmed via Indian Kanoon. They may be real but pre-2000, from a niche reporter, or belong to Tribunal/HC records not indexed. Cross-check each reference on SCC Online or Manupatra before use.');
    } else if (accuracyPercent >= 50) {
      sentences.push('Some citations could not be confirmed. Cross-check unverified references with SCC Online or Manupatra before relying on them.');
    } else {
      sentences.push('A significant number of citations could not be verified. Cross-check all references independently before use.');
    }
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm text-gray-700">Verification Report</h3>
        <span className="text-xs text-gray-500">{ikApiCalls} IK calls · est. ₹{estimatedCostINR}</span>
      </div>

      {/* Summary verdict */}
      <div className={`rounded-md border px-3 py-2 space-y-1 ${verdict.bg}`}>
        <p className={`text-xs font-bold ${verdict.color}`}>Overall Verdict: {verdict.label}</p>
        {sentences.map((s, i) => (
          <p key={i} className="text-xs text-gray-700 leading-snug">{s}</p>
        ))}
      </div>

      <div className="grid grid-cols-5 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="text-center">
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-500 leading-tight">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Accuracy bar */}
      <div>
        <div className="flex justify-between text-xs text-gray-600 mb-1">
          <span>Citation Predicted Response Accuracy</span>
          <span className="font-semibold">{accuracyPercent}%</span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-2">
          <div
            className="h-2 rounded-full bg-linear-to-r from-green-400 to-indigo-500 transition-all"
            style={{ width: `${accuracyPercent}%` }}
          />
        </div>
      </div>

      {/* Innovation: precedent authority ranking */}
      {authoritative.length > 0 && (
        <div className="border-t border-gray-100 pt-3">
          <p className="text-xs font-semibold text-gray-600 mb-1">⭐ Most Authoritative Precedents</p>
          <ul className="space-y-1">
            {authoritative.map((a, i) => (
              <li key={i} className="text-xs text-gray-700 flex justify-between">
                <span className="truncate max-w-45">{a.caseTitle ?? a.original}</span>
                <span className="text-indigo-600 shrink-0 ml-1">{a.citedByCount} citations</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Name mismatch alert */}
      {nameMismatch > 0 && (
        <div className="border-t border-gray-100 pt-3">
          <p className="text-xs text-purple-700">
            ⚠️ <span className="font-semibold">{nameMismatch}</span> name mismatch{nameMismatch > 1 ? 'es' : ''} —{' '}
            citation found in IK under a <em>different</em> case name than the LLM stated
          </p>
        </div>
      )}
    </div>
  );
}

