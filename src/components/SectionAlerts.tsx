'use client';

interface SectionConversion {
  old: string;
  new_: string;
}

interface SectionAlertsProps {
  conversions: SectionConversion[];
}

export default function SectionAlerts({ conversions }: SectionAlertsProps) {
  if (conversions.length === 0) return null;

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
      <h3 className="text-sm font-semibold text-amber-800 mb-2">
        ⚠️ Section Alerts — {conversions.length} old reference{conversions.length > 1 ? 's' : ''} converted
      </h3>
      <ul className="space-y-1">
        {conversions.map((c, i) => (
          <li key={i} className="text-xs text-amber-700 flex items-start gap-1">
            <span className="shrink-0">→</span>
            <span>
              <span className="line-through text-red-600">{c.old}</span>
              {' '}converted to{' '}
              <span className="font-semibold text-green-700">{c.new_}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-amber-600">
        IPC / CrPC / IEA were replaced on July 1, 2024. Citing repealed law is flagged by courts.
      </p>
    </div>
  );
}
