import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import compatibility from '../js/compatibility.js';

const {
  isAttractedTo,
  areMutuallyCompatible,
  getPlaceholders,
  cardInfo,
  validateContactRule,
  evaluateRule,
  findAssignment,
  hasValidAssignment
} = compatibility as any;

function person(gender: string, orientation: string, name = 'P') {
  return { name, gender, orientation };
}

describe('compatibilidade de gênero/orientação', () => {
  test('hetero só se atrai pelo gênero oposto', () => {
    expect(isAttractedTo(person('homem', 'hetero'), 'mulher')).toBe(true);
    expect(isAttractedTo(person('homem', 'hetero'), 'homem')).toBe(false);
    expect(isAttractedTo(person('mulher', 'hetero'), 'homem')).toBe(true);
    expect(isAttractedTo(person('mulher', 'hetero'), 'mulher')).toBe(false);
  });

  test('bissexual se atrai por qualquer gênero', () => {
    expect(isAttractedTo(person('homem', 'bixo'), 'homem')).toBe(true);
    expect(isAttractedTo(person('homem', 'bixo'), 'mulher')).toBe(true);
    expect(isAttractedTo(person('mulher', 'bixo'), 'homem')).toBe(true);
    expect(isAttractedTo(person('mulher', 'bixo'), 'mulher')).toBe(true);
  });

  test('gay/lésbica só se atrai pelo mesmo gênero', () => {
    expect(isAttractedTo(person('homem', 'gay'), 'homem')).toBe(true);
    expect(isAttractedTo(person('homem', 'gay'), 'mulher')).toBe(false);
    expect(isAttractedTo(person('mulher', 'gay'), 'mulher')).toBe(true);
    expect(isAttractedTo(person('mulher', 'gay'), 'homem')).toBe(false);
  });

  test('campos em branco não restringem', () => {
    expect(isAttractedTo(person('', 'hetero'), 'homem')).toBe(true);
    expect(isAttractedTo(person('homem', ''), 'homem')).toBe(true);
    expect(isAttractedTo(person('homem', 'hetero'), '')).toBe(true);
    expect(isAttractedTo(person('', ''), '')).toBe(true);
  });

  test('compatibilidade de par é mútua', () => {
    expect(areMutuallyCompatible(person('homem', 'hetero'), person('mulher', 'hetero'))).toBe(true);
    expect(areMutuallyCompatible(person('homem', 'hetero'), person('mulher', 'gay'))).toBe(false);
    expect(areMutuallyCompatible(person('homem', 'gay'), person('homem', 'gay'))).toBe(true);
    expect(areMutuallyCompatible(person('homem', 'gay'), person('mulher', 'hetero'))).toBe(false);
    expect(areMutuallyCompatible(person('homem', 'bixo'), person('mulher', 'bixo'))).toBe(true);
  });
});

