// Core types for the Citation Safety Engine

export interface CitationPattern {
  id: number;
  pattern_name: string;
  regex: string;
  format_template: string;
  example: string;
  jurisdiction: string;
}

export interface SectionMapping {
  id: number;
  old_section: string;
  new_section: string;
  old_act: string;
  new_act: string;
}

export interface VerificationCache {
  id: number;
  citation_text: string;
  verified_at: string;
  status: 'VERIFIED' | 'NOT_FOUND' | 'UNVERIFIED';
  ik_doc_id: number | null;
  case_name: string | null;
}

export type CitationStatus = 'VERIFIED' | 'CORRECTED' | 'UNVERIFIED' | 'REMOVED' | 'HALLUCINATED' | 'NAME_MISMATCH';

export interface ExtractedCitation {
  raw: string;
  canonical: string; // normalized form — differs from raw when format error detected
  pattern: string;
  year: number;
  index: number;
  suggestedName?: string; // case name captured from surrounding LLM text for title cross-check
}

export interface HallucinationResult {
  isHallucinated: boolean;
  reason?: string;
}

export interface VerificationResult {
  citation: string;       // raw text from AI output
  canonical: string;      // normalized form used for IK lookup
  status: CitationStatus;
  caseTitle?: string;
  ikDocId?: number;
  citedByCount?: number;  // from IK docmeta — authority indicator (innovation)
  reason?: string;
}

export interface AnnotatedCitation {
  original: string;
  annotated: string;
  status: CitationStatus;
  caseTitle?: string;
  citedByCount?: number;
  reason?: string;
}

export interface CitationReport {
  total: number;
  verified: number;
  corrected: number;
  unverified: number;
  removed: number;
  nameMismatch: number;  // citation exists in IK but LLM attached the wrong case name
  accuracyPercent: number;
  estimatedCostINR: number;
  ikApiCalls: number;
  annotations: AnnotatedCitation[];
}

export interface SectionNormalizationResult {
  originalText: string;
  normalizedText: string;
  conversions: Array<{ old: string; new_: string }>;
}

export interface LegalMatter {
  id: number;
  title: string;
  practice: string;
  court: string;
  query: string;
}

export interface LLMResponse {
  generic: string;
  enhanced: string;
  report: CitationReport;
  normalization?: SectionNormalizationResult;
}
