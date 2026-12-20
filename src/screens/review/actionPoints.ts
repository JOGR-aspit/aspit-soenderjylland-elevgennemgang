// The action point fields of the entry editor (DESIGN.md Entry Editor): the
// action points in the order typed, then always one empty field, so Tab from
// the summary always reaches a field to type the next action point in.

import type { ActionPoint } from '../../api';

export interface ActionPointField extends ActionPoint {
  /** Stays with the field while fields before it come and go, so the field
   * keeps its focus and React keeps its input. */
  id: number;
}

let lastId = 0;

function field(point: ActionPoint): ActionPointField {
  lastId += 1;
  return { ...point, id: lastId };
}

const EMPTY: ActionPoint = { text: '', staff: [] };

const isLast = (fields: readonly ActionPointField[], id: number) =>
  fields.at(-1)?.id === id;

const isEmpty = (text: string) => text.trim() === '';

/** The fields for saved action points. */
export function fieldsFor(
  actionPoints: readonly ActionPoint[],
): ActionPointField[] {
  return [...actionPoints.map(field), field(EMPTY)];
}

/** Typing in the last, empty field turns it into an action point and adds
 * a new empty field below it. */
export function typeInField(
  fields: readonly ActionPointField[],
  id: number,
  text: string,
): ActionPointField[] {
  const typed = fields.map((each) =>
    each.id === id ? { ...each, text } : each,
  );
  return isLast(fields, id) && text !== '' ? [...typed, field(EMPTY)] : typed;
}

/** An empty field other than the last is removed when the user leaves it. */
export function leaveField(
  fields: readonly ActionPointField[],
  id: number,
): readonly ActionPointField[] {
  const left = fields.find((each) => each.id === id);
  return left && !isLast(fields, id) && isEmpty(left.text)
    ? removeField(fields, id)
    : fields;
}

/** Removes a field, except the last one, which is always there. */
export function removeField(
  fields: readonly ActionPointField[],
  id: number,
): readonly ActionPointField[] {
  return isLast(fields, id) ? fields : fields.filter((each) => each.id !== id);
}

/** Makes `staff` responsible for the action point in the field. The empty
 * last field never has responsible staff. */
export function chooseStaff(
  fields: readonly ActionPointField[],
  id: number,
  staff: number[],
): readonly ActionPointField[] {
  if (isLast(fields, id)) return fields;
  return fields.map((each) => (each.id === id ? { ...each, staff } : each));
}

/** The action points to save, each with its responsible staff. */
export function actionPointsOf(
  fields: readonly ActionPointField[],
): ActionPoint[] {
  return fields
    .filter(({ text }) => !isEmpty(text))
    .map(({ text, staff }) => ({ text, staff }));
}
