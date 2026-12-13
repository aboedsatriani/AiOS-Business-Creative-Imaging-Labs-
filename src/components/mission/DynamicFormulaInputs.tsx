'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type {
  EntityPickerOption,
  FormulaInputField,
  MasterFormulaContract,
} from '../../types/formula-ui.types';

export interface DynamicFormulaInputsProps {
  fields: FormulaInputField[];
  values: Record<string, unknown>;
  entities: Record<string, EntityPickerOption[]>;
  disabled?: boolean;
  onChange: (key: string, value: unknown) => void;
  technicalDefaults?: MasterFormulaContract['technicalDefaults'];
}

export function DynamicFormulaInputs({
  fields,
  values,
  entities,
  disabled = false,
  onChange,
  technicalDefaults,
}: DynamicFormulaInputsProps) {
  const [showTechnical, setShowTechnical] = useState(false);

  return (
    <div className="space-y-8">
      {fields.map((field) => {
        const currentVal = values[field.key];

        return (
          <div key={field.key} className="space-y-3">
            <label className="block text-xs font-medium tracking-[0.14em] uppercase text-slate-400">
              {field.label}
            </label>

            {field.type === 'select' && (
              <div className="flex flex-wrap gap-2.5">
                {field.options.map((opt) => {
                  const selected = currentVal === opt.value || String(currentVal) === String(opt.value);
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      disabled={disabled}
                      onClick={() => onChange(field.key, opt.value)}
                      className={`px-4 py-2 text-sm transition-all rounded-full border ${
                        selected
                          ? 'border-[#8FEAFF]/60 bg-[#8FEAFF]/10 text-[#8FEAFF]'
                          : 'border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                      } disabled:opacity-40`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {field.type === 'multi_select' && (
              <div className="flex flex-wrap gap-2.5">
                {field.options.map((opt) => {
                  const arr = Array.isArray(currentVal)
                    ? (currentVal as string[])
                    : [];
                  const selected = arr.includes(opt.value);
                  const toggle = () =>
                    onChange(
                      field.key,
                      selected
                        ? arr.filter((v) => v !== opt.value)
                        : [...arr, opt.value],
                    );
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={disabled}
                      onClick={toggle}
                      className={`px-4 py-2 text-sm transition-all rounded-full border ${
                        selected
                          ? 'border-[#A8F0D6]/60 bg-[#A8F0D6]/10 text-[#A8F0D6]'
                          : 'border-white/10 text-slate-300 hover:border-white/25'
                      } disabled:opacity-40`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {field.type === 'entity_picker' && (
              <div className="divide-y divide-white/10 border-y border-white/10">
                {(entities[field.entity] ?? []).map((item) => {
                  const selected = currentVal === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => onChange(field.key, item.id)}
                      className={`w-full flex items-center justify-between py-3.5 px-2 text-left transition-colors ${
                        selected
                          ? 'bg-[#8FEAFF]/[0.07]'
                          : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <div>
                        <p
                          className={`text-sm font-medium ${
                            selected ? 'text-[#8FEAFF]' : 'text-slate-100'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                          {item.meta}
                        </p>
                      </div>
                      <span
                        className={`h-2.5 w-2.5 rounded-full transition-transform ${
                          selected ? 'bg-[#8FEAFF] scale-110' : 'bg-white/15'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {(field.type === 'text' ||
              field.type === 'number' ||
              field.type === 'month') && (
              <div className="flex items-center border-b border-white/15 focus-within:border-[#8FEAFF]/70 transition-colors pb-2">
                <input
                  type={field.type}
                  disabled={disabled}
                  min={field.type === 'number' ? field.min : undefined}
                  max={field.type === 'number' ? field.max : undefined}
                  step={field.type === 'number' ? field.step : undefined}
                  value={
                    currentVal !== undefined && currentVal !== null
                      ? String(currentVal)
                      : ''
                  }
                  placeholder={
                    field.type === 'text' ? field.placeholder : undefined
                  }
                  onChange={(e) =>
                    onChange(
                      field.key,
                      field.type === 'number'
                        ? Number(e.target.value)
                        : e.target.value,
                    )
                  }
                  className="w-full bg-transparent text-base text-white placeholder:text-slate-500 focus:outline-none tabular-nums"
                />
                {field.type === 'number' && field.suffix && (
                  <span className="text-sm text-slate-400 ml-2">
                    {field.suffix}
                  </span>
                )}
              </div>
            )}

            {field.type === 'boolean' && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(field.key, !Boolean(currentVal))}
                className="flex items-center gap-3 text-sm text-slate-200"
              >
                <span
                  className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                    Boolean(currentVal) ? 'bg-[#A8F0D6]/80' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-[#10182D] transition-transform ${
                      Boolean(currentVal) ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </span>
                <span className="text-slate-300">
                  {field.helper ?? 'Aktifkan opsi ini'}
                </span>
              </button>
            )}
          </div>
        );
      })}

      {technicalDefaults && (
        <div className="border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => setShowTechnical((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 transition-colors hover:text-slate-200"
          >
            {showTechnical ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
            <span>Detail Teknis (Opsional)</span>
          </button>

          {showTechnical && (
            <div className="mt-3 grid gap-4 rounded-lg border border-white/10 bg-[#10182D]/80 p-4 text-xs sm:grid-cols-3">
              <div>
                <span className="text-slate-400">Mesin Eksekusi</span>
                <p className="mt-1 font-mono text-slate-200">
                  {technicalDefaults.modelSlug}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Strategi Kompilasi</span>
                <p className="mt-1 font-mono text-slate-200">
                  {technicalDefaults.promptStrategy}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Seed Referensi</span>
                <p className="mt-1 font-mono tabular-nums text-slate-200">
                  #{technicalDefaults.seed}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
