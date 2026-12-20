import { describe, expect, it } from 'vitest';

import { focusText, staffNamesText } from './staff';

const karen = { name: 'Karen Søgaard' };
const bo = { name: 'Bo Ravn' };
const lene = { name: 'Lene Dahl' };

describe('staff text', () => {
  it('names staff in a Danish list', () => {
    expect(staffNamesText([karen])).toBe('Karen Søgaard');
    expect(staffNamesText([bo, karen])).toBe('Bo Ravn og Karen Søgaard');
    expect(staffNamesText([bo, karen, lene])).toBe(
      'Bo Ravn, Karen Søgaard og Lene Dahl',
    );
  });

  it("names a student's Fokus, or says that no one is chosen", () => {
    expect(focusText([bo, karen])).toBe('Fokus: Bo Ravn og Karen Søgaard');
    expect(focusText([])).toBe('Fokus: ingen valgt');
  });
});
