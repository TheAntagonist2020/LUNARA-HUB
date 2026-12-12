import React from 'react';
import { LetterBoard, LetterBoardText, Tabs } from '../ui';
import { lineEstimate } from './parts';

// The board of the Copilot: one piece of copy on the letter board, with a
// tab for each version above it. The owner can edit the copy on the board
// before it goes anywhere. Both Copilot views use it, so a draft and a
// polished line read the same way.

export interface BoardTab {
  id: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
}

interface DraftBoardProps {
  /** Prefix for the tab ids. */
  idBase: string;
  /** Names the tab row for screen readers. */
  tabsLabel: string;
  tabs: BoardTab[];
  active: string;
  onActive: (id: string) => void;
  /** Bebas label at the top left of the board. */
  label: React.ReactNode;
  /** The counter at the top right. */
  meta?: React.ReactNode;
  text: string;
  onText: (next: string) => void;
  /** Names the text field for screen readers. */
  textLabel: string;
  /** Buttons and the status word. Use Button variant="navy" first. */
  footer: React.ReactNode;
}

export function DraftBoard({ idBase, tabsLabel, tabs, active, onActive, label, meta, text, onText, textLabel, footer }: DraftBoardProps) {
  return (
    <div>
      <Tabs ariaLabel={tabsLabel} idBase={idBase} size="sm" value={active} onChange={onActive} items={tabs} />
      <div role="tabpanel" aria-labelledby={`${idBase}-${active}`}>
        <LetterBoard label={label} meta={meta} footer={footer}>
          <LetterBoardText
            aria-label={textLabel}
            value={text}
            onChange={(e: any) => onText(e.target.value)}
            // A fallback height for a browser that cannot size the field to its text.
            rows={Math.min(16, Math.max(4, lineEstimate(text)))}
            // Two lines at least: a one-line draft is still an easy target on a phone.
            className="min-h-[3.4rem]"
            spellCheck
          />
        </LetterBoard>
      </div>
    </div>
  );
}
