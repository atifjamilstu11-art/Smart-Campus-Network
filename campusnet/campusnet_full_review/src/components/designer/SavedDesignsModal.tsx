import { useState } from 'react';
import { CopyPlus, FolderOpen, Trash2, X } from 'lucide-react';
import { useNetwork } from '../../store/networkStore';
import { NetworkDesign } from '../../types/network';

interface SavedDesignsModalProps {
  open: boolean;
  currentName: string;
  onClose: () => void;
  onSaveAsNew: (name: string) => void;
  onLoad: (design: NetworkDesign) => void;
}

export function SavedDesignsModal({
  open,
  currentName,
  onClose,
  onSaveAsNew,
  onLoad,
}: SavedDesignsModalProps) {
  const { savedDesigns, activeDesignId, deleteDesign, permissions } = useNetwork();
  const [newName, setNewName] = useState(`${currentName} Copy`);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-designs-title"
    >
      <div
        className="fixed inset-0 bg-[#0F2A4A]/45"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border-2 border-[#E2E8F0] bg-white">
        <div className="flex items-center justify-between border-b-2 border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="h-5 w-5 text-[#0F766E]" strokeWidth={2} />
            <h2 id="saved-designs-title" className="font-display text-lg font-bold text-[#0F2A4A]">
              Saved Network Designs
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved designs"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F2A4A]"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        {/* Save As New Snapshot */}
        {permissions.canEditTopology && (
          <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
            <label htmlFor="save-as-design-name" className="block text-sm font-semibold text-[#0F2A4A]">
              Save Current Canvas as New Design Snapshot
            </label>
            <div className="mt-2 flex items-center gap-2">
              <input
                id="save-as-design-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Main Campus Ring v2"
                className="h-10 flex-1 rounded-lg border-2 border-[#E2E8F0] bg-white px-3 text-base text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#0F2A4A] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newName.trim()) return;
                  onSaveAsNew(newName.trim());
                  onClose();
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0F2A4A] px-4 text-sm font-bold text-white hover:bg-[#1E3A5F] transition-colors whitespace-nowrap"
              >
                <CopyPlus className="h-4 w-4 text-[#14B8A6]" strokeWidth={2} />
                <span>Save Snapshot</span>
              </button>
            </div>
          </div>
        )}

        {/* Saved Designs List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#E2E8F0] px-6 py-2">
          {savedDesigns.length === 0 ? (
            <div className="py-12 text-center text-base text-[#64748B]">
              No saved designs yet. Click Save in Network Designer to create your first snapshot.
            </div>
          ) : (
            savedDesigns.map((design) => {
              const isActive = design.id === activeDesignId;
              const isConfirming = confirmDeleteId === design.id;
              return (
                <div
                  key={design.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-base text-[#0F2A4A] truncate">
                        {design.name}
                      </span>
                      <span className="font-mono text-sm font-semibold text-[#64748B]">v{design.version}</span>
                      {isActive && (
                        <span className="text-sm font-bold text-[#0F766E]">· Active</span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[#64748B] tabular-nums">
                      <span>{design.devices.length} devices</span>
                      <span aria-hidden="true">·</span>
                      <span>{design.links.length} links</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(design.savedAt).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            deleteDesign(design.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-[#B91C1C] px-3 py-1.5 text-sm font-bold text-white hover:bg-[#991B1B]"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border-2 border-[#E2E8F0] px-3 py-1.5 text-sm font-semibold text-[#0F2A4A] hover:bg-[#F1F5F9]"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onLoad(design);
                            onClose();
                          }}
                          className="rounded-lg border-2 border-[#E2E8F0] bg-white px-3.5 py-1.5 text-sm font-bold text-[#0F2A4A] hover:border-[#0F2A4A] hover:bg-[#F8FAFC] transition-colors"
                        >
                          Load
                        </button>
                        {permissions.canEditTopology && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(design.id)}
                            aria-label={`Delete ${design.name}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#FECACA] hover:text-[#B91C1C] transition-colors"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={2} />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
