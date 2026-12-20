import { describe, expect, it } from 'vitest';

import {
  actionPointsOf,
  chooseStaff,
  fieldsFor,
  leaveField,
  removeField,
  typeInField,
  type ActionPointField,
} from './actionPoints';

const textsOf = (fields: readonly ActionPointField[]) =>
  fields.map(({ text }) => text);

const points = (...texts: string[]) =>
  texts.map((text) => ({ text, staff: [] as number[] }));

describe('action point fields', () => {
  it('end with one empty field after the saved action points', () => {
    expect(textsOf(fieldsFor([]))).toEqual(['']);
    expect(textsOf(fieldsFor(points('Ring til mor')))).toEqual([
      'Ring til mor',
      '',
    ]);
  });

  it('give every field its own id', () => {
    const ids = fieldsFor(points('a', 'b')).map(({ id }) => id);
    expect(new Set(ids).size).toBe(3);
  });

  it('add a new empty field when the last one is typed in', () => {
    const fields = fieldsFor(points('Ring til mor'));
    const last = fields[1]?.id ?? -1;

    const typed = typeInField(fields, last, 'T');

    expect(textsOf(typed)).toEqual(['Ring til mor', 'T', '']);
    expect(textsOf(typeInField(typed, last, 'Tal'))).toEqual([
      'Ring til mor',
      'Tal',
      '',
    ]);
  });

  it('remove an empty field other than the last when it is left', () => {
    const fields = fieldsFor(points('a', 'b'));
    const middle = fields[1]?.id ?? -1;
    const last = fields[2]?.id ?? -1;
    const emptied = typeInField(fields, middle, '  ');

    expect(textsOf(leaveField(emptied, middle))).toEqual(['a', '']);
    expect(textsOf(leaveField(fields, middle))).toEqual(['a', 'b', '']);
    expect(textsOf(leaveField(fields, last))).toEqual(['a', 'b', '']);
  });

  it('remove a field on request, but never the last one', () => {
    const fields = fieldsFor(points('a'));
    const first = fields[0]?.id ?? -1;
    const last = fields[1]?.id ?? -1;

    expect(textsOf(removeField(fields, first))).toEqual(['']);
    expect(textsOf(removeField(fields, last))).toEqual(['a', '']);
  });

  it('give the action points to save, without empty fields', () => {
    const fields = fieldsFor(points('Ring til mor', 'Tal med Søren'));
    const middle = fields[1]?.id ?? -1;

    expect(actionPointsOf(fields)).toEqual(
      points('Ring til mor', 'Tal med Søren'),
    );
    expect(actionPointsOf(typeInField(fields, middle, ''))).toEqual(
      points('Ring til mor'),
    );
  });

  it('keep the responsible staff of each action point, and save them with it', () => {
    const fields = fieldsFor([
      { text: 'Ring til mor', staff: [2] },
      { text: 'Følg op', staff: [] },
    ]);
    const second = fields[1]?.id ?? -1;

    const chosen = chooseStaff(fields, second, [1, 3]);

    expect(actionPointsOf(chosen)).toEqual([
      { text: 'Ring til mor', staff: [2] },
      { text: 'Følg op', staff: [1, 3] },
    ]);
    expect(
      actionPointsOf(typeInField(chosen, second, 'Følg op i morgen')),
    ).toEqual([
      { text: 'Ring til mor', staff: [2] },
      { text: 'Følg op i morgen', staff: [1, 3] },
    ]);
  });

  it('remove an emptied action point with its responsible staff when it is left', () => {
    const fields = chooseStaff(fieldsFor(points('a', 'b')), -1, []);
    const first = fields[0]?.id ?? -1;
    const withStaff = chooseStaff(fields, first, [1]);

    const left = leaveField(typeInField(withStaff, first, ''), first);

    expect(actionPointsOf(left)).toEqual(points('b'));
  });

  it('give the empty last field no staff', () => {
    const fields = fieldsFor(points('a'));
    const last = fields[1]?.id ?? -1;

    expect(fields[1]?.staff).toEqual([]);
    expect(chooseStaff(fields, last, [1])).toBe(fields);
  });
});
