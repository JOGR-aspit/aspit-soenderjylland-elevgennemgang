/** A date from the core (YYYY-MM-DD) in the short Danish format for lists,
 * for example 09-12-2026 (DESIGN.md). Built from the parts, so no time zone
 * can move it to another day. */
export function shortDate(isoDate: string): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!parts) return isoDate;
  const [, year, month, day] = parts;
  return `${day ?? ''}-${month ?? ''}-${year ?? ''}`;
}

const MONTHS = [
  'januar',
  'februar',
  'marts',
  'april',
  'maj',
  'juni',
  'juli',
  'august',
  'september',
  'oktober',
  'november',
  'december',
];

/** A date from the core (YYYY-MM-DD) in the long Danish format for
 * headings, for example 9. december 2026 (DESIGN.md). */
export function longDate(isoDate: string): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  const month = MONTHS[Number(parts?.[2]) - 1];
  if (!parts || !month) return isoDate;
  const [, year, , day] = parts;
  return `${String(Number(day))}. ${month} ${year ?? ''}`;
}

/** The label of a month on a colour graph's time axis, from the date of its
 * first day: "apr", and the year for January ("2026"), so a change of year
 * shows (features/colour-graph.md). */
export function monthLabel(isoDate: string): string {
  const parts = /^(\d{4})-(\d{2})-\d{2}$/.exec(isoDate);
  const month = MONTHS[Number(parts?.[2]) - 1];
  if (!parts || !month) return isoDate;
  return month === MONTHS[0] ? (parts[1] ?? '') : month.slice(0, 3);
}
