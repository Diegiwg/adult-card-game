import { expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import compatibility from '../js/compatibility.js';

export const { cardInfo, evaluateRule, findAssignment } = compatibility as any;

export const PROFILES = [
  { gender: 'homem', orientation: 'hetero' },
  { gender: 'homem', orientation: 'bixo' },
  { gender: 'homem', orientation: 'gay' },
  { gender: 'mulher', orientation: 'hetero' },
  { gender: 'mulher', orientation: 'bixo' },
  { gender: 'mulher', orientation: 'gay' }
];

export function* compositions(total: number, types: number, prefix: number[] = []): Generator<number[]> {
  if (prefix.length === types - 1) {
    yield [...prefix, total];
    return;
  }
  for (let n = 0; n <= total; n++) {
    yield* compositions(total - n, types, prefix.concat(n));
  }
}

export function teamFromCounts(counts: number[]) {
  const team: any[] = [];
  let n = 0;
  counts.forEach((count, profileIdx) => {
    const profile = PROFILES[profileIdx];
    for (let i = 0; i < count; i++) {
      n++;
      team.push({
        id: n,
        name: `J${n}`,
        gender: profile.gender,
        orientation: profile.orientation
      });
    }
  });
  return team;
}

export function loadData() {
  const ctx: any = { window: {} };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(readFileSync('data/challenges.generated.js', 'utf8'), ctx);
  return ctx.window.challenges as any[];
}

export function buildSignatures() {
  const data = loadData();
  const allCards = data.flatMap((cat: any) => cat.cards);
  const signatures = new Map<string, { raw: any; info: any }>();
  for (const raw of allCards) {
    const info = cardInfo(raw);
    const key = JSON.stringify([info.minPlayers, info.placeholderCount, info.usesAll, info.contact, info.roles]);
    if (!signatures.has(key)) signatures.set(key, { raw, info });
  }
  return { allCards, signatures: [...signatures.values()] };
}

export function checkCompositions(cases: number[][], signatures: any[]) {
  let teamsChecked = 0;
  let checks = 0;
  let playable = 0;

  function fail(msg: string): never {
    throw new Error(msg);
  }

  for (const counts of cases) {
    const team = teamFromCounts(counts);
    const teamSet = new Set(team);
    teamsChecked++;

    for (const sig of signatures) {
      const info = sig.info;
      if (info.minPlayers > team.length) continue;
      const assignment = findAssignment(sig.raw, team);
      checks++;

      if (assignment) {
        playable++;
        if (info.placeholderCount > 0) {
          if (assignment.length !== info.placeholderCount) fail(`tamanho inválido em ${sig.raw.id}`);
          for (let i = 0; i < assignment.length; i++) {
            if (!teamSet.has(assignment[i])) fail(`participante fora do time em ${sig.raw.id}`);
            for (let j = i + 1; j < assignment.length; j++) {
              if (assignment[i] === assignment[j]) fail(`participantes repetidos em ${sig.raw.id}`);
            }
          }
        } else if (assignment.length !== 0) {
          fail(`atribuição inesperada em ${sig.raw.id}`);
        }
        if (!evaluateRule(info.contact, assignment, team, info)) {
          fail(`atribuição não satisfaz contato em ${sig.raw.id}`);
        }
      }
    }
  }

  expect(teamsChecked).toBe(cases.length);
  expect(checks).toBeGreaterThan(0);
  return { teamsChecked, checks, playable };
}
