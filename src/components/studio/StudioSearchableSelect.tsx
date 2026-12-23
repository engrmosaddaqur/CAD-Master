import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CmCheckIcon, CmChevronDownIcon, CmSearchIcon } from './StudioIcons';

export interface SearchableSelectOption {
  value: string;
  label: string;
  hint?: string;
}

interface StudioSearchableSelectProps {
  value: string;
  options: SearchableSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  onChange: (value: string) => void;
  className?: string;
}

export const StudioSearchableSelect: React.FC<StudioSearchableSelectProps> = ({
  value,
  options,
  placeholder = 'Select...',
  ariaLabel,
  onChange,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.hint && o.hint.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    requestAnimationFrame(() => inputRef.current?.focus());
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(filtered.length - 1, prev + 1));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(0, prev - 1));
      return;
    }
    if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      onChange(filtered[activeIndex].value);
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full h-8 px-2.5 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-muted)] text-[12px] text-[var(--cm-text)] flex items-center justify-between gap-2 hover:border-[var(--cm-accent)] transition-colors"
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <CmChevronDownIcon size={12} className="text-[var(--cm-text-subtle)] shrink-0" />
      </button>

      {open && (
        <div
          role="dialog"
          className="cad-anim-menu absolute left-0 right-0 top-full mt-1 rounded-lg border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] shadow-[var(--cm-shadow)] overflow-hidden z-[180]"
          onKeyDown={handleKeyDown}
        >
          <div className="relative p-1.5 border-b border-[var(--cm-border)]">
            <CmSearchIcon
              size={12}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cm-text-subtle)] pointer-events-none"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter..."
              className="w-full h-7 pl-7 pr-2 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[11.5px] focus:outline-none focus:border-[var(--cm-accent)]"
            />
          </div>
          <ul role="listbox" className="max-h-52 overflow-y-auto cad-scroll p-1">
            {filtered.length === 0 ? (
              <li className="py-2 px-2 text-center text-[11px] text-[var(--cm-text-subtle)]">
                No matches
              </li>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === activeIndex;
                return (
                  <li key={opt.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`w-full px-2 py-1.5 rounded text-left text-[11.5px] flex items-center justify-between gap-2 transition-colors ${
                        isHighlighted
                          ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-text)]'
                          : 'text-[var(--cm-text)]'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        {opt.hint && (
                          <span className="text-[10.5px] text-[var(--cm-text-subtle)]">{opt.hint}</span>
                        )}
                        {isSelected && <CmCheckIcon size={12} className="text-[var(--cm-accent)]" />}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