describe('motor de contatos', () => {
  const card = (text: string, contact: any, minPlayers = 2) => ({
    text,
    requires: { minPlayers, contact }
  });

  test('papéis de gênero restringem o slot (ex.: ballbusting só em homem)', () => {
    const raw = card('{p1} dá um tapa {p2:saco_em}.', [[1, 2]]);
    raw.requires.roles = { '2': 'homem' };
    const info = cardInfo(raw);
    expect(compatibility.validateRoles(raw.requires.roles, info)).toEqual([]);
    expect(hasValidAssignment(raw, [person('homem', 'gay', 'A'), person('homem', 'gay', 'B')])).toBe(true);
    expect(hasValidAssignment(raw, [person('mulher', 'bixo', 'A'), person('mulher', 'bixo', 'B')])).toBe(false);
    const assignment = findAssignment(raw, [person('mulher', 'bixo', 'A'), person('homem', 'bixo', 'B')]);
    expect(assignment).not.toBeNull();
    expect(assignment[1].gender).toBe('homem');
    expect(compatibility.validateRoles({ '9': 'homem' }, info).length).toBeGreaterThan(0);
  });

  test('valida todas as formas de regra', () => {
    expect(validateContactRule([], cardInfo(card('{p1}', [])))).toEqual([]);
    expect(validateContactRule([[1, 2]], cardInfo(card('{p1} e {p2}', [[1, 2]])))).toEqual([]);
    expect(validateContactRule([{ anyOf: [[1, 2], [1, 3]] }], cardInfo(card('{p1} {p2} {p3}', [{ anyOf: [[1, 2], [1, 3]] }], 3)))).toEqual([]);
    expect(validateContactRule('all', cardInfo(card('{todos}', 'all')))).toEqual([]);
    expect(validateContactRule('spread2', cardInfo(card('{todos}', 'spread2')))).toEqual([]);
    expect(validateContactRule('ring', cardInfo(card('{todos}', 'ring')))).toEqual([]);
    expect(validateContactRule('anypair', cardInfo(card('{todos}', 'anypair')))).toEqual([]);
    expect(validateContactRule({ star: 1 }, cardInfo(card('{p1} e {todos}', { star: 1 }, 10)))).toEqual([]);
    expect(validateContactRule({ hubs: [1, 2] }, cardInfo(card('{p1} e {p2}', { hubs: [1, 2] }, 9)))).toEqual([]);
    expect(validateContactRule({ center: 1, minPartners: 2, restSpread: true }, cardInfo(card('{p1}', { center: 1, minPartners: 2, restSpread: true }, 5)))).toEqual([]);
    expect(validateContactRule([[1, 4]], cardInfo(card('{p1} {p2}', [[1, 4]]))).length).toBeGreaterThan(0);
  });

  test('par fixo e anyOf respeitam atração', () => {
    const heteroM = person('homem', 'hetero', 'HM');
    const heteroF = person('mulher', 'hetero', 'HF');
    const gayM = person('homem', 'gay', 'GM');

    const fixed = card('{p1} e {p2}', [[1, 2]]);
    expect(hasValidAssignment(fixed, [heteroM, heteroF])).toBe(true);
    expect(hasValidAssignment(fixed, [heteroM, gayM])).toBe(false);
    expect(hasValidAssignment(fixed, [heteroM, heteroF, gayM])).toBe(true);

    const orCard = card('{p1} {p2} {p3}', [{ anyOf: [[1, 2], [1, 3]] }], 3);
    const team = [heteroM, gayM, heteroF];
    expect(hasValidAssignment(orCard, team)).toBe(true);
    expect(hasValidAssignment(orCard, [heteroM, gayM, person('homem', 'hetero', 'HM2')])).toBe(false);
  });

  test('modos de grupo: all, anypair, spread, spread2, ring', () => {
    const straightM1 = person('homem', 'hetero', 'm1');
    const straightM2 = person('homem', 'hetero', 'm2');
    const straightF1 = person('mulher', 'hetero', 'f1');
    const straightF2 = person('mulher', 'hetero', 'f2');
    const biF = person('mulher', 'bixo', 'bf');

    const all = card('{todos}', 'all');
    expect(hasValidAssignment(all, [straightM1, straightF1])).toBe(true);
    expect(hasValidAssignment(all, [straightM1, straightM2])).toBe(false);
    expect(hasValidAssignment(all, [straightM1, straightF1, straightF2])).toBe(false); // mulheres hétero não se atraem
    expect(hasValidAssignment(all, [straightM1, biF])).toBe(true);

    const anypair = card('{todos}', 'anypair');
    expect(hasValidAssignment(anypair, [straightM1, straightM2, straightF1])).toBe(true);
    expect(hasValidAssignment(anypair, [straightM1, straightM2])).toBe(false);

    const spread = card('{todos}', 'spread');
    expect(hasValidAssignment(spread, [straightM1, straightF1, straightF2])).toBe(true);
    expect(hasValidAssignment(spread, [straightM1, straightM2])).toBe(false);

    const spread2 = card('{todos}', 'spread2');
    expect(hasValidAssignment(spread2, [straightM1, straightM2, straightF1, straightF2])).toBe(true);
    expect(hasValidAssignment(spread2, [straightM1, straightF1, straightF2])).toBe(false);
    expect(hasValidAssignment(spread2, [straightM1, biF, straightF1, straightF2])).toBe(false);

    const ring = card('{todos}', 'ring');
    expect(hasValidAssignment(ring, [straightM1, straightF1, straightM2, straightF2])).toBe(true);
    expect(hasValidAssignment(ring, [straightM1, straightM2, straightF1])).toBe(false);
  });

  test('regras dinâmicas: star, hubs, center, eachNeeds', () => {
    const hm = person('homem', 'hetero', 'hm');
    const hf = person('mulher', 'hetero', 'hf');
    const hf2 = person('mulher', 'hetero', 'hf2');
    const gm = person('homem', 'gay', 'gm');
    const bm = person('homem', 'bixo', 'bm');

    // star: p1 precisa ser compatível com todos os demais
    const star = card('Com {todos}, {p1} recebe beijos.', { star: 1 }, 3);
    expect(hasValidAssignment(star, [hm, hf, hf2])).toBe(true);
    expect(hasValidAssignment(star, [hm, hf, gm])).toBe(false);
    expect(findAssignment(star, [hf, hm, bm])).not.toBeNull();

    // hubs: p1 e p2 compatíveis entre si e com todos os demais
    const hubs = card('{p1} e {p2} no centro; {todos} participam.', { hubs: [1, 2] }, 3);
    expect(hasValidAssignment(hubs, [bm, person('mulher', 'bixo', 'bf'), person('mulher', 'bixo', 'bf2')])).toBe(true);
    expect(hasValidAssignment(hubs, [hm, hf, hf2])).toBe(false);
    expect(hasValidAssignment(hubs, [hm, hf, gm])).toBe(false);

    // center: p1 com pelo menos 2 parceiros compatíveis; restante espalhado
    const center = card('{p1} no centro; os demais se beijam.', { center: 1, minPartners: 2, restSpread: true, teamScope: true }, 4);
    expect(hasValidAssignment(center, [hm, hf, hf2, person('mulher', 'gay', 'gf')])).toBe(false); // gf isolada no resto
    expect(hasValidAssignment(center, [hm, hf, hf2, bm])).toBe(true);

    const each = card('{todos} recebem oral de três bocas.', { eachNeeds: 3 }, 4);
    expect(hasValidAssignment(each, [bm, person('mulher', 'bixo', 'bf'), person('mulher', 'bixo', 'bf2'), person('mulher', 'bixo', 'bf3')])).toBe(true);
    expect(hasValidAssignment(each, [hm, hf, hf2, person('homem', 'hetero', 'hm2')])).toBe(false);
  });

  test('atribuição devolve participantes distintos e válidos', () => {
    const team = [
      person('homem', 'hetero', 'A'),
      person('mulher', 'hetero', 'B'),
      person('homem', 'gay', 'C'),
      person('mulher', 'bixo', 'D')
    ];
    const c = card('{p1} {p2} {p3}', [[1, 2], [2, 3]], 3);
    const result = findAssignment(c, team);
    expect(result).not.toBeNull();
    expect(new Set(result).size).toBe(3);
    expect(evaluateRule([[1, 2], [2, 3]], result, team, cardInfo(c))).toBe(true);
  });
});

