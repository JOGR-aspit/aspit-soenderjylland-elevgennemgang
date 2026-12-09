import { useId, useRef } from 'react';

import { leaveField, typeInField, type ActionPointField } from './actionPoints';
import styles from './EntryEditor.module.css';
import { limitText } from './reviewText';

interface ActionPointListProps {
  fields: readonly ActionPointField[];
  maxChars: number;
  /** The first field gets the cursor when the list appears. */
  autoFocusFirst: boolean;
  onChange: (fields: readonly ActionPointField[]) => void;
}

/** One single-line field per action point, always ending with one empty
 * field (DESIGN.md Entry Editor). Enter moves to the next field; Backspace
 * in an empty field moves to the one before, and leaving an empty field
 * other than the last removes it. */
export function ActionPointList({
  fields,
  maxChars,
  autoFocusFirst,
  onChange,
}: ActionPointListProps) {
  const labelId = useId();
  const limitId = useId();
  const inputs = useRef(new Map<number, HTMLInputElement>());
  const atLimit = fields.some(({ text }) => text.length >= maxChars);

  function focusField(index: number) {
    const target = fields[index];
    if (target) inputs.current.get(target.id)?.focus();
  }

  return (
    <div role="group" aria-labelledby={labelId} className={styles.field}>
      <div className={styles.labelRow}>
        <span id={labelId} className={styles.label}>
          Handlinger
        </span>
        {atLimit && (
          <span id={limitId} className={styles.limit}>
            {limitText(maxChars, 'En handling')}
          </span>
        )}
      </div>
      <ol className={styles.actionPoints}>
        {fields.map((field, index) => {
          const last = index === fields.length - 1;
          return (
            <li key={field.id}>
              <input
                ref={(input) => {
                  if (input) inputs.current.set(field.id, input);
                  else inputs.current.delete(field.id);
                }}
                type="text"
                autoFocus={autoFocusFirst && index === 0}
                aria-label={
                  last ? 'Ny handling' : `Handling ${String(index + 1)}`
                }
                aria-describedby={
                  atLimit && field.text.length >= maxChars ? limitId : undefined
                }
                placeholder={last ? 'Skriv en handling' : undefined}
                autoComplete="off"
                maxLength={maxChars}
                value={field.text}
                className={styles.actionPoint}
                onChange={(event) => {
                  onChange(typeInField(fields, field.id, event.target.value));
                }}
                onBlur={() => {
                  const left = leaveField(fields, field.id);
                  if (left !== fields) onChange(left);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    focusField(index + 1);
                  } else if (
                    event.key === 'Backspace' &&
                    field.text === '' &&
                    !last
                  ) {
                    // Leaving the empty field removes it.
                    event.preventDefault();
                    focusField(index > 0 ? index - 1 : index + 1);
                  }
                }}
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
