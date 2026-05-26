'use client';

import { useState } from 'react';

type LoadingStep = 'idle' | 'normalizing' | 'asking' | 'verifying';

interface Props {
  genericResponse: string;
  enhancedResponse: string;
  loading: boolean;
  loadingStep?: LoadingStep;
  loadingMode?: 'generic' | 'enhanced' | null;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={copy}
      className="text-xs px-2 py-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
    >
      {copied ? '✓ Copied' : 'Copy'}
    </button>
  );
}

/** Render inline markdown: **bold**, *italic*, `code` */
function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**'))
      return <strong key={i} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*'))
      return <em key={i}>{part.slice(1, -1)}</em>;
    if (part.startsWith('`') && part.endsWith('`'))
      return <code key={i} className="bg-slate-100 text-slate-700 rounded px-1 py-0.5 text-[12px] font-mono">{part.slice(1, -1)}</code>;
    return part;
  });
}

/** Simple block-level markdown renderer (headings, bullets, numbered lists, paragraphs) */
function MarkdownBlock({ text }: { text: string }) {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (!line.trim()) { i++; continue; }

    // Heading ### / ## / #
    const hMatch = line.match(/^(#{1,3})\s+(.+)/);
    if (hMatch) {
      const level = hMatch[1].length;
      const cls = level === 1
        ? 'text-base font-bold text-slate-900 mt-4 mb-1'
        : level === 2
          ? 'text-sm font-bold text-slate-800 mt-3 mb-1'
          : 'text-sm font-semibold text-slate-700 mt-2 mb-0.5';
      elements.push(<p key={i} className={cls}>{renderInline(hMatch[2])}</p>);
      i++; continue;
    }

    // Horizontal rule ---
    if (/^---+$/.test(line.trim())) {
      elements.push(<hr key={i} className="border-slate-200 my-3" />);
      i++; continue;
    }

    // Bullet list block
    if (/^[\-\*]\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[\-\*]\s/.test(lines[i])) {
        items.push(lines[i].replace(/^[\-\*]\s+/, ''));
        i++;
      }
      elements.push(
        <ul key={`ul-${i}`} className="list-disc list-outside pl-5 space-y-1 my-2">
          {items.map((item, j) => (
            <li key={j} className="text-sm text-slate-700 leading-relaxed">{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list block
    if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol key={`ol-${i}`} className="list-decimal list-outside pl-5 space-y-1.5 my-2">
          {items.map((item, j) => (
            <li key={j} className="text-sm text-slate-700 leading-relaxed">{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph
    elements.push(
      <p key={i} className="text-sm text-slate-700 leading-relaxed">{renderInline(line)}</p>
    );
    i++;
  }

  return <div className="space-y-1.5 p-5">{elements}</div>;
}

function Skeleton({ accent = false }: { accent?: boolean }) {
  const bar = accent ? 'bg-indigo-100' : 'bg-slate-200';
  return (
    <div className="animate-pulse space-y-2.5 p-5">
      <div className={`h-3 ${bar} rounded w-full`} />
      <div className={`h-3 ${bar} rounded w-10/12`} />
      <div className={`h-3 ${bar} rounded w-8/12`} />
      <div className={`h-3 ${bar} rounded w-full mt-4`} />
      <div className={`h-3 ${bar} rounded w-11/12`} />
      <div className={`h-3 ${bar} rounded w-7/12`} />
      <div className={`h-3 ${bar} rounded w-full mt-4`} />
      <div className={`h-3 ${bar} rounded w-9/12`} />
    </div>
  );
}

function EmptyState({ variant }: { variant: 'generic' | 'enhanced' }) {
  if (variant === 'generic') {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-10 text-center px-6">
        <span className="text-3xl">🤖</span>
        <p className="text-sm font-medium text-slate-500">Generic AI response will appear here</p>
        <p className="text-xs text-slate-400 max-w-56">
          Click <span className="font-semibold text-slate-600">Ask Generic AI</span> to get an answer without citation verification
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center px-6">
      <span className="text-3xl">✅</span>
      <p className="text-sm font-medium text-slate-500">Verified AI response will appear here</p>
      <p className="text-xs text-slate-400 max-w-60">
        Click <span className="font-semibold text-indigo-600">Ask with Citation Verification</span> to get a fact-checked answer
      </p>
    </div>
  );
}

export default function ResponseComparison({ genericResponse, enhancedResponse, loading, loadingStep, loadingMode }: Props) {
  const showGenericSkeleton = loading && loadingMode === 'generic' && !genericResponse;
  const showEnhancedSkeleton = loading && loadingMode === 'enhanced';

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

      {/* ── Generic AI ── */}
      <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-sm flex flex-col">
        <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 border-b border-slate-200 shrink-0">
          <div>
            <h3 className="font-semibold text-sm text-slate-700">Generic AI Response</h3>
            <p className="text-[11px] text-slate-400">No citation verification</p>
          </div>
          {genericResponse && <CopyButton text={genericResponse} />}
        </div>
        <div className="min-h-48 max-h-105 overflow-y-auto flex-1">
          {showGenericSkeleton ? (
            <Skeleton />
          ) : genericResponse ? (
            <MarkdownBlock text={genericResponse} />
          ) : (
            <EmptyState variant="generic" />
          )}
        </div>
      </div>

      {/* ── Enhanced AI ── */}
      <div className="rounded-2xl border border-indigo-200 overflow-hidden bg-white shadow-sm flex flex-col">
        <div className="flex items-center justify-between bg-indigo-50 px-4 py-2.5 border-b border-indigo-200 shrink-0">
          <div>
            <h3 className="font-semibold text-sm text-indigo-800">Enhanced AI Response</h3>
            <p className="text-[11px] text-indigo-400">With citation verification ✅</p>
          </div>
          {enhancedResponse && <CopyButton text={enhancedResponse} />}
        </div>
        <div className="min-h-48 max-h-105 overflow-y-auto flex-1">
          {showEnhancedSkeleton ? (
            <Skeleton accent />
          ) : enhancedResponse ? (
            <MarkdownBlock text={enhancedResponse} />
          ) : (
            <EmptyState variant="enhanced" />
          )}
        </div>
      </div>

    </div>
  );
}
