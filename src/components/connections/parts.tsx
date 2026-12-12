import React from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '../ui';
import type { ButtonSize, ButtonVariant } from '../ui';

// BusyButton: a Button that keeps the focus while its action runs.
// The dialog traps the focus. A disabled button drops it, and the next
// Tab key would jump to the top of the dialog. So this one is only marked
// as disabled (aria-disabled) and ignores the press while it is busy.

interface BusyButtonProps {
  busy: boolean;
  /** The word shown while the action runs: "Checking". */
  busyLabel: string;
  icon?: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  onClick: () => void;
  children: React.ReactNode;
}

export function BusyButton({ busy, busyLabel, icon, variant, size, onClick, children }: BusyButtonProps) {
  return (
    <Button
      variant={variant}
      size={size}
      aria-disabled={busy || undefined}
      aria-busy={busy || undefined}
      icon={busy ? <Loader2 aria-hidden className="w-4 h-4 animate-spin shrink-0" /> : icon}
      onClick={busy ? undefined : onClick}
    >
      {busy ? busyLabel : children}
    </Button>
  );
}
