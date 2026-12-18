import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { buildSignatures, cardInfo, evaluateRule, findAssignment } from './exhaustive-shared';

function loadStorage() {
  const ctx: any = {
    window: {},
    localStorage: { getItem: () => null, setItem: () => {} }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(readFileSync('js/storage.js', 'utf8'), ctx);
  return ctx;
}

test('exaustivo: cada uma das 605 cartas tem atribuição válida e texto 100% substituído', () => {
  const { allCards } = buildSignatures();
  const storage = loadStorage();
  expect(allCards.length).toBeGreaterThan(0);

  for (const raw of allCards) {
    const info = cardInfo(raw);
    const size = Math.max(2, info.minPlayers, info.placeholderCount);
    expect(size).toBeLessThanOrEqual(10);
    const team = Array.from({ length: size }, (_, i) => {
      const slot = String(i + 1);
      const required = (info.roles && (info.roles[slot] || info.roles[i + 1])) || null;
      return {
        id: i + 1,
        name: `Pessoa${i + 1}`,
        gender: required || 'mulher',
        orientation: 'bixo'
      };
    });
    const assignment = findAssignment(raw, team);
    expect(assignment).not.toBeNull();
    expect(evaluateRule(info.contact, assignment || [], team, info)).toBe(true);
    const text = storage.substituteChallenge(raw.text, assignment || [], team.map((p: any) => p.name));
    expect(text).not.toMatch(/\{p\d+(?::[a-z_]+)?\}|\{todos\}/);
    expect(text.length).toBeGreaterThan(0);
  }
}, 30000);
