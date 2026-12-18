import { expect, test } from 'bun:test';
import { buildSignatures, checkCompositions, compositions } from './exhaustive-shared';

const { signatures } = buildSignatures();

test('exaustivo C: composições de 9 jogadores', () => {
  const cases = [...compositions(9, 6)];
  expect(cases.length).toBe(2002);
  const result = checkCompositions(cases, signatures);
  expect(result.teamsChecked).toBe(2002);
}, 300000);
