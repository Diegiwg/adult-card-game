// ===== STORAGE HELPERS =====

const S_KEY_PLAYERS = 'cardgame_players';
const S_KEY_GAMESTATE = 'cardgame_gamestate';
const S_KEY_HISTORY = 'cardgame_history';
const S_KEY_SETTINGS = 'cardgame_settings';

const DEFAULT_SETTINGS = {
  sounds: true,
  adults: true,
  powers: true,
  roundRules: true,
  pinEnabled: false,
  pinHash: null
};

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

/** Configurações locais (sons, desafios adultos e PIN). */
function loadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(S_KEY_SETTINGS));
    return { ...DEFAULT_SETTINGS, ...(raw && typeof raw === 'object' ? raw : {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  const merged = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  safeStorageSet(S_KEY_SETTINGS, merged);
  return merged;
}

/** Hash simples só para não deixar o PIN em texto puro no localStorage. */
function hashPin(pin) {
  const value = String(pin || '');
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** Confere o PIN digitado contra o hash salvo e o estado ativado. */
function verifyPin(pin) {
  const settings = loadSettings();
  return !!(settings.pinEnabled && settings.pinHash && settings.pinHash === hashPin(pin));
}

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

/** Tokens de texto adaptados ao gênero cadastrado da pessoa. */
function anatomicalTokens(person, index) {
  const gender = person && person.gender;
  const name = person && person.name ? person.name : `Jogador ${index + 1}`;
  const male = gender === 'homem';
  const female = gender === 'mulher';
  const agree = (masculine, feminine) => (male ? masculine : female ? feminine : `${masculine}(a)`);

  return {
    orgao: male ? 'pau' : female ? 'buceta' : 'pau ou buceta',
    orgao_de: male ? `o pau de ${name}` : female ? `a buceta de ${name}` : `o pau ou a buceta de ${name}`,
    orgao_em: male ? `no pau de ${name}` : female ? `na buceta de ${name}` : `no pau ou na buceta de ${name}`,
    orgao_do: male ? `do pau de ${name}` : female ? `da buceta de ${name}` : `do pau ou da buceta de ${name}`,
    peito: male ? 'o peito' : female ? 'os seios' : 'os seios ou o peito',
    peito_de: male ? `o peito de ${name}` : female ? `os seios de ${name}` : `os seios ou o peito de ${name}`,
    sensivel_de: male ? `a glande de ${name}` : female ? `o clitóris de ${name}` : `o clitóris ou a glande de ${name}`,
    senta_em: male ? `no pau de ${name}` : female ? `na cara de ${name}` : `no pau ou na cara de ${name}`,
    lingua_dedos: male
      ? `língua no pau e dedos no cu de ${name}`
      : female
        ? `língua na buceta e dedos no cu ou na buceta de ${name}`
        : `língua no pau ou na buceta e dedos no cu ou na buceta de ${name}`,
    receber: male ? 'o cu' : female ? 'a buceta ou o cu' : 'o cu ou a buceta',
    exibido: agree('exibido', 'exibida'),
    nu: agree('nu', 'nua'),
    o_a: agree('o', 'a'),
    provocado: agree('provocado', 'provocada'),
    encostado: agree('encostado', 'encostada'),
    sentado: agree('sentado', 'sentada'),
    beijado: agree('beijado', 'beijada'),
    chupado: agree('chupado', 'chupada'),
    saco: male ? 'saco' : female ? 'clitóris' : 'saco ou clitóris',
    saco_de: male ? `o saco de ${name}` : female ? `o clitóris de ${name}` : `o saco ou o clitóris de ${name}`,
    saco_em: male ? `no saco de ${name}` : female ? `no clitóris de ${name}` : `no saco ou no clitóris de ${name}`
  };
}

/** Substitui {p1}..{p10}, {todos} e tokens de anatomia pelos dados reais. */
function substituteChallenge(template, participants, allNames) {
  let text = String(template);

  (participants || []).forEach((person, i) => {
    const fallback = `Jogador ${i + 1}`;
    const name = person && person.name ? person.name : fallback;
    text = text.split(`{p${i + 1}}`).join(name);

    const tokens = anatomicalTokens(person, i);
    Object.entries(tokens).forEach(([key, value]) => {
      text = text.split(`{p${i + 1}:${key}}`).join(value);
    });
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
