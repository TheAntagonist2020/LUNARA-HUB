import React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { cx } from '../ui';

// The weekly chart of the Stats screen: posts that went live on the site,
// one stacked column per week. recharts lives in the Stats chunk only.
//
// Colour. Two steps of the house gold: deep gold for reviews, light gold
// for dispatches. The pair is told apart by lightness, so it also holds in
// greyscale and for colour-blind readers (checked with the palette
// validator: 23 or more in normal, protan, deutan and tritan vision).
// Marks are square. A 2px gap in the ground colour parts the two segments.
// Text stays in ink and muted ink: it never wears the series colour.
// The same numbers are in the table beside the chart.

export interface WeekRow {
  /** Monday of the week. */
  start: Date;
  /** "Dec 7". */
  label: string;
  reviews: number;
  dispatches: number;
}

export type SeriesId = 'reviews' | 'dispatches';

export const SERIES: Array<{ id: SeriesId; name: string; swatch: string; fill: string }> = [
  { id: 'reviews', name: 'Reviews', swatch: 'bg-gold-deep', fill: 'var(--color-gold-deep)' },
  { id: 'dispatches', name: 'Dispatches', swatch: 'bg-gold-light', fill: 'var(--color-gold-light)' },
];

/** The square key of a series, for a legend, a table head or the tooltip. */
export function SeriesKey({ id, className }: { id: SeriesId; className?: string }) {
  const series = SERIES.find((s) => s.id === id);
  return <span aria-hidden className={cx('inline-block w-2.5 h-2.5 shrink-0', series?.swatch, className)} />;
}

const AXIS_TICK = {
  fill: 'var(--color-muted)',
  fontSize: 12,
  fontFamily: 'var(--font-label)',
  letterSpacing: '0.1em',
};

// The axis never tops out under 4. One post is then a short column, not a
// column as tall as the chart.
const AXIS_FLOOR = 4;

// Even steps for the count axis: 0, 2, 4, 6, 8. The top is a whole step at
// or above the tallest column, so no odd tick sits against the last line.
function countAxis(weeks: WeekRow[]): { top: number; ticks: number[] } {
  const peak = Math.max(AXIS_FLOOR, ...weeks.map((w) => w.reviews + w.dispatches));
  const step = peak <= 5 ? 1 : peak <= 10 ? 2 : peak <= 25 ? 5 : peak <= 50 ? 10 : Math.ceil(peak / 50) * 10;
  const top = Math.ceil(peak / step) * step;
  const ticks: number[] = [];
  for (let t = 0; t <= top; t += step) ticks.push(t);
  return { top, ticks };
}

function WeekTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload?: WeekRow }> }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="bg-surface border border-rule-strong shadow-lift px-3 py-2.5 min-w-44">
      <p className="t-label-sm text-muted">Week of {row.label}</p>
      <dl className="mt-2 space-y-1">
        {SERIES.map((s) => (
          <div key={s.id} className="flex items-baseline justify-between gap-6">
            <dt className="flex items-center gap-2 t-meta text-ink">
              <SeriesKey id={s.id} />
              {s.name}
            </dt>
            <dd className="t-label-lg text-ink tabular-nums">{row[s.id]}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-6 border-t border-rule pt-1.5 mt-1.5">
          <dt className="t-meta text-muted">Total</dt>
          <dd className="t-label-lg text-ink tabular-nums">{row.reviews + row.dispatches}</dd>
        </div>
      </dl>
    </div>
  );
}

export function WeekChart({ weeks }: { weeks: WeekRow[] }) {
  const axis = countAxis(weeks);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={weeks} barCategoryGap="30%" margin={{ top: 6, right: 2, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--color-rule)" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={{ stroke: 'var(--color-rule-strong)' }}
          tick={AXIS_TICK}
          tickMargin={8}
          interval="preserveStartEnd"
          minTickGap={6}
        />
        <YAxis
          allowDecimals={false}
          domain={[0, axis.top]}
          ticks={axis.ticks}
          width={30}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <Tooltip cursor={{ fill: 'var(--color-raised)', fillOpacity: 0.7 }} content={<WeekTooltip />} isAnimationActive={false} />
        {SERIES.map((s) => (
          <Bar
            key={s.id}
            dataKey={s.id}
            name={s.name}
            stackId="out"
            fill={s.fill}
            stroke="var(--color-ground)"
            strokeWidth={2}
            maxBarSize={28}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
