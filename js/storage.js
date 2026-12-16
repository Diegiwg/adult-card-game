// ===== STORAGE HELPERS =====

const S_KEY_PLAYERS = 'cardgame_players';
const S_KEY_GAMESTATE = 'cardgame_gamestate';
const S_KEY_HISTORY = 'cardgame_history';

/** Escrita tolerante a falhas (modo privado, file://, cota cheia): o jogo segue em memória. */
function safeStorageSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

/** Remove a chave antiga do sistema de relações, que não é mais usado. */
function cleanupLegacyRelationships() {
  try { localStorage.removeItem('cardgame_relationships'); } catch { /* segue o jogo */ }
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
