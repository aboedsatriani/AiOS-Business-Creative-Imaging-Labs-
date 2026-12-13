'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Box, Compass, Search, Sparkles } from 'lucide-react';
import { searchIntentCommands } from '../../engine/ui/adaptive-navigation';
import type { SemanticTone } from '../../types/formula-ui.types';
import type { CommandItemKind, CommandPaletteItem } from '../../types/shell.types';

interface IntentCommandBarProps {
  isOpen: boolean;
  items: CommandPaletteItem[];
  onClose: () => void;
  onNavigate?: (href: string) => void;
}

const EASE_CALM = [0.22, 1, 0.36, 1] as const;

const GROUP_META: Record<CommandItemKind, { label: string; order: number }> = {
  formula: { label: 'Formula Siap Pakai', order: 1 },
  entity: { label: 'Entitas Bisnis (Katalog & Tim)', order: 2 },
  space: { label: 'Ruang Kerja', order: 3 },
};

const TONE_BADGE: Record<SemanticTone, string> = {
  mint: 'text-[#A8F0D6]',
  healthy: 'text-[#A8F0D6]',
  cyan: 'text-[#8FEAFF]',
  ai: 'text-[#8FEAFF]',
  gold: 'text-[#F2C16B]',
  growth: 'text-[#F2C16B]',
  coral: 'text-[#FF7A8A]',
  alert: 'text-[#FF7A8A]',
  neutral: 'text-slate-400',
};

const QUICK_INTENT_CHIPS = [
  'promo stok mengendap',
  'hitung payroll',
  'foto produk studio',
  'audit kebocoran kas',
];

export function IntentCommandBar({
  isOpen,
  items,
  onClose,
  onNavigate,
}: IntentCommandBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const results = useMemo(
    () => searchIntentCommands(items, query).slice(0, 12),
    [items, query],
  );

  // Kelompokkan hasil dengan urutan stabil agar indeks keyboard tetap selaras
  const groupedSections = useMemo(() => {
    const map = new Map<CommandItemKind, CommandPaletteItem[]>();
    for (const item of results) {
      const bucket = map.get(item.kind) ?? [];
      bucket.push(item);
      map.set(item.kind, bucket);
    }

    return Array.from(map.entries())
      .sort((a, b) => GROUP_META[a[0]].order - GROUP_META[b[0]].order)
      .map(([kind, groupItems]) => ({
        kind,
        label: GROUP_META[kind].label,
        items: groupItems,
      }));
  }, [results]);

  const flatOrderedResults = useMemo(
    () => groupedSections.flatMap((section) => section.items),
    [groupedSections],
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(timer);
  }, [isOpen]);

  const handleSelectItem = useCallback(
    (item: CommandPaletteItem) => {
      onClose();
      if (onNavigate) {
        onNavigate(item.href);
        return;
      }
      if (typeof window !== 'undefined') {
        if (window.location.pathname !== item.href) {
          window.history.pushState(null, '', item.href);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }
      }
    },
    [onClose, onNavigate],
  );

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          flatOrderedResults.length === 0
            ? 0
            : (prev + 1) % flatOrderedResults.length,
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          flatOrderedResults.length === 0
            ? 0
            : (prev - 1 + flatOrderedResults.length) %
              flatOrderedResults.length,
        );
      } else if (e.key === 'Enter') {
        const chosen = flatOrderedResults[selectedIndex];
        if (chosen) {
          e.preventDefault();
          handleSelectItem(chosen);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, flatOrderedResults, selectedIndex, onClose, handleSelectItem]);

  const renderIcon = (kind: CommandItemKind) => {
    if (kind === 'formula') {
      return <Sparkles className="h-4 w-4 text-[#F2C16B] shrink-0" />;
    }
    if (kind === 'entity') {
      return <Box className="h-4 w-4 text-[#A8F0D6] shrink-0" />;
    }
    return <Compass className="h-4 w-4 text-[#8FEAFF] shrink-0" />;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Intent Command Bar"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#080D1A]/65 backdrop-blur-sm"
          />

          {/* Panel Palette */}
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.24, ease: EASE_CALM }}
            className="relative z-10 w-full max-w-[640px] overflow-hidden rounded-2xl bg-[#16203A]/95 backdrop-blur-2xl border border-white/15 shadow-2xl"
          >
            {/* Input Niat Alami */}
            <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
              <Search className="h-4 w-4 text-[#8FEAFF] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ketik tujuan Anda: mis. 'hitung harga menu baru', 'promo stok', atau nama staf..."
                className="w-full bg-transparent text-sm md:text-base text-white placeholder:text-slate-500 focus:outline-none"
              />
              <kbd className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-slate-400">
                ESC
              </kbd>
            </div>

            {/* Chip Saran Niat Saat Kosong */}
            {!query && (
              <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-b border-white/[0.06]">
                <span className="text-[11px] text-slate-500 mr-1">
                  Coba ketik:
                </span>
                {QUICK_INTENT_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setQuery(chip)}
                    className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300 hover:border-[#8FEAFF]/45 hover:text-[#8FEAFF] transition-colors"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}

            {/* Daftar Hasil Terkelompok */}
            <div className="max-h-[54vh] overflow-y-auto px-3 py-3 space-y-4">
              {flatOrderedResults.length === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <p className="text-sm text-slate-300">
                    Tidak ditemukan formula atau data untuk &ldquo;{query}
                    &rdquo;.
                  </p>
                  <p className="text-xs text-slate-500">
                    Coba kata kunci seperti &ldquo;payroll&rdquo;,
                    &ldquo;HPP&rdquo;, &ldquo;video&rdquo;, atau
                    &ldquo;stok&rdquo;.
                  </p>
                </div>
              ) : (
                groupedSections.map((section) => (
                  <div key={section.kind} className="space-y-1">
                    <p className="px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-slate-500">
                      {section.label}
                    </p>
                    {section.items.map((item) => {
                      const flatIdx = flatOrderedResults.findIndex(
                        (r) => r.id === item.id,
                      );
                      const isSelected = flatIdx === selectedIndex;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setSelectedIndex(flatIdx)}
                          onClick={() => handleSelectItem(item)}
                          className={`w-full flex items-center justify-between gap-4 rounded-xl px-3.5 py-3 text-left transition-colors ${
                            isSelected
                              ? 'bg-[#8FEAFF]/[0.1]'
                              : 'hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="mt-0.5">
                              {renderIcon(item.kind)}
                            </div>
                            <div className="min-w-0">
                              <p
                                className={`text-sm font-medium truncate ${
                                  isSelected ? 'text-white' : 'text-slate-200'
                                }`}
                              >
                                {item.title}
                              </p>
                              <p className="text-xs text-slate-400 truncate mt-0.5">
                                {item.subtitle}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            {item.metaTag && (
                              <span
                                className={`hidden sm:inline text-xs tabular-nums ${
                                  TONE_BADGE[item.tone ?? 'neutral']
                                }`}
                              >
                                {item.metaTag}
                              </span>
                            )}
                            <ArrowRight
                              className={`h-3.5 w-3.5 transition-transform ${
                                isSelected
                                  ? 'text-[#8FEAFF] translate-x-0.5'
                                  : 'text-slate-600'
                              }`}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {/* Footer Navigasi Keyboard */}
            <div className="flex items-center justify-between px-5 py-2.5 border-t border-white/10 bg-[#10182D]/60 text-[11px] text-slate-500">
              <span>↑↓ pilih · Enter buka langsung</span>
              <span>Terhubung ke Business DNA & Katalog</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
