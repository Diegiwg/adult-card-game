import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { readFileSync } from 'node:fs';
import compatibility from '../js/compatibility.js';

const { evaluateRule, cardInfo } = compatibility as any;

function tick(ms = 0) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

let window: any;
let document: any;

function getPlayers() {
  return JSON.parse(window.localStorage.getItem('cardgame_players') || '[]');
}

function getState() {
  return JSON.parse(window.localStorage.getItem('cardgame_gamestate') || '{}');
}

describe('integração: app estático com happy-dom', () => {
  beforeAll(() => {
    window = new Window({ url: 'http://localhost/' });
    document = window.document;
    const html = readFileSync('index.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
    document.write(html);
    const scripts = [
      'js/storage.js',
      'js/compatibility.js',
      'data/challenges.generated.js',
      'js/modal.js',
      'js/sounds.js',
      'js/app.js',
      'js/pwa.js'
    ].map(f => readFileSync(f, 'utf8')).join('\n');
    window.eval(scripts);
    document.dispatchEvent(new window.Event('DOMContentLoaded'));
  });

  afterAll(async () => {
    await window.happyDOM.close();
  });

  test('cadastro, gênero e orientação alimentam o motor de compatibilidade', async () => {
    expect(await window.addPlayer('João', 'homem', 'hetero')).toBe(true);
    expect(await window.addPlayer('Pedro', 'homem', 'hetero')).toBe(true);
    expect(document.getElementById('player-count-display').textContent).toBe('2/10 jogadores');

    const picantesIndex = 5;
    const twoMenEligible = window.getEligibleCards(picantesIndex).map((e: any) => e.index);
    // carta 1 (índice 1): sussurra no ouvido de p2 (contato p1-p2) — deve estar bloqueada entre dois homens hétero
    expect(twoMenEligible).not.toContain(1);
    // carta 2 (índice 2): ação solo de p1 — deve continuar liberada
    expect(twoMenEligible).toContain(2);

    expect(await window.addPlayer('Maria', 'mulher', 'hetero')).toBe(true);
    expect(await window.addPlayer('Ana', 'mulher', 'hetero')).toBe(true);
    expect(document.getElementById('player-count-display').textContent).toBe('4/10 jogadores');

    const mixedEligible = window.getEligibleCards(picantesIndex).map((e: any) => e.index);
    expect(mixedEligible).toContain(1);
  });

  test('modal próprio substitui confirm/alert e inicia jogo adulto sem erros', async () => {
    window.showScreen('categories');
    const start = window.startGameCategories([5]);
    await tick();
    const modal = document.getElementById('modal-root');
    expect(modal.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('modal-title').textContent).toBe('Desafios 18+');
    expect(document.getElementById('modal-confirm').textContent).toBe('Tô de boa, bora!');

    // Cancelar não inicia o jogo
    document.getElementById('modal-cancel').click();
    await start;
    expect(document.querySelector('.screen.active').id).toBe('screen-categories');

    const start2 = window.startGameCategories([5]);
    await tick();
    document.getElementById('modal-confirm').click();
    await start2;
    await tick();
    expect(document.querySelector('.screen.active').id).toBe('screen-game');
    expect(modal.classList.contains('hidden')).toBe(true);

    const deck = getState().deck;
    expect(deck.length).toBeGreaterThan(5);

    const storedPlayers = getPlayers();
    const byName = new Map(storedPlayers.map((p: any) => [p.name, p]));
    const firstCards = deck.filter((c: any) => c.category === 5).slice(0, 30);
    const distinctPairs = new Set<string>();
    for (const entry of firstCards) {
      if (entry.participants.length === 2) {
        distinctPairs.add([...entry.participants].sort().join('|'));
      }
      const raw = window.challenges[entry.category].cards[entry.index];
      const participants = entry.participants.map((n: string) => byName.get(n));
      const info = cardInfo(raw);
      expect(evaluateRule(info.contact, participants, storedPlayers, info)).toBe(true);
    }
    // PRNG corrigido: cartas de 2 pessoas não ficam presas sempre ao mesmo par
    expect(distinctPairs.size).toBeGreaterThan(1);
  });

  test('placar soma +1 ao fazer, -1 ao passar e zera sequência; fim de jogo tem resumo', async () => {
    const deck = getState().deck;
    // garante que a primeira carta está revelada e os botões visíveis
    await tick(600);
    expect(document.getElementById('score-display').textContent).toBe('⭐ 0 pts');

    document.getElementById('btn-next-card').click(); // +1
    await tick();
    expect(getState().score).toBe(1);
    expect(getState().streak).toBe(1);
    expect(document.getElementById('score-display').textContent).toBe('⭐ 1 pt');
    expect(document.getElementById('streak-display').textContent).toBe('🔥 1 seq');

    await tick(600);
    document.getElementById('btn-skip-card').click(); // -1 e zera sequência
    await tick();
    expect(getState().score).toBe(0);
    expect(getState().skipped).toBe(1);
    expect(getState().streak).toBe(0);
    expect(document.getElementById('score-display').textContent).toBe('⭐ 0 pts');

    // avança até o fim do baralho (revela manualmente para não esperar timers)
    for (let i = 0; i < deck.length + 10; i++) {
      if (document.querySelector('.screen.active')?.id === 'screen-result') break;
      const cards = document.querySelectorAll('.card');
      if (cards.length) cards[cards.length - 1].click();
      await tick(0);
      if (document.querySelector('.screen.active')?.id === 'screen-result') break;
      const next = document.getElementById('btn-next-card');
      const skip = document.getElementById('btn-skip-card');
      if (!next.classList.contains('hidden')) next.click();
      else if (!skip.classList.contains('hidden')) skip.click();
      await tick(0);
    }
    await tick(20);
    expect(document.querySelector('.screen.active').id).toBe('screen-result');
    expect(document.getElementById('result-score').textContent).toMatch(/^Placar final: -?\d+ pontos?$/);
    expect(document.getElementById('result-breakdown').textContent).toMatch(/feitas? · \d+ passadas? · melhor sequência: \d+/);
    expect(document.getElementById('result-rank').textContent.length).toBeGreaterThan(0);
  });

  test('carta tem tema da categoria e substituição anatômica respeita gênero cadastrado', () => {
    const deck = getState().deck;
    const sample = deck.find((c: any) => c.category === 5);
    const cardEl = window.createCardElement(sample, 1);
    expect(cardEl.className).toContain('card-theme-spicy');

    const maria = getPlayers().find((p: any) => p.name === 'Maria');
    const beto = { name: 'Beto', gender: 'homem', orientation: 'hetero' };
    const textPT = window.substituteChallenge(
      '{p1} deve usar a língua e os dedos em {p2}: {p2:lingua_dedos}.',
      [maria, beto],
      ['Maria', 'Beto']
    );
    expect(textPT).toContain('língua no pau e dedos no cu de Beto');
    const textFF = window.substituteChallenge(
      '{p1} deve usar a língua e os dedos em {p2}: {p2:lingua_dedos}.',
      [maria, { name: 'Ana', gender: 'mulher', orientation: 'hetero' }],
      ['Maria', 'Ana']
    );
    expect(textFF).toContain('língua na buceta e dedos no cu ou na buceta de Ana');

    const ballPT = window.substituteChallenge(
      '{p1} propõe um round de ballbusting leve: dá um tapa {p2:saco_em}.',
      [maria, beto],
      ['Maria', 'Beto']
    );
    expect(ballPT).toContain('ballbusting');
    expect(ballPT).toContain('no saco de Beto');
    const ballFF = window.substituteChallenge(
      '{p1} propõe um round de ballbusting leve: dá um tapa {p2:saco_em}.',
      [maria, { name: 'Ana', gender: 'mulher', orientation: 'hetero' }],
      ['Maria', 'Ana']
    );
    expect(ballFF).toContain('no clitóris de Ana');

    const ballCard = window.challenges.flatMap((c: any) => c.cards).find((c: any) => c.id === 'fetiches-086');
    const stored = getPlayers();
    const assignment = window.GameCompatibility.findAssignment(ballCard, stored);
    expect(assignment).not.toBeNull();
    expect(assignment[1].gender).toBe('homem');
    const rendered = window.substituteChallenge(ballCard.text, assignment, stored.map((p: any) => p.name));
    expect(rendered).not.toContain('{');
    expect(rendered).toContain('no saco de');
  });

  test('configurações locais: sons, desafios adultos e PIN de abertura', async () => {
    document.getElementById('btn-nav-settings').click();
    expect(document.querySelector('.screen.active').id).toBe('screen-settings');

    const defaults = window.loadSettings();
    expect(defaults.sounds).toBe(true);
    expect(defaults.adults).toBe(true);
    expect(defaults.pinEnabled).toBe(false);

    document.getElementById('btn-toggle-sounds').click();
    expect(window.loadSettings().sounds).toBe(false);
    expect(document.getElementById('btn-toggle-sounds').textContent).toBe('Desligado');
    expect(() => window.GameSounds.play('reveal')).not.toThrow();
    document.getElementById('btn-toggle-sounds').click();
    expect(window.loadSettings().sounds).toBe(true);
    expect(document.getElementById('btn-toggle-sounds').textContent).toBe('Ligado');

    document.getElementById('btn-toggle-adult').click();
    expect(window.loadSettings().adults).toBe(false);
    expect(window.availableCategoryIndices().every((i: number) => !window.challenges[i].consent)).toBe(true);
    expect(document.getElementById('categories-adult-group').classList.contains('hidden')).toBe(true);
    document.getElementById('btn-toggle-adult').click();
    expect(window.loadSettings().adults).toBe(true);
    expect(document.getElementById('categories-adult-group').classList.contains('hidden')).toBe(false);

    const pinInput = document.getElementById('input-pin');
    pinInput.value = '2468';
    document.getElementById('btn-save-pin').click();
    await tick(10);
    expect(window.loadSettings().pinEnabled).toBe(true);
    expect(window.verifyPin('2468')).toBe(true);
    expect(window.verifyPin('0000')).toBe(false);
    expect(document.getElementById('pin-status').textContent).toContain('ativado');

    window.showPinLock();
    const pinLock = document.getElementById('pin-lock');
    expect(pinLock.classList.contains('hidden')).toBe(false);
    const unlockInput = document.getElementById('pin-unlock-input');
    unlockInput.value = '0000';
    document.getElementById('btn-pin-unlock').click();
    expect(pinLock.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('pin-lock-error').textContent).toContain('incorreto');
    unlockInput.value = '2468';
    document.getElementById('btn-pin-unlock').click();
    expect(pinLock.classList.contains('hidden')).toBe(true);
    expect(document.body.classList.contains('pin-locked')).toBe(false);

    document.getElementById('btn-remove-pin').click();
    await tick(10);
    expect(document.getElementById('modal-root').classList.contains('hidden')).toBe(false);
    document.getElementById('modal-confirm').click();
    await tick(10);
    expect(window.loadSettings().pinEnabled).toBe(false);
    expect(window.loadSettings().pinHash).toBeNull();

    document.getElementById('btn-settings-back').click();
    expect(document.querySelector('.screen.active').id).not.toBe('screen-settings');
  });
});
