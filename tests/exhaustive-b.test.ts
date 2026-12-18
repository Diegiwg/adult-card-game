import { expect, test } from 'bun:test';
import { buildSignatures, checkCompositions, compositions } from './exhaustive-shared';

const { signatures } = buildSignatures();

test('exaustivo B: composições de 8 jogadores', () => {
  const cases = [...compositions(8, 6)];
  expect(cases.length).toBe(1287);
  const result = checkCompositions(cases, signatures);
  expect(result.teamsChecked).toBe(1287);
}, 120000);
