'use client';
import { LegalMatter } from '@/lib/types';

interface Props {
  matter: LegalMatter;
  selected: boolean;
  onClick: () => void;
}

const PRACTICE_STYLE: Record<string, { badge: string; icon: string }> = {
  Criminal: { badge: 'bg-red-100 text-red-700',    icon: '⚖️' },
  Corporate: { badge: 'bg-blue-100 text-blue-700',  icon: '🏢' },
  Property:  { badge: 'bg-green-100 text-green-700', icon: '🏠' },
  Family:    { badge: 'bg-purple-100 text-purple-700', icon: '👨‍👩‍👧' },
};

export default function MatterCard({ matter, selected, onClick }: Props) {
  const style = PRACTICE_STYLE[matter.practice] ?? { badge: 'bg-slate-100 text-slate-600', icon: '📄' };
  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-3 rounded-xl border-2 transition-all ${
        selected
          ? 'border-indigo-500 bg-indigo-50 shadow-sm'
          : 'border-slate-200 bg-white hover:border-indigo-300 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold text-sm text-slate-800 leading-tight">{matter.title}</p>
        <span className={`shrink-0 text-xs px-1.5 py-0.5 rounded-full font-medium ${style.badge}`}>
          {style.icon}
        </span>
      </div>
      <p className="text-xs text-slate-400 mt-1">{matter.court}</p>
      <p className={`text-[10px] font-medium mt-1 ${style.badge.split(' ')[1]}`}>{matter.practice}</p>
    </button>
  );
}
