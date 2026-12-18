import { expect, test } from 'bun:test';
import { buildSignatures, checkCompositions, compositions } from './exhaustive-shared';

const { signatures } = buildSignatures();

test('exaustivo A: composições de 2 a 7 jogadores', () => {
  const cases: number[][] = [];
  for (let size = 2; size <= 7; size++) cases.push(...compositions(size, 6));
  expect(cases.length).toBe(1709);
  const result = checkCompositions(cases, signatures);
  expect(result.teamsChecked).toBe(1709);
}, 300000);
