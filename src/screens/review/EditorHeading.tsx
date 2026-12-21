import { CalendarDays, Plus } from 'lucide-react';

import { Button } from '../../components/Button';
import { longDate } from '../../text/dates';
import styles from './EditorHeading.module.css';

interface EditorHeadingProps {
  titleId: string;
  /** YYYY-MM-DD: the date of the vurdering in the editor. */
  heldOn: string;
  /** The date the screen was read on. */
  today: string;
  /** "Ret dato" is offered: the vurdering is stored. */
  canChangeDate: boolean;
  /** "Start ny vurdering" is offered here: the latest vurdering of an
   * earlier day is in the editor. */
  canStart: boolean;
  onChangeDate: () => void;
  onStart: () => void;
}

/** The editor's title, "Ny vurdering" or "Vurdering fra 12. august 2026",
 * with on its line the date of a vurdering dated today, "Ret dato" and, for
 * the latest of an earlier day, "Start ny vurdering". One line, so the
 * editor still fits at 1920 × 1080 (DESIGN.md Entry Editor). */
export function EditorHeading({
  titleId,
  heldOn,
  today,
  canChangeDate,
  canStart,
  onChangeDate,
  onStart,
}: EditorHeadingProps) {
  const isToday = heldOn === today;
  return (
    <div className={styles.heading}>
      <h3 id={titleId} className={styles.title}>
        {isToday ? 'Ny vurdering' : `Vurdering fra ${longDate(heldOn)}`}
      </h3>
      {isToday && <p className={styles.date}>{longDate(heldOn)}</p>}
      {canChangeDate && (
        <Button
          variant="quiet"
          icon={<CalendarDays aria-hidden="true" />}
          onClick={onChangeDate}
        >
          Ret dato
        </Button>
      )}
      {canStart && (
        <span className={styles.start}>
          <Button
            variant="quiet"
            icon={<Plus aria-hidden="true" />}
            aria-keyshortcuts="Alt+N"
            onClick={onStart}
          >
            Start ny vurdering
          </Button>
          <span aria-hidden="true" className={styles.shortcut}>
            Alt+N
          </span>
        </span>
      )}
    </div>
  );
}
