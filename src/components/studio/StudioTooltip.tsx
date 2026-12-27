import React, { useEffect, useId, useRef, useState } from 'react';

export type StudioTooltipPlacement = 'top' | 'bottom' | 'left' | 'right';

export interface StudioTooltipProps {
  label: string;
  shortcut?: string;
  placement?: StudioTooltipPlacement;
  delayMs?: number;
  disabled?: boolean;
  className?: string;
  children: React.ReactElement;
}

const PLACEMENT_CLASSES: Record<StudioTooltipPlacement, string> = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-1.5',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-1.5',
  left: 'right-full top-1/2 -translate-y-1/2 mr-1.5',
  right: 'left-full top-1/2 -translate-y-1/2 ml-1.5',
};

/**
 * Lightweight, accessible hover & keyboard-focus tooltip primitive.
 * Avoids layout shift and supports optional shortcut keycaps.
 */
export const StudioTooltip: React.FC<StudioTooltipProps> = ({
  label,
  shortcut,
  placement = 'top',
  delayMs = 360,
  disabled = false,
  className = '',
  children,
}) => {
  const [open, setOpen] = useState(false);
  const timerRef = useRef<number | null>(null);
  const tooltipId = useId();

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => clearTimer(), []);

  const show = () => {
    if (disabled || !label) return;
    clearTimer();
    timerRef.current = window.setTimeout(() => setOpen(true), delayMs);
  };

  const hide = () => {
    clearTimer();
    setOpen(false);
  };

  return (
    <span
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onKeyDown={(e) => {
        if (e.key === 'Escape') hide();
      }}
    >
      {React.cloneElement(children, {
        'aria-describedby': open ? tooltipId : undefined,
      } as React.HTMLAttributes<HTMLElement>)}
      {open && !disabled && (
        <span
          id={tooltipId}
          role="tooltip"
          className={`pointer-events-none absolute z-[300] whitespace-nowrap rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] px-2 py-1 text-[10.5px] font-medium text-[var(--cm-text)] shadow-[var(--cm-shadow)] flex items-center gap-1.5 cad-anim-menu ${PLACEMENT_CLASSES[placement]}`}
        >
          <span>{label}</span>
          {shortcut && (
            <kbd className="font-mono-cad text-[9.5px] px-1 py-0.5 rounded bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[var(--cm-text-subtle)]">
              {shortcut}
            </kbd>
          )}
        </span>
      )}
    </span>
  );
};
