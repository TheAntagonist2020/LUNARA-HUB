import React from 'react';
import { AtSign, Film, Globe, Instagram, Twitter, Video, Youtube } from 'lucide-react';
import { PlatformType } from '../types';

// PlatformIcon: the mark of a social platform, in its own colour.
// Platform colours live in this file only. Every other part of the Hub
// stays navy, gold and ink. Use `mono` where the mark sits on a filled
// control: it then takes the colour of the text around it.

const NAME: Record<PlatformType, string> = {
  twitter: 'X',
  instagram: 'Instagram',
  letterboxd: 'Letterboxd',
  tiktok: 'TikTok',
  threads: 'Threads',
  youtube: 'YouTube',
};

const BRAND: Record<PlatformType, string> = {
  twitter: 'text-brand-x',
  instagram: 'text-brand-instagram',
  letterboxd: 'text-brand-letterboxd',
  tiktok: 'text-brand-tiktok',
  threads: 'text-brand-threads',
  youtube: 'text-brand-youtube',
};

const MARK: Record<PlatformType, React.ElementType> = {
  twitter: Twitter,
  instagram: Instagram,
  letterboxd: Film,
  tiktok: Video,
  threads: AtSign,
  youtube: Youtube,
};

/** The plain name of a platform: "X", "Instagram", "TikTok". */
export function platformLabel(platform: PlatformType | string): string {
  return NAME[platform as PlatformType] ?? String(platform);
}

interface PlatformIconProps {
  platform: PlatformType;
  /** Size and layout of the mark. Default 16px. */
  className?: string;
  /** Show the platform name after the mark, as a label. */
  showLabel?: boolean;
  /** Drop the platform colour. The mark takes the text colour. */
  mono?: boolean;
}

export function PlatformIcon({ platform, className = 'w-4 h-4', showLabel = false, mono = false }: PlatformIconProps) {
  const Mark = MARK[platform] ?? Globe;
  const colour = mono ? '' : (BRAND[platform] ?? 'text-gold');
  const mark = <Mark aria-hidden className={`${className} ${colour}`.trim()} />;

  if (!showLabel) return mark;

  return (
    <span className="inline-flex items-center gap-1.5 min-w-0 t-label">
      {mark}
      <span className="truncate">{platformLabel(platform)}</span>
    </span>
  );
}
