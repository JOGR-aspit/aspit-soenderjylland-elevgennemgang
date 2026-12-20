import type { ActionPoint, Entry, StaffMember } from '../api';
import { ratingText, swatchLabel } from '../text/colours';
import { longDate } from '../text/dates';
import { SCALES } from './scales';
import styles from './PastEntry.module.css';
import { StaffChip } from './StaffChip';
import { StatusSwatch } from './StatusSwatch';

interface EntryDateProps {
  heldOn: string;
  /** A heading where the line names an entry in a list of them. */
  as?: 'p' | 'h2';
}

/** The review's date an entry starts with, for example "12. august 2026"
 * (DESIGN.md Previous Entry). */
export function EntryDate({ heldOn, as: Tag = 'p' }: EntryDateProps) {
  return <Tag className={styles.when}>{longDate(heldOn)}</Tag>;
}

interface EntryTextProps {
  entry: Entry;
  /** The date of the review the entry is from, which each swatch's name
   * gives. */
  heldOn: string;
  /** One level below the heading the entry sits under. */
  headingLevel: 3 | 4;
  /** The staff responsible for an action point, sorted by name. */
  responsible: (point: ActionPoint) => readonly StaffMember[];
}

/** An entry's ratings, Trivsel then Parathed, each with its swatch, its
 * colour's name and its text with its line breaks, then the action points,
 * each with its responsible staff, or "Ingen handlinger". Read-only (features/trivsel-and-parathed.md). The
 * swatch is named like every swatch, with the scale and the date, so the
 * words beside it are not read a second time. */
export function EntryText({
  entry,
  heldOn,
  headingLevel,
  responsible,
}: EntryTextProps) {
  const Heading = headingLevel === 3 ? 'h3' : 'h4';
  return (
    <>
      {SCALES.map((scale) => {
        const { colour, text } = entry[scale];
        return (
          <div key={scale} className={styles.rating}>
            <p className={styles.colour}>
              <StatusSwatch
                colour={colour}
                label={swatchLabel(scale, colour, heldOn)}
              />
              <span aria-hidden="true">{ratingText(scale, colour)}</span>
            </p>
            {text && <p className={styles.text}>{text}</p>}
          </div>
        );
      })}
      <div className={styles.actionPoints}>
        <Heading className={styles.subtitle}>Handlinger</Heading>
        {entry.actionPoints.length > 0 ? (
          <ul className={styles.list}>
            {entry.actionPoints.map((point, index) => (
              <li key={index}>
                {point.text}
                <ResponsibleChips staff={responsible(point)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.none}>Ingen handlinger</p>
        )}
      </div>
    </>
  );
}

/** The chips of an action point's responsible staff, after its text. */
function ResponsibleChips({ staff }: { staff: readonly StaffMember[] }) {
  if (staff.length === 0) return null;
  return (
    <ul aria-label="Ansvarlige" className={styles.chips}>
      {staff.map((member) => (
        <li key={member.id}>
          <StaffChip member={member} />
        </li>
      ))}
    </ul>
  );
}
