import { describe, expect, it } from 'vitest';

import {
  fieldsFor,
  leaveField,
  removeField,
  texts,
  typeInField,
  type ActionPointField,
} from './actionPoints';

const textsOf = (fields: readonly ActionPointField[]) =>
  fields.map(({ text }) => text);

describe('action point fields', () => {
  it('end with one empty field after the saved action points', () => {
    expect(textsOf(fieldsFor([]))).toEqual(['']);
    expect(textsOf(fieldsFor(['Ring til mor']))).toEqual(['Ring til mor', '']);
  });

  it('give every field its own id', () => {
    const ids = fieldsFor(['a', 'b']).map(({ id }) => id);
    expect(new Set(ids).size).toBe(3);
  });

  it('add a new empty field when the last one is typed in', () => {
    const fields = fieldsFor(['Ring til mor']);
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
    const fields = fieldsFor(['a', 'b']);
    const middle = fields[1]?.id ?? -1;
    const last = fields[2]?.id ?? -1;
    const emptied = typeInField(fields, middle, '  ');

    expect(textsOf(leaveField(emptied, middle))).toEqual(['a', '']);
    expect(textsOf(leaveField(fields, middle))).toEqual(['a', 'b', '']);
    expect(textsOf(leaveField(fields, last))).toEqual(['a', 'b', '']);
  });

  it('remove a field on request, but never the last one', () => {
    const fields = fieldsFor(['a']);
    const first = fields[0]?.id ?? -1;
    const last = fields[1]?.id ?? -1;

    expect(textsOf(removeField(fields, first))).toEqual(['']);
    expect(textsOf(removeField(fields, last))).toEqual(['a', '']);
  });

  it('give the action points to save, without empty fields', () => {
    const fields = fieldsFor(['Ring til mor', 'Tal med Søren']);
    const middle = fields[1]?.id ?? -1;

    expect(texts(fields)).toEqual(['Ring til mor', 'Tal med Søren']);
    expect(texts(typeInField(fields, middle, ''))).toEqual(['Ring til mor']);
  });
});