describe('dados YAML e build', () => {
  const categoriesYaml = Bun.YAML.parse(readFileSync('cards/categories.yml', 'utf8')) as any;
  const categories: any[] = categoriesYaml.categories;

  test('cada carta é um arquivo YAML e o build gera o array completo (inclui ballbusting)', () => {
    const generated = readFileSync('data/challenges.generated.js', 'utf8');
    const ctx: any = { window: {} };
    ctx.window = ctx;
    vm.createContext(ctx);
    vm.runInContext(generated, ctx);
    const data = ctx.window.challenges;

    expect(categories.length).toBe(9);
    expect(data.length).toBe(categories.length);

    const ids = new Set<string>();
    let total = 0;
    const expectedTotal = categories.reduce((sum: number, cat: any) => (
      sum + readdirSync(join('cards', cat.slug)).filter(f => f.endsWith('.yml')).length
    ), 0);
    categories.forEach((cat: any, ci: number) => {
      expect(data[ci].name).toBe(cat.name);
      const files = readdirSync(join('cards', cat.slug)).filter(f => f.endsWith('.yml')).sort();
      expect(data[ci].cards.length).toBe(files.length);
      expect(files.length).toBeGreaterThan(0);
      files.forEach((file: string, idx: number) => {
        expect(file).toBe(`${String(idx + 1).padStart(3, '0')}.yml`);
        const yamlCard = Bun.YAML.parse(readFileSync(join('cards', cat.slug, file), 'utf8')) as any;
        expect(ids.has(yamlCard.id)).toBe(false);
        ids.add(yamlCard.id);
        const builtCard = data[ci].cards[idx];
        expect(builtCard.id).toBe(yamlCard.id);
        expect(builtCard.text).toBe(yamlCard.text);
        expect(builtCard.requires.minPlayers).toBe(yamlCard.minPlayers);
        expect(builtCard.requires.contact).toEqual(yamlCard.contact);

        const info = cardInfo(builtCard);
        expect(info.placeholderCount).toBeLessThanOrEqual(yamlCard.minPlayers);
        expect(validateContactRule(yamlCard.contact, info)).toEqual([]);
        expect(yamlCard.minPlayers).toBeGreaterThanOrEqual(2);
        expect(yamlCard.minPlayers).toBeLessThanOrEqual(10);
        total++;
      });
    });
    expect(total).toBe(expectedTotal);
    const modifiers = ctx.window.roundModifiers;
    expect(Array.isArray(modifiers)).toBe(true);
    expect(modifiers.length).toBeGreaterThanOrEqual(2);
    expect(new Set(modifiers.map((m: any) => m.id)).size).toBe(modifiers.length);

    const allGenerated = data.flatMap((cat: any) => cat.cards);
    // Imersão: nenhuma carta começa com tag de sistema (ex.: [1 jogador])
    const bracketTags = allGenerated.filter((c: any) => /^\s*\[[^\]]+\]/.test(c.text));
    expect(bracketTags.length).toBe(0);
    const secretCards = allGenerated.filter((c: any) => c.requires && c.requires.secret);
    expect(secretCards.length).toBeGreaterThanOrEqual(10);
    for (const raw of secretCards) {
      const info = cardInfo(raw);
      expect(Number.isInteger(raw.requires.secret)).toBe(true);
      expect(raw.requires.secret).toBeGreaterThanOrEqual(1);
      expect(raw.requires.secret).toBeLessThanOrEqual(info.placeholderCount);
    }

    const fetiches = data.find((cat: any) => cat.name === 'Fetiches 18+');
    const ballbusting = fetiches.cards.filter((c: any) => /ballbusting|saco/i.test(c.text));
    expect(ballbusting.length).toBeGreaterThanOrEqual(25);
    for (const raw of ballbusting) {
      const info = cardInfo(raw);
      for (const m of raw.text.matchAll(/\{p(\d+):saco_(?:em|de)\}/g)) {
        expect(info.roles[m[1]]).toBe('homem');
      }
    }
  });

  test('todas as cartas usam placeholders contíguos a partir de p1', () => {
    const ctx: any = { window: {} };
    ctx.window = ctx;
    vm.createContext(ctx);
    vm.runInContext(readFileSync('data/challenges.generated.js', 'utf8'), ctx);
    const allCards = ctx.window.challenges.flatMap((c: any) => c.cards);
    for (const raw of allCards) {
      const refs = getPlaceholders(raw.text);
      refs.forEach((n: number, idx: number) => {
        expect(n).toBe(idx + 1);
      });
      const max = refs.length ? Math.max(...refs) : 0;
      if (max > 0) expect(raw.requires.minPlayers).toBeGreaterThanOrEqual(max);
    }
  });
});
