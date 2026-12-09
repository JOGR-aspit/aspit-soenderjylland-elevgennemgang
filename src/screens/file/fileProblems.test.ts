import { describe, expect, it } from 'vitest';

import { fileProblem } from './fileProblems';

describe('file problems', () => {
  it('shows an error kind that opening a file never gives as unexpected', () => {
    expect(fileProblem('studentNotFound')).toEqual(fileProblem('unexpected'));
    expect(fileProblem('noFileOpen')).toEqual(fileProblem('unexpected'));
    expect(fileProblem('notFound')).not.toEqual(fileProblem('unexpected'));
  });
});
