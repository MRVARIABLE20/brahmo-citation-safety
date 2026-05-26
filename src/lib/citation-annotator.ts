import { AnnotatedCitation, CitationReport, CitationStatus, VerificationResult } from './types';

const STATUS_BADGE: Record<CitationStatus, string> = {
  VERIFIED:      '✅ VERIFIED',
  CORRECTED:     '⚠️ CORRECTED',
  UNVERIFIED:    '⚠️ UNVERIFIED',
  REMOVED:       '❌ REMOVED',
  HALLUCINATED:  '❌ REMOVED',
  NAME_MISMATCH: '⚠️ NAME MISMATCH',
};

// Cost in INR per IK API call (approximate)
const COST_SEARCH = 0.5;
const COST_DOCMETA = 0.3;

export function annotateCitations(
  text: string,
  verificationResults: VerificationResult[]
): CitationReport {
  const annotations: AnnotatedCitation[] = [];
  let estimatedCostINR = 0;
  let ikApiCalls = 0;

  for (const result of verificationResults) {
    const badge = STATUS_BADGE[result.status];
    // Show canonical form if different from raw (CORRECTED case)
    const displayCitation = result.canonical !== result.citation ? result.canonical : result.citation;
    const correctedNote = result.canonical !== result.citation ? ` (was: ${result.citation})` : '';
    const annotatedCitation = `${displayCitation} [${badge}${result.caseTitle ? ' — ' + result.caseTitle : ''}${correctedNote}]`;

    annotations.push({
      original: result.citation,
      annotated: annotatedCitation,
      status: result.status,
      caseTitle: result.caseTitle,
      citedByCount: result.citedByCount,
      reason: result.reason,
    });

    // Estimate IK API cost: search call for all non-pre-filtered; docmeta for verified/corrected
    if (result.status !== 'REMOVED' || !result.reason?.includes('Pre-filter')) {
      estimatedCostINR += COST_SEARCH;
      ikApiCalls += 1;
    }
    if (result.status === 'VERIFIED' || result.status === 'CORRECTED') {
      estimatedCostINR += COST_DOCMETA;
      ikApiCalls += 1;
    }
  }

  const total = verificationResults.length;
  const verified    = verificationResults.filter((r) => r.status === 'VERIFIED').length;
  const corrected   = verificationResults.filter((r) => r.status === 'CORRECTED').length;
  const unverified  = verificationResults.filter((r) => r.status === 'UNVERIFIED').length;
  const removed     = verificationResults.filter((r) => r.status === 'REMOVED' || r.status === 'HALLUCINATED').length;
  const nameMismatch = verificationResults.filter((r) => r.status === 'NAME_MISMATCH').length;
  const accuracyPercent = total > 0 ? Math.round(((verified + corrected) / total) * 100) : 0;

  return {
    total, verified, corrected, unverified, removed, nameMismatch,
    accuracyPercent,
    estimatedCostINR: Math.round(estimatedCostINR * 10) / 10,
    ikApiCalls,
    annotations,
  };
}

