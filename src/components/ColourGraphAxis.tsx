import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';

import type { Period } from '../api';
import { graphEndText } from '../text/colours';
import { monthLabel } from '../text/dates';
import styles from './ColourGraphAxis.module.css';
import { axisLabels } from './graphMarks';

interface ColourGraphAxisProps {
  period: Period;
  /** Ends "i dag"; otherwise on the period's last day, as a former
   * student's history does. */
  endsToday: boolean;
  /** The size of the graphs it belongs to, whose points it lines up
   * with. */
  size: 'small' | 'large';
}

/** The time axis of colour graphs over `period` (DESIGN.md Colour Graph):
 * the months it has room for, and the end. Hidden from screen readers,
 * which hear each point's date. */
export function ColourGraphAxis({
  period,
  endsToday,
  size,
}: ColourGraphAxisProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLSpanElement>(null);
  const room = useRoom(trackRef, endRef);
  return (
    <div
      aria-hidden="true"
      className={[styles.axis, styles[size]].filter(Boolean).join(' ')}
    >
      <div ref={trackRef} className={styles.track}>
        {axisLabels(period, room.track, room.end).map(({ date, x }) => (
          <span
            key={date}
            className={styles.month}
            style={{ '--x': x } as CSSProperties}
          >
            {monthLabel(date)}
          </span>
        ))}
      </div>
      <span ref={endRef} className={styles.end}>
        {graphEndText(period.end, endsToday)}
      </span>
    </div>
  );
}

/** The widths of the track and the end label in rem, measured before the
 * axis is first drawn and again when either changes size. */
function useRoom(
  track: RefObject<HTMLElement | null>,
  end: RefObject<HTMLElement | null>,
) {
  const [room, setRoom] = useState({ track: 0, end: 0 });
  useLayoutEffect(() => {
    const trackElement = track.current;
    const endElement = end.current;
    if (!trackElement || !endElement) return;
    const measure = () => {
      const rem =
        parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const measured = {
        track: trackElement.getBoundingClientRect().width / rem,
        end: endElement.getBoundingClientRect().width / rem,
      };
      setRoom((before) =>
        before.track === measured.track && before.end === measured.end
          ? before
          : measured,
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(trackElement);
    observer.observe(endElement);
    return () => {
      observer.disconnect();
    };
  }, [track, end]);
  return room;
}
