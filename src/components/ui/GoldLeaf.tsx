import React from 'react';
import { ArrowRight } from 'lucide-react';
import { cx } from './cx';
import { Kicker } from './Kicker';

// GoldLeaf: the solid gold band with navy type. One per screen, for the one
// primary summary: the totals of the Desk, the state of the queue. Each
// total is a door with a verb. A total with no real value shows a dash and
// says why. On a phone the band is a ledger column.

export interface GoldLeafDoor {
  /** The total. null or undefined shows a dash. */
  value: React.ReactNode;
  /** What the total counts: "Journal entries". */
  label: React.ReactNode;
  /** Where the door leads: "Open the Journal". Needs onClick or href. */
  verb?: React.ReactNode;
  /** A short plain note: the source, or why the value is missing. */
  detail?: React.ReactNode;
  onClick?: () => void;
  href?: string;
}

export interface GoldLeafProps {
  /** Bebas label at the top of the band. */
  label?: React.ReactNode;
  doors?: GoldLeafDoor[];
  /** One line under the doors. */
  note?: React.ReactNode;
  /** Run the band to the screen edges, past the page gutter. */
  bleed?: boolean;
  /** Free content, in place of or after the doors. */
  children?: React.ReactNode;
  className?: string;
}

// Column plan by door count. Use 2, 3, 4 or 6 doors so every row is full.
const COLS: Record<number, string> = {
  1: '',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-4',
  6: 'sm:grid-cols-2 lg:grid-cols-3',
};

function Door({ door }: { door: GoldLeafDoor }) {
  const missing = door.value === null || door.value === undefined || door.value === '';
  const body = (
    <>
      {/* Phone: ledger line. From 640px: the numeral over its label. */}
      <span className="flex sm:flex-col items-baseline sm:items-start justify-between gap-x-4 gap-y-1.5">
        <span className="order-2 sm:order-1 font-display text-[2rem] sm:text-[2.75rem] leading-[0.9] tabular-nums tracking-[-0.01em]">
          {missing ? <span aria-label="No value">—</span> : door.value}
        </span>
        <span className="order-1 sm:order-2 t-label-lg">{door.label}</span>
      </span>
      {door.detail && <span className="block t-meta text-ground/75 mt-1">{door.detail}</span>}
      {door.verb && (door.onClick || door.href) && (
        <span className="mt-2 inline-flex items-center gap-1.5 t-label border-b border-ground/50 pb-px">
          {door.verb}
          <ArrowRight aria-hidden className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
        </span>
      )}
    </>
  );

  const frame = 'group block w-full text-left px-4 sm:px-5 py-3 sm:py-4 min-w-0';
  if (door.href) {
    return (
      <a href={door.href} target="_blank" rel="noreferrer" className={cx(frame, 'hover:bg-gold-light transition-colors duration-150')}>
        {body}
      </a>
    );
  }
  if (door.onClick) {
    return (
      <button type="button" onClick={door.onClick} className={cx(frame, 'hover:bg-gold-light transition-colors duration-150')}>
        {body}
      </button>
    );
  }
  return <div className={frame}>{body}</div>;
}

export function GoldLeaf({ label, doors, note, bleed = false, children, className }: GoldLeafProps) {
  return (
    <section className={cx('on-light bg-gold text-ground', bleed && '-mx-gutter', className)}>
      {label && (
        <Kicker tone="ground" className="px-4 sm:px-5 pt-2.5">
          {label}
        </Kicker>
      )}
      {doors && doors.length > 0 && (
        // The 1px gaps show the navy-tinted backing as hairlines between doors.
        <ul className={cx('grid grid-cols-1 gap-px bg-ground/25', label && 'mt-2 border-t border-ground/25', COLS[doors.length] ?? 'sm:grid-cols-2')}>
          {doors.map((door, i) => (
            <li key={i} className="min-w-0 bg-gold">
              <Door door={door} />
            </li>
          ))}
        </ul>
      )}
      {children && <div className="px-4 sm:px-5 py-3">{children}</div>}
      {note && <p className="t-meta text-ground/80 px-4 sm:px-5 py-2.5 border-t border-ground/25">{note}</p>}
    </section>
  );
}
