'use client';
import { AnnotatedCitation } from '@/lib/types';
import { useState } from 'react';

interface Props {
  annotations: AnnotatedCitation[];
}

const STATUS_STYLE = {
  VERIFIED:      'bg-green-50 border-green-300 text-green-800',
  CORRECTED:     'bg-yellow-50 border-yellow-300 text-yellow-800',
  UNVERIFIED:    'bg-orange-50 border-orange-300 text-orange-800',
  REMOVED:       'bg-red-50 border-red-300 text-red-800',
  HALLUCINATED:  'bg-red-50 border-red-300 text-red-800',
  NAME_MISMATCH: 'bg-purple-50 border-purple-300 text-purple-800',
};

const STATUS_ICON = {
  VERIFIED:      '✅',
  CORRECTED:     '⚠️',
  UNVERIFIED:    '⚠️',
  REMOVED:       '❌',
  HALLUCINATED:  '❌',
  NAME_MISMATCH: '⚠️',
};

export default function CitationAlerts({ annotations }: Props) {
  const [showVerified, setShowVerified] = useState(false);
  if (annotations.length === 0) return null;

  // Innovation: alert fatigue management — problems first, collapse verified ones
  const problems = annotations.filter((a) => a.status !== 'VERIFIED');
  const verified = annotations.filter((a) => a.status === 'VERIFIED');

  const renderAlert = (a: AnnotatedCitation, i: number) => (
    <div
      key={i}
      className={`flex items-start gap-2 p-2 rounded border text-xs ${STATUS_STYLE[a.status]}`}
    >
      <span className="text-base leading-none">{STATUS_ICON[a.status]}</span>
      <div className="flex-1 min-w-0">
        <p className="font-mono font-medium truncate">{a.original}</p>
        {a.caseTitle && <p className="opacity-80 mt-0.5">{a.caseTitle}</p>}
        {a.citedByCount && a.citedByCount > 0 && (
          <p className="text-indigo-700 mt-0.5">Cited by {a.citedByCount} cases</p>
        )}
        {a.reason && <p className="italic opacity-70 mt-0.5">{a.reason}</p>}
      </div>
    </div>
  );

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-gray-700">Citation Alerts</h3>

      {/* Problems shown first, always visible */}
      {problems.map((a, i) => renderAlert(a, i))}

      {/* Verified citations collapsed by default (alert fatigue management) */}
      {verified.length > 0 && (
        <>
          <button
            onClick={() => setShowVerified(!showVerified)}
            className="text-xs text-green-700 underline underline-offset-2 hover:no-underline"
          >
            {showVerified ? 'Hide' : 'Show'} {verified.length} verified citation{verified.length > 1 ? 's' : ''} ✅
          </button>
          {showVerified && verified.map((a, i) => renderAlert(a, problems.length + i))}
        </>
      )}
    </div>
  );
}

