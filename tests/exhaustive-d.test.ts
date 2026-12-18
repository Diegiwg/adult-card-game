import { expect, test } from 'bun:test';
import { buildSignatures, checkCompositions, compositions } from './exhaustive-shared';

const { signatures } = buildSignatures();

test('exaustivo D: composições de 10 jogadores (parte 1)', () => {
  const all = [...compositions(10, 6)];
  expect(all.length).toBe(3003);
  const cases = all.slice(0, 1500);
  const result = checkCompositions(cases, signatures);
  expect(result.teamsChecked).toBe(1500);
}, 300000);
