// ===== STORAGE HELPERS =====

const S_KEY_PLAYERS = 'cardgame_players';
const S_KEY_RELATIONSHIPS = 'cardgame_relationships';
const S_KEY_GAMESTATE = 'cardgame_gamestate';
const S_KEY_HISTORY = 'cardgame_history';

const REL_TYPES = {
  namoro: '💞 namoro',
  casado: '💍 casado',
  amizade: '🤝 amizade'
};
// Exposto para que app.js também consiga usar os rótulos.
window.REL_TYPES = REL_TYPES;

/** Escrita tolerante a falhas (modo privado, file://, cota cheia): o jogo segue em memória. */
function safeStorageSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

function savePlayers(players) { safeStorageSet(S_KEY_PLAYERS, players); }
function loadPlayers() { try { return JSON.parse(localStorage.getItem(S_KEY_PLAYERS)) || []; } catch { return []; } }

function saveGameState(state) { safeStorageSet(S_KEY_GAMESTATE, state); }
function loadGameState() { try { return JSON.parse(localStorage.getItem(S_KEY_GAMESTATE)) || {}; } catch { return {}; } }

function loadChallenges() {
  try { return window.challenges || []; } catch { return []; }
}

/** Histórico por categoria dos últimos cartas sorteados (evita repetição). */
function loadHistory() {
  try {
    const data = JSON.parse(localStorage.getItem(S_KEY_HISTORY));
    return data && typeof data === 'object' ? data : {};
  } catch { return {}; }
}

function saveHistory(history) {
  safeStorageSet(S_KEY_HISTORY, history);
}

function recordCardDrawn(categoryIndex, cardIndex) {
  const history = loadHistory();
  const key = String(categoryIndex);
  const list = Array.isArray(history[key]) ? history[key] : [];
  history[key] = [...list.filter(i => i !== cardIndex), cardIndex].slice(-12);
  saveHistory(history);
}

/**
 * Relações são vínculos únicos guardados uma vez só: { id, a, b, type, external }.
 * Quando `external` é false, o vínculo aparece automaticamente para os dois jogadores.
 * O formato antigo ({ from, to, type }) é convertido na leitura.
 */
function loadRelationships() {
  let raw;
  try { raw = JSON.parse(localStorage.getItem(S_KEY_RELATIONSHIPS)) || []; } catch { raw = []; }
  if (!Array.isArray(raw)) return [];

  return raw.map((r, i) => {
    const fallbackId = Date.now() + i;
    if (r && r.a && r.b) {
      const safeId = Number(r.id);
      return {
        id: Number.isFinite(safeId) ? safeId : fallbackId,
        a: String(r.a),
        b: String(r.b),
        type: Object.prototype.hasOwnProperty.call(REL_TYPES, r.type) ? r.type : 'amizade',
        external: !!r.external
      };
    }
    // Migração do formato antigo
    if (r && r.from && r.to) {
      return { id: fallbackId, a: String(r.from), b: String(r.to), type: 'amizade', external: false };
    }
    return null;
  }).filter(Boolean);
}

function saveRelationships(rels) {
  safeStorageSet(S_KEY_RELATIONSHIPS, rels);
}

/** Vínculos que aparecem para um jogador (inclusive os criados pelo outro lado). */
function relationshipsFor(name) {
  return loadRelationships().filter(r => r.a === name || (!r.external && r.b === name));
}

/** A outra ponta do vínculo, do ponto de vista de `name`. */
function otherPerson(rel, name) {
  return rel.a === name ? rel.b : rel.a;
}

/** Cria um vínculo. Duplicatas do mesmo par/tipo são ignoradas. */
function addRelationship(a, b, type, external) {
  if (!a || !b) return loadRelationships();
  if (!Object.prototype.hasOwnProperty.call(REL_TYPES, type)) type = 'amizade';
  if (!external && a === b) return loadRelationships();

  const rels = loadRelationships();
  const duplicated = rels.some(r => r.type === type && (
    external
      ? r.a === a && r.b === b && r.external
      : !r.external && ((r.a === a && r.b === b) || (r.a === b && r.b === a))
  ));
  if (duplicated) return rels;

  rels.push({
    id: Date.now() + Math.floor(Math.random() * 1000),
    a,
    b,
    type,
    external: !!external
  });
  saveRelationships(rels);
  return rels;
}

function removeRelationship(id) {
  saveRelationships(loadRelationships().filter(r => r.id !== id));
}

/** Vínculo entre dois jogadores cadastrados (usado para personalizar as cartas). */
function relationshipBetween(a, b) {
  return loadRelationships().find(r => !r.external && (
    (r.a === a && r.b === b) || (r.a === b && r.b === a)
  ));
}

/** Substitui {p1}..{p4} e {todos} pelos nomes reais dos jogadores. */
function substituteChallenge(template, participants, allNames) {
  let text = String(template);

  (participants || []).forEach((person, i) => {
    const fallback = `Jogador ${i + 1}`;
    text = text.split(`{p${i + 1}}`).join(person && person.name ? person.name : fallback);
  });

  if (text.includes('{todos}')) {
    const names = (allNames && allNames.length ? allNames : (participants || []).map(p => p && p.name))
      .filter(Boolean);
    text = text.split('{todos}').join(names.join(', '));
  }

  return text;
}

/** Escapa caracteres especiais antes de inserir textos no HTML. */
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}
