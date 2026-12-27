import { useMemo, useState } from 'react';
import { Activity, AlertTriangle, Network, ShieldCheck, Sliders } from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { ActivityLogEntry } from '../../types/network';
import { formatShortDateTime } from '../../utils/dateRange';

type CategoryFilter = 'all' | ActivityLogEntry['category'];

const CATEGORY_ICON: Record<ActivityLogEntry['category'], typeof Activity> = {
  fault: AlertTriangle,
  recovery: ShieldCheck,
  topology: Network,
  device: Sliders,
  system: Activity,
};

const TONE_COLOR: Record<ActivityLogEntry['tone'], string> = {
  emerald: 'text-[#047857]',
  amber: 'text-[#0F766E]',
  red: 'text-[#B91C1C]',
  blue: 'text-[#0F2A4A]',
  zinc: 'text-[#64748B]',
};

export function ActivityFeedPanel() {
  const { activities, timeFormat, openTopologyWithDevice } = useNetwork();
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [showAll, setShowAll] = useState(false);

  const visibleItems = useMemo(() => {
    const filtered =
      category === 'all'
        ? activities
        : activities.filter((a) => a.category === category);
    return showAll ? filtered : filtered.slice(0, 6);
  }, [activities, category, showAll]);

  return (
    <section className="flex flex-col rounded-xl border-2 border-[#E2E8F0] bg-white p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-[#0F2A4A]">
          Activity Timeline
        </h2>
        {activities.length > 0 && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-sm font-bold text-[#0F766E] hover:underline whitespace-nowrap"
          >
            {showAll ? 'Compact' : `View All (${activities.length})`}
          </button>
        )}
      </div>

      {/* Category Filter Buttons */}
      <div className="mt-4 flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-1">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'fault', label: 'Faults' },
            { id: 'recovery', label: 'Recovery' },
            { id: 'topology', label: 'Topology' },
            { id: 'system', label: 'System' },
          ] as { id: CategoryFilter; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id)}
            className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap ${
              category === tab.id
                ? 'bg-[#0F2A4A] text-white'
                : 'text-[#64748B] hover:text-[#0F2A4A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Chronological Timeline */}
      <div className="mt-5 space-y-4">
        {visibleItems.length === 0 ? (
          <div className="py-10 text-center text-base text-[#64748B]">
            No activity recorded in this category yet.
          </div>
        ) : (
          visibleItems.map((entry, idx) => {
            const Icon = CATEGORY_ICON[entry.category];
            const isLast = idx === visibleItems.length - 1;
            return (
              <div key={entry.id} className="relative flex gap-3.5">
                {/* Vertical connector line */}
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[15px] top-8 bottom-[-16px] w-0.5 bg-[#E2E8F0]"
                  />
                )}
                <div className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC]">
                  <Icon className={`h-4 w-4 ${TONE_COLOR[entry.tone]}`} strokeWidth={2} />
                </div>
                <div className="min-w-0 flex-1 pb-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-base font-bold text-[#0F2A4A] leading-snug">
                      {entry.title}
                    </span>
                    <span className="font-mono text-xs font-medium text-[#64748B] tabular-nums shrink-0">
                      {formatShortDateTime(entry.timestamp, timeFormat)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm leading-relaxed text-[#1E293B]">
                    {entry.description}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-medium text-[#64748B]">
                    <span className="text-[#0F2A4A] font-semibold">{entry.actorName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{entry.category}</span>
                    {entry.relatedEntityId && entry.relatedEntityId.startsWith('LNK') === false && (
                      <>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => openTopologyWithDevice(entry.relatedEntityId!)}
                          className="font-bold text-[#0F766E] hover:underline"
                        >
                          Inspect {entry.relatedEntityId}
                        </button>
                      </>
                    )}
                    {entry.isSeedData && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Baseline sample</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
