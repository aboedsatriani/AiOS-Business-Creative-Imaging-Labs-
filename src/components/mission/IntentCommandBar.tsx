import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Command, Search, X } from 'lucide-react';
import {
  formatIdr,
  MASTER_FORMULAS,
} from '../../data/masterFormulaRegistry';
import { useAsyncMission } from '../../providers/AsyncMissionProvider';
import { useWorkspaceData } from '../../providers/WorkspaceDataProvider';
import type { WorkspacePillar } from '../../types/formula-ui.types';

interface IntentCommandBarProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigatePillar: (pillar: WorkspacePillar) => void;
}

interface CommandItem {
  id: string;
  group: 'Formula AI Siap Pakai' | 'Ruang Kerja' | 'Katalog SKU' | 'Anggota Tim';
  title: string;
  subtitle: string;
  action: () => void;
}

export const IntentCommandBar: React.FC<IntentCommandBarProps> = ({
  isOpen,
  onClose,
  onNavigatePillar,
}) => {
  const { state, openDrawer } = useWorkspaceData();
  const { openMission } = useAsyncMission();
  const [queryText, setQueryText] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQueryText('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [isOpen]);

  const items = useMemo<CommandItem[]>(() => {
    const q = queryText.trim().toLowerCase();
    const list: CommandItem[] = [];

    // 1. All 12 Master Formulas filtered by active preset (or all when searching)
    for (const formula of MASTER_FORMULAS) {
      if (
        !q &&
        !formula.presets.includes(state.preset)
      ) {
        continue;
      }
      const haystack =
        `${formula.title} ${formula.actionLabel} ${formula.outcomeSummary} ${formula.id}`.toLowerCase();
      if (!q || haystack.includes(q)) {
        list.push({
          id: `f:${formula.id}`,
          group: 'Formula AI Siap Pakai',
          title: formula.title,
          subtitle: `${formula.estimatedDuration} · ${formula.dataSources[0] ?? 'Konteks Workspace'}`,
          action: () => {
            onClose();
            openMission(formula.id);
          },
        });
      }
    }

    // 2. Pillar Navigation
    const pillars: Array<{ id: WorkspacePillar; title: string; subtitle: string }> = [
      { id: 'pulse', title: 'Pulse — Ringkasan Pagi & Sinyal', subtitle: 'Narasi harian, anomali mendesak, dan misi prioritas' },
      { id: 'people', title: 'People — Ritme Tim & Payroll', subtitle: 'Kehadiran 9 staf, lembur, dan siklus gaji' },
      { id: 'vault', title: 'Vault — Arus Kas & Katalog HPP', subtitle: 'Buku kas harian, margin bersih, dan stok SKU' },
      { id: 'studio', title: 'Studio — Galeri 12 Formula & Aset', subtitle: 'Foto produk, video promo, iklan, dan kalender konten' },
    ];
    for (const p of pillars) {
      if (p.id === 'people' && state.preset === 'SOLOPRENEUR') continue;
      if (!q || `${p.title} ${p.subtitle}`.toLowerCase().includes(q)) {
        list.push({
          id: `p:${p.id}`,
          group: 'Ruang Kerja',
          title: p.title,
          subtitle: p.subtitle,
          action: () => {
            onClose();
            onNavigatePillar(p.id);
          },
        });
      }
    }

    // 3. Catalog SKUs
    for (const sku of state.catalogItems) {
      const haystack = `${sku.name} ${sku.sku} ${sku.category} ${sku.stockStatus}`.toLowerCase();
      if (!q || haystack.includes(q)) {
        list.push({
          id: `sku:${sku.id}`,
          group: 'Katalog SKU',
          title: sku.name,
          subtitle: `${sku.sku} · ${formatIdr(sku.sellingPrice)} · ${sku.stockUnits} unit (${sku.stockStatus})`,
          action: () => {
            onClose();
            openDrawer({ type: 'catalog_item', itemId: sku.id });
          },
        });
      }
    }

    // 4. Staff members (hidden in Solopreneur)
    if (state.preset !== 'SOLOPRENEUR') {
      for (const member of state.staff) {
        const haystack = `${member.name} ${member.role} ${member.department}`.toLowerCase();
        if (q && haystack.includes(q)) {
          list.push({
            id: `st:${member.id}`,
            group: 'Anggota Tim',
            title: member.name,
            subtitle: `${member.role} · ${member.department} · Skor ${member.productivityScore}/100`,
            action: () => {
              onClose();
              onNavigatePillar('people');
            },
          });
        }
      }
    }

    return list.slice(0, 14);
  }, [queryText, state, onClose, openMission, onNavigatePillar, openDrawer]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [queryText]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % Math.max(1, items.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev <= 0 ? Math.max(0, items.length - 1) : prev - 1,
        );
      } else if (e.key === 'Enter' && items[selectedIndex]) {
        e.preventDefault();
        items[selectedIndex].action();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, items, selectedIndex, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-20 sm:pt-28"
          role="dialog"
          aria-modal="true"
        >
          <motion.button
            type="button"
            aria-label="Tutup Intent Bar"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#080D1A]/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 w-full max-w-[640px] overflow-hidden rounded-xl border border-[#A8F0D6]/18 bg-[#16203A] shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[#A8F0D6]/10 px-5 py-4">
              <Search className="h-4 w-4 shrink-0 text-[#8FEAFF]" />
              <input
                ref={inputRef}
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Ketik niat Anda: cuci gudang, payroll, foto produk, audit kas, atau nama SKU..."
                className="w-full bg-transparent text-sm text-[#F4F7FC] placeholder-[#6F82A6] focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                className="rounded p-1 text-[#6F82A6] hover:text-[#F4F7FC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[420px] overflow-y-auto py-2">
              {items.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-[#6F82A6]">
                  Tidak ada formula, SKU, atau ruang kerja yang cocok dengan &ldquo;{queryText}&rdquo;.
                </p>
              ) : (
                items.map((item, idx) => {
                  const isActive = idx === selectedIndex;
                  const showGroup =
                    idx === 0 || items[idx - 1]?.group !== item.group;
                  return (
                    <React.Fragment key={item.id}>
                      {showGroup && (
                        <div className="px-5 pb-1.5 pt-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#6F82A6]">
                          {item.group}
                        </div>
                      )}
                      <button
                        type="button"
                        onMouseEnter={() => setSelectedIndex(idx)}
                        onClick={item.action}
                        className={`flex w-full items-center justify-between gap-4 px-5 py-2.5 text-left transition-colors ${
                          isActive
                            ? 'bg-[#10182D] text-[#F4F7FC]'
                            : 'text-[#D6E1F5] hover:bg-[#10182D]/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {item.title}
                          </p>
                          <p className="truncate text-xs text-[#A5B4CF]">
                            {item.subtitle}
                          </p>
                        </div>
                        <ArrowRight
                          className={`h-4 w-4 shrink-0 transition-opacity ${
                            isActive ? 'text-[#A8F0D6] opacity-100' : 'opacity-0'
                          }`}
                        />
                      </button>
                    </React.Fragment>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#A8F0D6]/10 px-5 py-2.5 text-[11px] text-[#6F82A6]">
              <span className="inline-flex items-center gap-1.5">
                <Command className="h-3 w-3" />
                <span>Navigasi panah ↑↓ · Enter untuk eksekusi</span>
              </span>
              <span>ESC tutup</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
