import React, { useEffect, useRef, useState } from 'react';

export type StudioPopoverPlacement = 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';

export interface StudioPopoverProps {
  trigger: (props: {
    open: boolean;
    toggle: () => void;
    close: () => void;
    triggerProps: {
      'aria-expanded': boolean;
      'aria-haspopup': 'dialog';
      onClick: () => void;
    };
  }) => React.ReactNode;
  children: (api: { close: () => void }) => React.ReactNode;
  placement?: StudioPopoverPlacement;
  ariaLabel: string;
  open?: boolean;
  onOpenChange?: (nextOpen: boolean) => void;
  className?: string;
  panelClassName?: string;
}

const POPOVER_POSITION_CLASSES: Record<StudioPopoverPlacement, string> = {
  'bottom-start': 'left-0 top-full mt-1.5 cad-anim-menu',
  'bottom-end': 'right-0 top-full mt-1.5 cad-anim-menu',
  'top-start': 'left-0 bottom-full mb-1.5 cad-anim-menu-up',
  'top-end': 'right-0 bottom-full mb-1.5 cad-anim-menu-up',
};

/**
 * Reusable accessible non-modal popover with outside-click and Escape dismissal.
 */
export const StudioPopover: React.FC<StudioPopoverProps> = ({
  trigger,
  children,
  placement = 'bottom-end',
  ariaLabel,
  open: controlledOpen,
  onOpenChange,
  className = '',
  panelClassName = '',
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const rootRef = useRef<HTMLDivElement | null>(null);

  const setOpen = (next: boolean) => {
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const close = () => setOpen(false);
  const toggle = () => setOpen(!open);

  return (
    <div ref={rootRef} className={`relative inline-flex ${className}`}>
      {trigger({
        open,
        toggle,
        close,
        triggerProps: {
          'aria-expanded': open,
          'aria-haspopup': 'dialog',
          onClick: toggle,
        },
      })}
      {open && (
        <div
          role="dialog"
          aria-label={ariaLabel}
          className={`absolute z-[180] rounded-xl border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[var(--cm-text)] shadow-[var(--cm-shadow)] ${POPOVER_POSITION_CLASSES[placement]} ${panelClassName}`}
        >
          {children({ close })}
        </div>
      )}
    </div>
  );
};
