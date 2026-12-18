// ===== ESTADO GLOBAL =====
let players = loadPlayers();
const CHALLENGES_DATA = loadChallenges();
const Compat = window.GameCompatibility;
const MAX_CARDS_ON_STACK = 5;
const MAX_PLAYERS = 10;
const ROUND_LENGTH_OPTIONS = [10, 20, 30, 0];

// Paleta "Doce Ameixa" (cores claras, contraste AA com tinta escura).
const CATEGORY_COLORS = ['#A7C7E7', '#F4A6B8', '#A9C484', '#D3CDD1', '#FCDFE1', '#D9B8E8', '#B8D8D8', '#F2C9A0', '#E7A9C4'];
const CATEGORY_ICONS = ['🛡️', '💖', '🧭', '💌', '⭐'];
const CATEGORY_THEMES = {
  'Cavaleiros': { key: 'knights', emoji: '🛡️' },
  'Damas': { key: 'dames', emoji: '💖' },
  'Aventureiros': { key: 'adventure', emoji: '🧭' },
  'Românticos': { key: 'romance', emoji: '💌' },
  'Desafiadores': { key: 'challenge', emoji: '⭐' },
  'Picantes 18+': { key: 'spicy', emoji: '🔞' },
  'Fetiches 18+': { key: 'fetish', emoji: '⛓️' },
  'Explícitos 18+': { key: 'explicit', emoji: '🔥' },
  'Grupal & Sem Limites 18+': { key: 'group', emoji: '💥' }
};

const ROUND_MODIFIER_BLOCK = 5;
const TABLE_PRENDAS = [
  'Prenda da mesa: todo mundo faz uma pose de estátua dramática por 10 segundos.',
  'Prenda da mesa: cada pessoa elogia dramaticamente a pessoa à esquerda.',
  'Prenda da mesa: a mesa inteira dança 15 segundos sem música.',
  'Prenda da mesa: cada pessoa conta uma piada ruim e o grupo aplaude.',
  'Prenda da mesa: todos falam como locutor de novela até a próxima carta.'
];

let currentCardIndex = -1;
let selectedCategories = new Set();
let selectedRoundLength = 20;
let screenBeforeSettings = 'register';
let activeSecret = null;
let secretPreviousFocus = null;
let powerBarVisible = false;
let powerSheetOpen = false;
let powerPreviousFocus = null;
let lastShownRuleId = null;

/** Configurações locais: desafios adultos habilitados? */
function adultsEnabled() {
  return loadSettings().adults !== false;
}

/** Toca um efeito sonoro se o módulo existir e os sons estiverem ligados. */
function playGameSound(name) {
  if (window.GameSounds) window.GameSounds.play(name);
}

function powersEnabled() {
  return loadSettings().powers !== false;
}

function roundRulesEnabled() {
  return loadSettings().roundRules !== false;
}

function getRoundModifiers() {
  return Array.isArray(window.roundModifiers) ? window.roundModifiers : [];
}

function hashModifierBlock(seed, block) {
  let h = ((Number(seed) || 0) ^ Math.imul(block + 1, 0x9E3779B1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B);
  h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Índice determinístico do modificador por bloco (sem repetir o bloco anterior). */
function roundModifierIndexForBlock(seed, block, count) {
  if (count <= 0) return -1;
  let idx = 0;
  let prev = -1;
  for (let b = 0; b <= block; b++) {
    idx = hashModifierBlock(seed, b) % count;
    if (b > 0 && idx === prev) idx = (idx + 1) % count;
    prev = idx;
  }
  return idx;
}

function roundModifierForCard(seed, cardIndex) {
  const mods = getRoundModifiers();
  if (!roundRulesEnabled() || !mods.length || cardIndex < 0) return null;
  const block = Math.floor(cardIndex / ROUND_MODIFIER_BLOCK);
  return mods[roundModifierIndexForBlock(seed, block, mods.length)];
}

function renderRoundRule(gs = loadGameState()) {
  const el = document.getElementById('round-rule');
  if (!el) return;
  const rule = roundModifierForCard(gs.seed, currentCardIndex);
  if (!rule) {
    el.classList.add('hidden');
    el.classList.remove('is-open');
    el.setAttribute('aria-expanded', 'false');
    lastShownRuleId = null;
    return;
  }
  const block = Math.floor(currentCardIndex / ROUND_MODIFIER_BLOCK);
  const deckLen = Array.isArray(gs.deck) ? gs.deck.length : Infinity;
  const blockEnd = Math.min(deckLen, (block + 1) * ROUND_MODIFIER_BLOCK);
  const left = Math.max(1, blockEnd - currentCardIndex);
  const titleEl = document.getElementById('round-rule-title');
  const descEl = document.getElementById('round-rule-desc');
  const leftEl = document.getElementById('round-rule-left');
  if (titleEl) titleEl.textContent = `⚡ ${rule.emoji} ${rule.title}`;
  if (descEl) descEl.textContent = rule.description;
  if (leftEl) leftEl.textContent = `${left} carta${left === 1 ? '' : 's'}`;
  el.classList.remove('hidden');
  el.setAttribute('aria-expanded', String(el.classList.contains('is-open')));
  if (lastShownRuleId !== null && lastShownRuleId !== rule.id) playGameSound('toggle');
  lastShownRuleId = rule.id;
}

function toggleRoundRuleOpen() {
  const el = document.getElementById('round-rule');
  if (!el || el.classList.contains('hidden')) return;
  const open = !el.classList.contains('is-open');
  el.classList.toggle('is-open', open);
  el.setAttribute('aria-expanded', String(open));
}

function closeGameMenu() {
  const menu = document.getElementById('game-menu');
  const btn = document.getElementById('btn-game-menu');
  if (menu) menu.classList.add('hidden');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function toggleGameMenu() {
  const menu = document.getElementById('game-menu');
  const btn = document.getElementById('btn-game-menu');
  if (!menu || !btn) return;
  const open = menu.classList.contains('hidden');
  menu.classList.toggle('hidden', !open);
  btn.setAttribute('aria-expanded', String(open));
}

function updateResumeBanner() {
  const gs = loadGameState();
  const active = Array.isArray(gs.activeCategories)
    ? gs.activeCategories.filter(idx => CHALLENGES_DATA[idx])
    : [];
  const deck = Array.isArray(gs.deck) ? gs.deck : [];
  const round = Number(gs.round) || 0;
  const resumable = active.length > 0 && !gs.finished && deck.length > 0 && round >= 1 && round <= deck.length;
  ['btn-resume-game', 'btn-resume-game-register'].forEach(id => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.classList.toggle('hidden', !resumable);
    if (resumable) btn.textContent = `▶ Continuar partida (carta ${round})`;
  });
}

function markTopCardPast() {
  const stack = document.getElementById('card-stack-container');
  if (!stack || !stack.children.length) return;
  stack.children[stack.children.length - 1].classList.add('is-past');
}

/** Mostra uma tela, escondendo todas as outras. */
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById(`screen-${name}`);
  if (target) target.classList.add('active');
  document.body.classList.toggle('in-game', name === 'game');
  closeGameMenu();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

/** Renderiza a lista de jogadores e o contador do topo. */
function renderRegistration() {
  const list = document.getElementById('players-list');
  if (!list) return;

  if (players.length === 0) {
    list.innerHTML = '<li class="player-item player-empty">(ninguém na mesa ainda)</li>';
  } else {
    list.innerHTML = players.map((p, idx) => `
      <li class="player-item">
        <span class="player-name">${escapeHtml(p.name)}</span>
        <span class="player-meta">${p.gender ? escapeHtml(p.gender) : '—'} · ${p.orientation ? escapeHtml(p.orientation) : '—'}</span>
        <button class="icon-btn" aria-label="Tirar ${escapeHtml(p.name)} da mesa" onclick="removePlayer(${idx})">✕</button>
      </li>
    `).join('');
  }

  document.getElementById('player-count-display').textContent =
    `${players.length}/${MAX_PLAYERS} na mesa`;

  const goBtn = document.getElementById('btn-go-categories');
  const hint = document.getElementById('register-hint');
  const locked = players.length < 2;
  const hintText = locked
    ? players.length === 0
      ? 'Chame pelo menos 2 pessoas para a mesa.'
      : 'Falta 1 pessoa: a mesa precisa de pelo menos 2 para começar.'
    : `Mesa pronta com ${players.length} pessoa${players.length === 1 ? '' : 's'}! Toque para escolher as categorias.`;

  if (goBtn) {
    goBtn.disabled = locked;
    goBtn.title = locked ? hintText : 'Escolher categorias';
  }
  if (hint) {
    hint.textContent = hintText;
    hint.classList.toggle('is-warning', locked);
    hint.classList.toggle('is-ready', !locked);
  }
  updateResumeBanner();
}

/** Remove um jogador do jogo. */
async function removePlayer(idx) {
  const p = players[idx];
  if (!p) return;
  const ok = await uiConfirm(
    'Tirar da mesa?',
    `${p.name} sai da mesa e não aparece mais nas cartas.`,
    { confirmText: 'Tirar', cancelText: 'Deixar' }
  );
  if (!ok) return;

  const removeIdx = players.indexOf(p);
  if (removeIdx === -1) return;
  players.splice(removeIdx, 1);
  savePlayers(players);
  renderRegistration();
  renderCategories();
}

/** Adiciona um novo jogador. */
async function addPlayer(name, gender, orientation) {
  if (!name.trim()) {
    await uiAlert('Faltou o nome', 'Digite um nome para chamar a pessoa pra mesa.', 'Beleza');
    return false;
  }
  if (players.length >= MAX_PLAYERS) {
    await uiAlert(
      'Mesa cheia',
      `A mesa suporta no máximo ${MAX_PLAYERS} pessoas para caberem todas as combinações.`,
      'Entendi'
    );
    return false;
  }
  players.push({ id: Date.now(), name: name.trim(), gender, orientation });
  savePlayers(players);
  renderRegistration();
  return true;
}

/** Entra na tela de categorias. */
async function startGame() {
  if (players.length < 2) {
    await uiAlert('Bora completar a mesa?', 'Chame pelo menos 2 pessoas para começar.', 'Ok');
    return;
  }
  renderCategories();
  showScreen('categories');
}

/** Menor quantidade de jogadores exigida por alguma carta da categoria. */
function categoryMinPlayers(cat) {
  const declared = cat && cat.minPlayers ? cat.minPlayers : 2;
  const cards = Array.isArray(cat && cat.cards) ? cat.cards : [];
  if (!cards.length) return declared;
  const cardMinimums = cards.map(card => {
    if (!card || typeof card !== 'object') return 2;
    const req = card.requires || {};
    return Math.max(2, req.minPlayers || 2);
  });
  return Math.max(declared, Math.min(...cardMinimums));
}

/** Categorias que podem ser jogadas com os jogadores atuais. */
function availableCategoryIndices() {
  return CHALLENGES_DATA.map((cat, idx) => idx).filter(idx => {
    const cat = CHALLENGES_DATA[idx];
    if (cat.consent && !adultsEnabled()) return false;
    const min = categoryMinPlayers(cat);
    return players.length >= min && getEligibleCards(idx).length > 0;
  });
}

/** Alterna a seleção de uma categoria (para escolher uma, várias ou todas). */
function toggleCategory(idx) {
  if (!availableCategoryIndices().includes(idx)) return;
  if (selectedCategories.has(idx)) selectedCategories.delete(idx);
  else selectedCategories.add(idx);
  renderCategories();
}

/** Seleciona todas as categorias disponíveis ou limpa a seleção. */
function toggleAllCategories() {
  const available = availableCategoryIndices();
  const allSelected = available.length > 0 && available.every(idx => selectedCategories.has(idx));
  selectedCategories = allSelected ? new Set() : new Set(available);
  renderCategories();
}

/** Atualiza os botões de ação e a explicação da tela de categorias. */
function updateCategoryControls() {
  const playBtn = document.getElementById('btn-play-selected');
  const hint = document.getElementById('categories-hint');
  const available = availableCategoryIndices();
  const selected = [...selectedCategories].filter(idx => CHALLENGES_DATA[idx]);

  let hintText = '';
  if (selected.length === 0) {
    hintText = available.length === 0
      ? `Nenhum baralho disponível com ${players.length} pessoa${players.length === 1 ? '' : 's'} na mesa. Chame mais gente para liberar.`
      : 'Escolha pelo menos uma categoria acima para liberar o botão de jogar.';
  } else {
    hintText = selected.length === 1
      ? '1 categoria selecionada — pronto para jogar!'
      : `${selected.length} categorias selecionadas — pronto para jogar!`;
  }

  if (playBtn) {
    playBtn.disabled = selected.length === 0;
    playBtn.title = selected.length === 0 ? hintText : 'Jogar categorias selecionadas';
    if (selected.length === 0) {
      playBtn.textContent = '🎲 Escolha categorias acima';
    } else if (selected.length === 1) {
      playBtn.textContent = `🎲 Jogar ${CHALLENGES_DATA[selected[0]].name}`;
    } else {
      playBtn.textContent = `🎲 Jogar mix (${selected.length} categorias)`;
    }
  }

  if (hint) {
    hint.textContent = hintText;
    hint.classList.toggle('is-warning', selected.length === 0);
    hint.classList.toggle('is-ready', selected.length > 0);
  }

  const selectAllBtn = document.getElementById('btn-select-all');
  if (selectAllBtn) {
    const allSelected = available.length > 0 && available.every(idx => selectedCategories.has(idx));
    selectAllBtn.disabled = available.length === 0;
    selectAllBtn.textContent = allSelected ? '🧹 Limpar seleção' : '✅ Selecionar todas';
  }
}

/** Renderiza os grupos Clássicos e +18 com seleção múltipla. */
function renderCategories() {
  const classicGrid = document.getElementById('categories-grid');
  const adultGrid = document.getElementById('categories-adult-grid');
  const classicGroup = document.getElementById('categories-classic-group');
  const adultGroup = document.getElementById('categories-adult-group');
  if (!classicGrid || !adultGrid) return;

  if (!CHALLENGES_DATA.length) {
    classicGrid.innerHTML = '<p class="hint-box">Ops! O banco de desafios não carregou. Recarregue a página.</p>';
    adultGrid.innerHTML = '';
    if (classicGroup) classicGroup.classList.remove('hidden');
    if (adultGroup) adultGroup.classList.add('hidden');
    updateCategoryControls();
    return;
  }

  const available = new Set(availableCategoryIndices());
  selectedCategories = new Set([...selectedCategories].filter(idx => available.has(idx)));

  const renderCard = (cat, idx) => {
    const min = categoryMinPlayers(cat);
    const availableCount = getEligibleCards(idx).length;
    const missingPlayers = Math.max(0, min - players.length);
    const locked = !available.has(idx);
    const selected = selectedCategories.has(idx);
    const icon = cat.consent ? '🔞' : CATEGORY_ICONS[idx % CATEGORY_ICONS.length];

    let countLabel = `${availableCount} carta${availableCount === 1 ? '' : 's'}`;
    let lockedReason = '';
    let lockNote = '';
    if (missingPlayers > 0) {
      countLabel = `mesa de ${min}+`;
      lockedReason = `Esse baralho pede ${min} pessoas na mesa (a mesa tem ${players.length}).`;
      lockNote = `Chama mais ${missingPlayers} pessoa${missingPlayers === 1 ? '' : 's'}`;
    } else if (availableCount === 0) {
      countLabel = 'sem cartas';
      lockedReason = 'Nenhuma carta combina com a mesa hoje.';
      lockNote = 'Sem cartas compatíveis com a mesa';
    }

    return `
      <button class="category-card${locked ? ' category-locked' : ''}${selected ? ' category-selected' : ''}" style="--cat-color:${CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}" type="button" aria-pressed="${selected}"${locked ? ` title="${escapeHtml(lockedReason)}"` : ''} ${locked ? 'disabled' : `onclick="toggleCategory(${idx})"`}>
        ${locked ? '' : `<span class="category-check" aria-hidden="true">${selected ? '✓' : ''}</span>`}
        <span class="category-emoji">${icon}</span>
        <span class="category-name">${escapeHtml(cat.name)}</span>
        <span class="category-desc">${escapeHtml(cat.description)}</span>
        <span class="category-count">${countLabel}</span>
        ${lockNote ? `<span class="category-lock-reason">${escapeHtml(lockNote)}</span>` : ''}
      </button>`;
  };

  const classicCards = [];
  const adultCards = [];
  CHALLENGES_DATA.forEach((cat, idx) => {
    if (cat.consent && !adultsEnabled()) return;
    const html = renderCard(cat, idx);
    if (cat.consent) adultCards.push(html);
    else classicCards.push(html);
  });

  classicGrid.innerHTML = classicCards.join('');
  adultGrid.innerHTML = adultCards.join('');
  if (classicGroup) classicGroup.classList.toggle('hidden', classicCards.length === 0);
  if (adultGroup) adultGroup.classList.toggle('hidden', adultCards.length === 0);

  updateCategoryControls();
  updateResumeBanner();
}

/** Uma carta só aparece se houver pessoas suficientes e uma combinação compatível. */
function isCardAllowed(card) {
  const info = Compat.cardInfo(card);
  if (players.length < info.minPlayers) return false;
  return Compat.hasValidAssignment(card, players);
}

/** Cartas liberadas da categoria, com índice original e template. */
function getEligibleCards(categoryIndex) {
  const data = CHALLENGES_DATA[categoryIndex];
  if (!data || !Array.isArray(data.cards)) return [];

  return data.cards
    .map((raw, index) => ({
      categoryIndex,
      index,
      raw,
      template: typeof raw === 'string' ? raw : (raw && raw.text) || ''
    }))
    .filter(entry => isCardAllowed(entry.raw));
}

/** PRNG determinístico (mulberry32) com estado interno real. */
function mulberry32(seed) {
  let state = seed >>> 0;
  return function () {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Embaralha as cartas e sorteia combinações compatíveis com gênero/orientação. */
function buildDeck(categoryIndices, seed) {
  const random = mulberry32(seed >>> 0);
  const castRandom = mulberry32((seed ^ 0x9E3779B9) >>> 0);
  const pool = [];

  categoryIndices.forEach(categoryIndex => {
    if (!CHALLENGES_DATA[categoryIndex]) return;
    getEligibleCards(categoryIndex).forEach(entry => {
      pool.push({ category: categoryIndex, index: entry.index, raw: entry.raw, template: entry.template });
    });
  });

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const history = loadHistory();
  const isRecent = item => {
    const list = history[String(item.category)];
    return Array.isArray(list) && list.includes(item.index);
  };
  const ordered = [
    ...pool.filter(item => !isRecent(item)),
    ...pool.filter(isRecent)
  ];

  const allNames = players.map(p => p.name);
  return ordered.flatMap(item => {
    const participants = Compat.findAssignment(item.raw, players, castRandom);
    if (!participants) return [];
    const rawReq = item.raw && typeof item.raw === 'object' && item.raw.requires ? item.raw.requires : {};
    const secretRole = rawReq.secret !== undefined ? Number(rawReq.secret) : null;
    return [{
      category: item.category,
      index: item.index,
      text: substituteChallenge(item.template, participants, allNames),
      participants: participants.map(p => p.name),
      participantProfiles: participants.map(p => ({ name: p.name, gender: p.gender || '', orientation: p.orientation || '' })),
      usesAll: item.template.includes('{todos}'),
      secretRole: Number.isInteger(secretRole) && secretRole > 0 ? secretRole : null
    }];
  });
}

/** Remove o texto das cartas antes de salvar o deck: evita spoilers no localStorage. */
function stripDeckForStorage(deck) {
  return (Array.isArray(deck) ? deck : []).map(entry => {
    if (!entry || typeof entry !== 'object') return entry;
    const { text, ...rest } = entry;
    return rest;
  });
}

/** Reidrata o texto de uma carta do deck na hora do sorteio. */
function hydrateCard(entry) {
  if (!entry || typeof entry !== 'object') return entry;
  if (typeof entry.text === 'string' && entry.text) return entry;
  const category = CHALLENGES_DATA[entry.category];
  const raw = category && Array.isArray(category.cards) ? category.cards[entry.index] : null;
  const template = typeof raw === 'string' ? raw : (raw && raw.text) || '';
  const profiles = Array.isArray(entry.participantProfiles) && entry.participantProfiles.length
    ? entry.participantProfiles
    : (Array.isArray(entry.participants) ? entry.participants : []).map(name => {
      const found = players.find(p => p.name === name);
      return found || { name, gender: '', orientation: '' };
    });
  const allNames = players.map(p => p.name);
  return { ...entry, text: substituteChallenge(template, profiles, allNames) };
}

/** Tema visual/animação de cada categoria. */
function categoryThemeFor(categoryIndex) {
  const cat = CHALLENGES_DATA[categoryIndex];
  if (cat && CATEGORY_THEMES[cat.name]) return CATEGORY_THEMES[cat.name];
  if (cat && cat.consent) return { key: 'spicy', emoji: '🔞' };
  return { key: 'classic', emoji: '🃏' };
}

/** Cria um elemento de carta. */
function createCardElement(card, displayNumber) {
  const categoryIndex = card.category;
  const theme = categoryThemeFor(categoryIndex);
  const cardEl = document.createElement('article');
  cardEl.className = `card card-theme-${theme.key}`;
  cardEl.dataset.cardIndex = String(card.index);
  cardEl.dataset.theme = theme.key;
  cardEl.style.setProperty('--card-accent', CATEGORY_COLORS[categoryIndex % CATEGORY_COLORS.length]);

  const categoryName = CHALLENGES_DATA[categoryIndex]
    ? escapeHtml(CHALLENGES_DATA[categoryIndex].name) : 'Desafio';

  if (card.secretRole) {
    const target = escapeHtml(secretTargetName(card));
    cardEl.classList.add('card-secret', 'is-dealing');
    cardEl.dataset.secret = '1';
    cardEl.innerHTML = `
      <div class="card-inner">
        <div class="card-front">
          <span class="card-emoji">🤫</span>
          <span class="card-front-label">${categoryName}</span>
          <span class="card-front-hint">carta secreta para ${target}</span>
        </div>
        <div class="card-back">
          <span class="card-emoji">🤫</span>
          <span class="card-front-label">Carta secreta para ${target}</span>
          <span class="card-front-hint">toque para entregar o celular</span>
        </div>
      </div>`;
    cardEl.addEventListener('click', () => openSecretHandoff(card, cardEl));
    return cardEl;
  }

  const raw = CHALLENGES_DATA[categoryIndex] && CHALLENGES_DATA[categoryIndex].cards
    ? CHALLENGES_DATA[categoryIndex].cards[card.index]
    : null;
  const hydrated = hydrateCard(card);
  const text = String(hydrated.text || '');
  const participantNames = [...new Set(card.participants || [])];
  const labelNames = participantNames.filter(Boolean);
  const playersLabel = card.usesAll
    ? 'mesa toda'
    : labelNames.length > 4
      ? `${labelNames.slice(0, 3).map(escapeHtml).join(' + ')} + mais ${labelNames.length - 3}`
      : labelNames.map(escapeHtml).join(' + ');

  if (text.length > 220) cardEl.classList.add('card-long-text');
  if (text.length > 285) cardEl.classList.add('card-xlong-text');
  cardEl.classList.add('is-dealing');
  cardEl.innerHTML = `
    <div class="card-inner">
      <div class="card-front">
        <span class="card-emoji">${theme.emoji}</span>
        <span class="card-front-label">${categoryName}</span>
        <span class="card-front-hint">a carta tá escolhendo…</span>
      </div>
      <div class="card-back">
        <span class="card-kicker">${categoryName}</span>
        <p class="challenge-text">${escapeHtml(text)}</p>
        <span class="card-players">👉 ${playersLabel || 'vocês'}</span>
        <span class="card-safe-hint">pular tira 1 ⭐, sem drama 🙈</span>
      </div>
    </div>`;

  cardEl.addEventListener('click', () => {
    if (cardEl._revealTimer) {
      clearTimeout(cardEl._revealTimer);
      cardEl._revealTimer = null;
    }
    revealCard(cardEl);
  });

  return cardEl;
}

/** Atualiza o contador de cartas da rodada. */
function roundCounterText(gs, cardIndex) {
  const total = Array.isArray(gs.deck) ? gs.deck.length : 0;
  const n = Math.max(1, cardIndex + 1);
  if (!total) return `Carta ${n}`;
  return Number(gs.roundLimit) > 0 ? `Carta ${n} de ${total}` : `Carta ${n}`;
}

function updateRoundCounter(gs = loadGameState()) {
  const el = document.getElementById('round-counter');
  if (el) el.textContent = roundCounterText(gs, currentCardIndex);
}

/** Revela a carta e libera os botões de reação. */
function revealCard(cardEl, options = {}) {
  if (cardEl.dataset.revealed === '1') return;
  cardEl.dataset.revealed = '1';
  cardEl.classList.remove('is-dealing');
  cardEl.classList.add('flipped');

  if (!options.silent) {
    if (navigator.vibrate) navigator.vibrate(35);
    playGameSound('reveal');
  }

  const container = document.getElementById('card-stack-container');
  Array.from(container.children).forEach(other => {
    if (other !== cardEl) other.classList.add('is-past');
  });

  const gs = loadGameState();
  const total = Array.isArray(gs.deck) ? gs.deck.length : 0;
  document.getElementById('btn-next-card').classList.remove('hidden');
  document.getElementById('btn-skip-card').classList.remove('hidden');
  updateRoundCounter(gs);
  updateProgress(currentCardIndex + 1, total);
  setGameToast(options.silent
    ? `De volta à mesa — carta ${currentCardIndex + 1} 🎴`
    : ['Boa! Bora ver o que vem 😄', 'Essa vai boa… 👀', 'Respira, é só um jogo! 💖'][currentCardIndex % 3]);
  powerBarVisible = true;
  updatePowerUI();
}

/** Microcopy divertida durante a rodada. */
function setGameToast(text) {
  const toast = document.getElementById('game-toast');
  if (toast) toast.textContent = text;
}

/** Atualiza o placar e a sequência na tela de jogo. */
function updateScoreHUD(gs = loadGameState()) {
  const score = Number(gs.score) || 0;
  const streak = Number(gs.streak) || 0;
  const scoreEl = document.getElementById('score-display');
  const streakEl = document.getElementById('streak-display');

  if (scoreEl) {
    scoreEl.textContent = `⭐ ${score}`;
    scoreEl.classList.toggle('is-negative', score < 0);
    scoreEl.classList.toggle('is-positive', score > 0);
    scoreEl.setAttribute('aria-label', `${score} ${Math.abs(score) === 1 ? 'estrela' : 'estrelas'}`);
  }
  if (streakEl) {
    streakEl.textContent = `🔥 ${streak}`;
    streakEl.classList.toggle('is-hot', streak >= 3);
    streakEl.setAttribute('aria-label', `sequência de ${streak}`);
  }
}

/** Animação curta no placar quando muda. */
function bumpScoreHud(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('score-bump');
  void el.offsetWidth;
  el.classList.add('score-bump');
}

// ===== CARTAS SECRETAS =====
function secretTargetName(card) {
  const names = Array.isArray(card.participants) ? card.participants : [];
  const slot = Math.max(1, Math.min(Number(card.secretRole) || 1, names.length || 1));
  return names[slot - 1] || names[0] || 'alguém';
}

function focusElement(el) {
  if (el && typeof el.focus === 'function') {
    try { el.focus(); } catch { /* segue o jogo */ }
  }
}

function setSecretBackgroundInert(on) {
  [document.querySelector('main'), document.querySelector('.top-bar')].forEach(el => {
    if (!el) return;
    if (on) {
      el.setAttribute('aria-hidden', 'true');
      el.setAttribute('inert', '');
    } else {
      el.removeAttribute('aria-hidden');
      el.removeAttribute('inert');
    }
  });
}

function secretOverlayVisible() {
  const handoff = document.getElementById('secret-handoff');
  const reveal = document.getElementById('secret-reveal');
  return {
    handoff: handoff && !handoff.classList.contains('hidden') ? handoff : null,
    reveal: reveal && !reveal.classList.contains('hidden') ? reveal : null
  };
}

function trapFocusIn(container, event) {
  if (!container) return;
  const focusables = Array.from(container.querySelectorAll('button, input, [href], select, textarea'))
    .filter(el => !el.disabled && !el.classList.contains('hidden'));
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && (document.activeElement === first || !container.contains(document.activeElement))) {
    event.preventDefault();
    focusElement(last);
  } else if (!event.shiftKey && (document.activeElement === last || !container.contains(document.activeElement))) {
    event.preventDefault();
    focusElement(first);
  }
}

function openSecretHandoff(card, cardEl) {
  if (!activeSecret && document.activeElement instanceof HTMLElement) {
    secretPreviousFocus = document.activeElement;
  }
  activeSecret = { card, cardEl, revealed: false };
  const target = secretTargetName(card);
  const text = document.getElementById('secret-handoff-text');
  if (text) text.innerHTML = `Passe o celular para <strong>${escapeHtml(target)}</strong>. Ninguém mais precisa ver o desafio.`;
  const showBtn = document.getElementById('btn-secret-show');
  if (showBtn) showBtn.textContent = `Sou ${target} · mostrar segredo`;
  document.getElementById('secret-handoff')?.classList.remove('hidden');
  document.getElementById('secret-reveal')?.classList.add('hidden');
  document.body.classList.add('secret-open');
  setSecretBackgroundInert(true);
  updatePowerUI();
  focusElement(showBtn);
}

function clearSecretRevealDom() {
  const textEl = document.getElementById('secret-text');
  if (textEl) textEl.textContent = '';
  const categoryEl = document.getElementById('secret-category');
  if (categoryEl) categoryEl.textContent = '';
  const titleEl = document.getElementById('secret-reveal-title');
  if (titleEl) titleEl.textContent = '';
  const ruleEl = document.getElementById('secret-rule');
  if (ruleEl) {
    ruleEl.textContent = '';
    ruleEl.classList.add('hidden');
  }
}

function hideSecretReveal() {
  if (!activeSecret) return;
  clearSecretRevealDom();
  document.getElementById('secret-reveal')?.classList.add('hidden');
  document.getElementById('secret-handoff')?.classList.remove('hidden');
  activeSecret.revealed = false;
  document.body.classList.add('secret-open');
  updatePowerUI();
  focusElement(document.getElementById('btn-secret-show'));
}

function closeSecretModal() {
  document.getElementById('secret-handoff')?.classList.add('hidden');
  document.getElementById('secret-reveal')?.classList.add('hidden');
  clearSecretRevealDom();
  document.body.classList.remove('secret-open');
  setSecretBackgroundInert(false);
  activeSecret = null;
  updatePowerUI();
  const previous = secretPreviousFocus;
  secretPreviousFocus = null;
  if (previous && document.contains(previous) && !previous.closest('.hidden')) focusElement(previous);
}

function dismissSecretForNextCard() {
  if (!activeSecret) return;
  const el = activeSecret.cardEl;
  closeSecretModal();
  if (el) {
    el.classList.add('is-past');
    el.dataset.revealed = '1';
  }
}

function showSecretReveal() {
  if (!activeSecret) return;
  const { card } = activeSecret;
  const target = secretTargetName(card);
  const categoryName = CHALLENGES_DATA[card.category] ? CHALLENGES_DATA[card.category].name : 'Desafio';
  const panel = document.getElementById('secret-reveal-panel');
  if (panel) panel.style.setProperty('--secret-accent', CATEGORY_COLORS[card.category % CATEGORY_COLORS.length]);
  const categoryEl = document.getElementById('secret-category');
  if (categoryEl) categoryEl.textContent = categoryName;
  const titleEl = document.getElementById('secret-reveal-title');
  if (titleEl) titleEl.textContent = `Segredo de ${target}`;
  const textEl = document.getElementById('secret-text');
  if (textEl) textEl.textContent = card.text;
  const rule = roundModifierForCard(loadGameState().seed, currentCardIndex);
  const ruleEl = document.getElementById('secret-rule');
  if (ruleEl) {
    if (rule) {
      ruleEl.textContent = `⚡ Regra da mesa: ${rule.emoji} ${rule.title} — ${rule.description}`;
      ruleEl.classList.remove('hidden');
    } else {
      ruleEl.textContent = '';
      ruleEl.classList.add('hidden');
    }
  }
  document.getElementById('secret-handoff')?.classList.add('hidden');
  document.getElementById('secret-reveal')?.classList.remove('hidden');
  activeSecret.revealed = true;
  document.body.classList.add('secret-open');
  setSecretBackgroundInert(true);
  playGameSound('reveal');
  updatePowerUI();
  focusElement(document.getElementById('btn-secret-complete'));
}

// ===== CARTAS NA MANGA =====
function setPowerSheetOpen(open) {
  const sheet = document.getElementById('power-sheet');
  if (!sheet) return;
  if (open) {
    powerPreviousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    powerSheetOpen = true;
  } else {
    powerSheetOpen = false;
  }
  updatePowerUI();
  if (open) {
    focusElement(document.getElementById('btn-power-close'));
  } else {
    const previous = powerPreviousFocus;
    powerPreviousFocus = null;
    if (previous && document.contains(previous) && !previous.closest('.hidden')) focusElement(previous);
  }
}

function openPowerSheet() {
  if (!powersEnabled() || currentCardIndex < 0 || activeSecret || !powerBarVisible) return;
  setPowerSheetOpen(true);
}

function closePowerSheet() {
  if (!powerSheetOpen) return;
  setPowerSheetOpen(false);
}

function updatePowerUI() {
  const on = powersEnabled();
  const gs = loadGameState();
  const score = Number(gs.score) || 0;
  const used = !!gs.powerUsed;
  const wager = !!gs.wagerActive;
  const deck = Array.isArray(gs.deck) ? gs.deck : [];
  const active = currentCardIndex >= 0;
  const isLast = active && currentCardIndex >= deck.length - 1;
  const sheetAllowed = on && active && !activeSecret && powerBarVisible;

  if (!sheetAllowed && powerSheetOpen) powerSheetOpen = false;

  document.querySelectorAll('[data-power]').forEach(btn => {
    const power = btn.dataset.power;
    let reason = '';
    let disabled = !on || !active || used;
    if (!on) reason = 'Coringas desligados nos ajustes.';
    else if (!active) reason = 'Sem carta na mesa.';
    else if (used) reason = 'Você já usou seu coringa nesta carta.';
    else if (power === 'replace' && score < 2) { disabled = true; reason = 'Precisa de 2 ⭐.'; }
    else if (power === 'replace' && isLast) { disabled = true; reason = 'Não há próxima carta.'; }
    else if (power === 'double' && score < 1) { disabled = true; reason = 'Precisa de 1 ⭐.'; }
    else if (power === 'shield' && score < 2) { disabled = true; reason = 'Precisa de 2 ⭐.'; }
    btn.disabled = disabled;
    btn.setAttribute('aria-disabled', String(disabled));
    btn.title = reason || 'Usar coringa';
    const why = btn.querySelector('.power-why');
    if (why) why.textContent = disabled ? reason : '';
  });

  ['wager-badge', 'secret-wager-badge'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', !wager);
  });

  let hint = '';
  if (!on) hint = 'Coringas desligados nos ajustes.';
  else if (!active) hint = 'Sem carta na mesa.';
  else if (used) hint = 'Você já usou seu coringa nesta carta.';
  else if (score < 1) hint = 'Você ainda não tem estrelas para gastar.';
  else if (score < 2) hint = 'Com 1 ⭐ dá pra dobrar a aposta.';
  ['power-sheet-hint', 'secret-power-hint'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = hint;
  });

  const nextBtn = document.getElementById('btn-next-card');
  if (nextBtn) nextBtn.textContent = wager ? '✅ Fiz +2 🔥' : '✅ Fiz';

  const sheet = document.getElementById('power-sheet');
  if (sheet) sheet.classList.toggle('hidden', !(powerSheetOpen && sheetAllowed));
  const trigger = document.getElementById('btn-power-sheet');
  if (trigger) {
    trigger.disabled = !sheetAllowed;
    trigger.setAttribute('aria-expanded', String(powerSheetOpen && sheetAllowed));
    trigger.title = !on ? 'Coringas desligados nos ajustes.'
      : !active ? 'Sem carta na mesa.'
        : activeSecret ? 'Resolva a carta secreta primeiro.'
          : !powerBarVisible ? 'Revele a carta primeiro.'
            : 'Cartas na manga';
  }
  const secretBar = document.getElementById('secret-power-bar');
  if (secretBar) secretBar.classList.toggle('hidden', !on);
}

function usePower(power) {
  if (!powersEnabled()) return;
  const gs = loadGameState();
  if (currentCardIndex < 0 || gs.powerUsed) return;
  const score = Number(gs.score) || 0;
  const deck = Array.isArray(gs.deck) ? gs.deck : [];

  if (power === 'replace') {
    if (score < 2 || currentCardIndex >= deck.length - 1) return;
    gs.score = score - 2;
    gs.powerUsed = true;
    gs.wagerActive = false;
    saveGameState(gs);
    updateScoreHUD(gs);
    bumpScoreHud('score-display');
    playGameSound('toggle');
    closePowerSheet();
    if (activeSecret) dismissSecretForNextCard();
    else markTopCardPast();
    drawNextCard();
    setGameToast('Carta trocada! −2 ⭐ 🎲');
  } else if (power === 'double') {
    if (score < 1) return;
    gs.score = score - 1;
    gs.wagerActive = true;
    gs.powerUsed = true;
    saveGameState(gs);
    updateScoreHUD(gs);
    bumpScoreHud('score-display');
    playGameSound('toggle');
    closePowerSheet();
    updatePowerUI();
    setGameToast('Aposta dobrada: Fiz +2 / Passo −1 extra 🔥');
  } else if (power === 'shield') {
    if (score < 2) return;
    gs.score = score - 2;
    gs.wagerActive = false;
    gs.powerUsed = true;
    saveGameState(gs);
    updateScoreHUD(gs);
    bumpScoreHud('score-display');
    playGameSound('skip');
    closePowerSheet();
    if (activeSecret) dismissSecretForNextCard();
    else markTopCardPast();
    drawNextCard();
    setGameToast(`Passou protegido! −2 ⭐ · sequência ${Number(gs.streak) || 0} mantida 🛡️`);
  }
}

/** Marca a carta como cumprida: +1 ⭐ (+2 com aposta), +1 a cada 3 seguidas. */
function completeCard() {
  if (currentCardIndex < 0) return;
  if (activeSecret) dismissSecretForNextCard();
  const gs = loadGameState();
  const wager = !!gs.wagerActive;
  const base = wager ? 2 : 1;
  const nextStreak = (Number(gs.streak) || 0) + 1;
  const streakBonus = nextStreak % 3 === 0 ? 1 : 0;
  const gain = base + streakBonus;
  gs.score = (Number(gs.score) || 0) + gain;
  gs.done = (Number(gs.done) || 0) + 1;
  gs.streak = nextStreak;
  gs.bestStreak = Math.max(Number(gs.bestStreak) || 0, nextStreak);
  gs.wagerActive = false;
  gs.powerUsed = true;
  saveGameState(gs);
  updateScoreHUD(gs);
  bumpScoreHud('score-display');
  bumpScoreHud('streak-display');
  playGameSound('complete');
  closePowerSheet();
  drawNextCard();
  if (wager && streakBonus) setGameToast(`Aposta paga! +${base} ⭐ · sequência de ${nextStreak}: +1 ⭐ 🔥`);
  else if (wager) setGameToast(`Aposta paga! +${base} ⭐ · sequência ${nextStreak} 🔥`);
  else if (streakBonus) setGameToast(`Sequência de ${nextStreak}! +${gain} ⭐ 🔥`);
  else setGameToast(nextStreak >= 3 ? `Boa! +1 ⭐ · sequência ${nextStreak} 🔥` : 'Boa! +1 ⭐');
}

/** Passar pesa no placar: −1 ⭐ e zera a sequência. */
function skipCard() {
  if (currentCardIndex < 0) return;
  if (activeSecret) dismissSecretForNextCard();
  if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
  const gs = loadGameState();
  const wager = !!gs.wagerActive;
  gs.score = (Number(gs.score) || 0) - 1;
  gs.skipped = (Number(gs.skipped) || 0) + 1;
  gs.streak = 0;
  gs.wagerActive = false;
  gs.powerUsed = true;
  saveGameState(gs);
  updateScoreHUD(gs);
  bumpScoreHud('score-display');
  playGameSound('skip');
  closePowerSheet();
  drawNextCard();
  setGameToast(wager
    ? `Passou! Aposta perdida: −1 ⭐ extra · placar ${gs.score} 🙈`
    : `Passou! −1 ⭐ · placar ${gs.score} 🙈`);
}

/** Resumo do placar exibido no fim de jogo. */
function updateResultSummary(gs = loadGameState()) {
  const score = Number(gs.score) || 0;
  const done = Number(gs.done) || 0;
  const skipped = Number(gs.skipped) || 0;
  const bestStreak = Number(gs.bestStreak) || 0;

  const scoreEl = document.getElementById('result-score');
  const breakdownEl = document.getElementById('result-breakdown');
  const rankEl = document.getElementById('result-rank');
  if (scoreEl) scoreEl.textContent = `Placar final: ${score} ${Math.abs(score) === 1 ? 'estrela' : 'estrelas'}`;
  if (breakdownEl) {
    breakdownEl.textContent = `${done} ${done === 1 ? 'carta aceita' : 'cartas aceitas'} · ${skipped} ${skipped === 1 ? 'passada' : 'passadas'} · maior sequência: ${bestStreak}`;
  }
  if (rankEl) {
    rankEl.textContent = done > 0 && skipped === 0
      ? 'Sem passar nenhuma! Mesa lendária 🏆'
      : score > 0
        ? 'No lucro! 😎'
        : score === 0
          ? 'Empate técnico! 🤝'
          : 'Faltou coragem, mas valeu a experiência 🙈';
  }
  const prendaEl = document.getElementById('result-prenda');
  if (prendaEl) {
    if (score < 0) {
      const seed = Math.abs(Number(gs.seed) || 0);
      prendaEl.textContent = TABLE_PRENDAS[seed % TABLE_PRENDAS.length];
      prendaEl.classList.remove('hidden');
    } else {
      prendaEl.textContent = '';
      prendaEl.classList.add('hidden');
    }
  }
}

/** Atualiza a barra de progresso. */
function updateProgress(current, total) {
  const fill = document.getElementById('progress-fill');
  const track = document.querySelector('.progress-track');
  const percent = total > 0 ? Math.round((current / total) * 100) : 0;
  if (fill) fill.style.width = `${percent}%`;
  if (track) track.setAttribute('aria-valuenow', String(percent));
}

/** Limpa a mesa e encerra a rodada atual sem apagar jogadores/histórico. */
function clearRoundUi() {
  const container = document.getElementById('card-stack-container');
  if (container) container.innerHTML = '';
  currentCardIndex = -1;
  activeSecret = null;
  powerBarVisible = false;
  lastShownRuleId = null;
  closeSecretModal();
  setPowerSheetOpen(false);
  closeGameMenu();
  document.getElementById('btn-next-card')?.classList.add('hidden');
  document.getElementById('btn-skip-card')?.classList.add('hidden');
  document.getElementById('round-rule')?.classList.add('hidden');
  document.getElementById('round-rule')?.classList.remove('is-open');
  updatePowerUI();
}

/** Reinicia o stack, monta o baralho e sorteia a primeira carta. */
function startRound(categoryIndices, options = {}) {
  const limit = options.limit !== undefined ? Number(options.limit) : selectedRoundLength;
  const container = document.getElementById('card-stack-container');
  container.innerHTML = '';
  currentCardIndex = -1;
  activeSecret = null;
  powerBarVisible = false;
  lastShownRuleId = null;
  closeSecretModal();
  setPowerSheetOpen(false);
  closeGameMenu();
  document.getElementById('btn-next-card').classList.add('hidden');
  document.getElementById('btn-skip-card').classList.add('hidden');
  document.getElementById('round-rule')?.classList.add('hidden');
  document.getElementById('round-rule')?.classList.remove('is-open');

  // Seed = timestamp atual do início do jogo; a ordem fica salva no state.
  const seed = Date.now();
  const fullDeck = buildDeck(categoryIndices, seed);
  const deck = Number.isFinite(limit) && limit > 0 ? fullDeck.slice(0, limit) : fullDeck;
  saveGameState({
    activeCategories: categoryIndices.slice(),
    round: 0,
    finished: false,
    roundLimit: Number.isFinite(limit) && limit > 0 ? limit : 0,
    seed,
    deck: stripDeckForStorage(deck),
    score: 0,
    streak: 0,
    bestStreak: 0,
    done: 0,
    skipped: 0,
    powerUsed: false,
    wagerActive: false
  });

  updateScoreHUD({ score: 0, streak: 0 });
  updatePowerUI();
  setGameToast('Sorteando a primeira carta… 🎴');
  updateProgress(0, deck.length);
  updateRoundCounter(loadGameState());
  updateResumeBanner();
  drawNextCard();
}

/** Título exibido no topo do jogo para uma categoria ou mix. */
function gameTitleFor(categoryIndices) {
  const cats = categoryIndices.map(idx => CHALLENGES_DATA[idx]).filter(Boolean);
  if (!cats.length) return 'Desafio';
  if (cats.length === 1) return cats[0].name;
  if (cats.length === CHALLENGES_DATA.length) return 'Todas as categorias';
  if (cats.length <= 2) return cats.map(c => c.name).join(' + ');
  return `Mix de ${cats.length} categorias`;
}

/** Inicia uma ou mais categorias (mix ou todas). */
async function startGameCategories(categoryIndices, options = {}) {
  const active = [...new Set(categoryIndices)]
    .filter(idx => typeof idx === 'number' && CHALLENGES_DATA[idx]);
  if (!active.length) {
    await uiAlert('Escolha uma categoria', 'Selecione pelo menos uma categoria para começar.', 'Ok');
    return;
  }
  if (players.length < 2) {
    await uiAlert('Faltam pessoas', 'Chame pelo menos 2 pessoas para a mesa.', 'Ok');
    return;
  }
  if (active.some(idx => CHALLENGES_DATA[idx].consent) && !adultsEnabled()) {
    await uiAlert(
      'Desafios adultos desativados',
      'Ative a opção "Desafios adultos" em Configurações para jogar esses decks.',
      'Entendi'
    );
    return;
  }

  for (const idx of active) {
    const cat = CHALLENGES_DATA[idx];
    const min = categoryMinPlayers(cat);
    if (players.length < min) {
      await uiAlert(
        'Falta gente na mesa',
        `O baralho ${cat.name} pede pelo menos ${min} pessoas. Chame mais alguém ou escolha outro.`,
        'Entendi'
      );
      return;
    }
    if (!getEligibleCards(idx).length) {
      await uiAlert(
        'Baralho bloqueado',
        'Nenhuma carta combina com a mesa e as preferências atuais. Ajuste a mesa ou escolha outro baralho.',
        'Entendi'
      );
      return;
    }
  }

  const hasConsent = active.some(idx => CHALLENGES_DATA[idx].consent);
  if (hasConsent && !options.skipConsent) {
    const ok = await uiConfirm(
      'Desafios 18+',
      'Todo mundo aqui está de boa com desafios ousados? Qualquer pessoa pode passar, baixar o tom ou parar quando quiser, sem explicação.',
      { confirmText: 'Tô de boa, bora!', cancelText: 'Voltar' }
    );
    if (!ok) return;
  }

  document.getElementById('game-category-name').textContent = gameTitleFor(active);
  showScreen('game');
  startRound(active, options);
}

/** Joga com as categorias selecionadas (uma, um mix ou todas). */
async function startSelectedCategories() {
  const available = new Set(availableCategoryIndices());
  const selected = [...selectedCategories]
    .filter(idx => available.has(idx))
    .sort((a, b) => a - b);
  if (!selected.length) {
    await uiAlert('Escolha uma categoria', 'Selecione pelo menos uma categoria para começar.', 'Ok');
    return;
  }
  await startGameCategories(selected);
}

/** Escolhe uma categoria aleatória. */
async function randomCategory() {
  const available = availableCategoryIndices();
  if (!available.length) return;
  await startGameCategories([available[Math.floor(Math.random() * available.length)]]);
}

/** Encerra a rodada atual (fim do baralho ou botão de encerrar) e abre o resultado. */
function finishRound() {
  const gs = loadGameState();
  const finishedState = {
    ...gs,
    finished: true,
    round: Math.max(Number(gs.round) || 0, currentCardIndex + 1)
  };
  saveGameState(finishedState);
  closeSecretModal();
  setPowerSheetOpen(false);
  closeGameMenu();
  if (navigator.vibrate) navigator.vibrate([40, 60, 90]);
  playGameSound('win');
  updateResultSummary(finishedState);
  showScreen('result');
  updateResumeBanner();
}

/** Desenha a próxima carta do stack. */
function drawNextCard() {
  const container = document.getElementById('card-stack-container');
  const gs = loadGameState();
  const active = Array.isArray(gs.activeCategories)
    ? gs.activeCategories.filter(idx => CHALLENGES_DATA[idx])
    : [];

  if (!active.length) {
    goToCategories();
    return;
  }

  const deck = Array.isArray(gs.deck) ? gs.deck : [];
  if (currentCardIndex + 1 >= deck.length) {
    finishRound();
    return;
  }

  document.getElementById('btn-next-card').classList.add('hidden');
  document.getElementById('btn-skip-card').classList.add('hidden');
  powerBarVisible = false;
  setPowerSheetOpen(false);
  updatePowerUI();
  if (activeSecret) closeSecretModal();
  setGameToast('A carta tá escolhendo… 🎴');

  currentCardIndex += 1;
  const rawCard = deck[currentCardIndex];
  if (!rawCard || typeof rawCard !== 'object' || typeof rawCard.category !== 'number' || typeof rawCard.index !== 'number') {
    startRound(active);
    return;
  }
  const card = hydrateCard(rawCard);

  const cardEl = createCardElement(card, currentCardIndex + 1);
  container.appendChild(cardEl);
  recordCardDrawn(card.category, card.index);

  while (container.children.length > MAX_CARDS_ON_STACK) {
    container.removeChild(container.firstElementChild);
  }

  const nextState = { ...gs, round: currentCardIndex + 1, finished: false, powerUsed: false, wagerActive: false };
  saveGameState(nextState);
  updateRoundCounter(nextState);
  updateProgress(currentCardIndex + 1, deck.length);
  renderRoundRule(nextState);

  const isSecret = !!card.secretRole;
  if (isSecret) {
    const target = secretTargetName(card);
    setGameToast(`🤫 Carta secreta para ${target} — toque para entregar o celular`);
  } else {
    // Revelação automática após meio segundo; o toque na carta antecipa a revelação.
    cardEl._revealTimer = setTimeout(() => {
      cardEl._revealTimer = null;
      revealCard(cardEl);
    }, 550);
  }

  updatePowerUI();
}

/** Volta para categorias e limpa a partida atual. */
function goToCategories() {
  clearRoundUi();
  saveGameState({ activeCategories: [], round: 0, finished: false });
  renderCategories();
  showScreen('categories');
}

/** Pede confirmação antes de abandonar uma partida em andamento. */
async function requestExitGame() {
  const gs = loadGameState();
  const hasRound = currentCardIndex >= 0 || (Array.isArray(gs.activeCategories) && gs.activeCategories.length > 0);
  if (!hasRound) {
    goToCategories();
    return;
  }
  const ok = await uiConfirm(
    'Sair da partida?',
    'O placar desta rodada será perdido. Você pode voltar quando quiser — é só continuar.',
    { confirmText: 'Sair', cancelText: 'Continuar' }
  );
  if (ok) goToCategories();
}

function resumableGameState() {
  const gs = loadGameState();
  if (gs.finished) return null;
  const active = Array.isArray(gs.activeCategories)
    ? gs.activeCategories.filter(idx => CHALLENGES_DATA[idx])
    : [];
  const deck = Array.isArray(gs.deck) ? gs.deck : [];
  const round = Number(gs.round) || 0;
  if (!active.length || !deck.length || round < 1 || round > deck.length) return null;
  return gs;
}

/** Retoma a partida salva (reload ou volta da tela de categorias). */
function resumeSavedRound() {
  const gs = resumableGameState();
  if (!gs) return false;
  const deck = gs.deck;
  currentCardIndex = Number(gs.round) - 1;
  activeSecret = null;
  powerBarVisible = false;
  lastShownRuleId = null;
  closeSecretModal();
  setPowerSheetOpen(false);
  closeGameMenu();
  const container = document.getElementById('card-stack-container');
  if (container) container.innerHTML = '';
  document.getElementById('btn-next-card')?.classList.add('hidden');
  document.getElementById('btn-skip-card')?.classList.add('hidden');
  document.getElementById('round-rule')?.classList.add('hidden');

  const active = (gs.activeCategories || []).filter(idx => CHALLENGES_DATA[idx]);
  document.getElementById('game-category-name').textContent = gameTitleFor(active);
  showScreen('game');

  const card = hydrateCard(deck[currentCardIndex]);
  if (!card || typeof card.category !== 'number' || typeof card.index !== 'number') return false;
  const cardEl = createCardElement(card, currentCardIndex + 1);
  if (container) container.appendChild(cardEl);

  updateScoreHUD(gs);
  updateRoundCounter(gs);
  updateProgress(currentCardIndex + 1, deck.length);
  renderRoundRule(gs);

  if (card.secretRole) {
    setGameToast(`🤫 Carta secreta para ${secretTargetName(card)} — toque para entregar o celular`);
    updatePowerUI();
  } else {
    revealCard(cardEl, { silent: true });
  }
  return true;
}

/** Joga de novo com as mesmas categorias e duração, sem repetir o consentimento. */
async function playAgain() {
  const gs = loadGameState();
  const active = Array.isArray(gs.activeCategories)
    ? gs.activeCategories.filter(idx => CHALLENGES_DATA[idx])
    : [];
  if (!active.length) {
    goToCategories();
    return;
  }
  const limit = Number.isInteger(gs.roundLimit) ? gs.roundLimit : selectedRoundLength;
  await startGameCategories(active, { limit, skipConsent: true });
}

/** Volta para o cadastro e limpa a partida. */
function goToRegisterFromResult() {
  clearRoundUi();
  saveGameState({ activeCategories: [], round: 0, finished: false });
  renderRegistration();
  renderCategories();
  showScreen('register');
}

// ===== CONFIGURAÇÕES LOCAIS =====
function renderSettings() {
  const settings = loadSettings();
  const soundsBtn = document.getElementById('btn-toggle-sounds');
  const adultBtn = document.getElementById('btn-toggle-adult');
  const powersBtn = document.getElementById('btn-toggle-powers');
  const roundRulesBtn = document.getElementById('btn-toggle-round-rules');
  const pinStatus = document.getElementById('pin-status');
  const saveBtn = document.getElementById('btn-save-pin');
  const removeBtn = document.getElementById('btn-remove-pin');
  const pinInput = document.getElementById('input-pin');

  if (soundsBtn) {
    soundsBtn.textContent = settings.sounds ? 'Ligado' : 'Desligado';
    soundsBtn.setAttribute('aria-checked', String(!!settings.sounds));
  }
  if (adultBtn) {
    adultBtn.textContent = settings.adults ? 'Ligado' : 'Desligado';
    adultBtn.setAttribute('aria-checked', String(!!settings.adults));
  }
  if (powersBtn) {
    powersBtn.textContent = settings.powers !== false ? 'Ligado' : 'Desligado';
    powersBtn.setAttribute('aria-checked', String(settings.powers !== false));
  }
  if (roundRulesBtn) {
    roundRulesBtn.textContent = settings.roundRules !== false ? 'Ligado' : 'Desligado';
    roundRulesBtn.setAttribute('aria-checked', String(settings.roundRules !== false));
  }

  const pinActive = !!(settings.pinEnabled && settings.pinHash);
  if (pinStatus) {
    pinStatus.textContent = pinActive
      ? 'PIN ativado — será pedido ao abrir o app.'
      : 'PIN desativado.';
    pinStatus.classList.toggle('is-on', pinActive);
  }
  if (saveBtn) saveBtn.textContent = pinActive ? 'Alterar PIN' : 'Ativar PIN';
  if (removeBtn) removeBtn.classList.toggle('hidden', !pinActive);
  if (pinInput) pinInput.placeholder = pinActive ? 'Novo PIN (4 a 6 dígitos)' : 'PIN de 4 a 6 dígitos';
}

function toggleSoundsSetting() {
  const settings = loadSettings();
  const next = !settings.sounds;
  saveSettings({ ...settings, sounds: next });
  renderSettings();
  if (next) playGameSound('toggle');
}

function toggleAdultsSetting() {
  const settings = loadSettings();
  const next = !settings.adults;
  saveSettings({ ...settings, adults: next });

  if (!next) {
    selectedCategories = new Set(
      [...selectedCategories].filter(idx => !(CHALLENGES_DATA[idx] && CHALLENGES_DATA[idx].consent))
    );
    const gs = loadGameState();
    const active = Array.isArray(gs.activeCategories)
      ? gs.activeCategories.filter(idx => CHALLENGES_DATA[idx])
      : [];
    if (active.some(idx => CHALLENGES_DATA[idx].consent)) {
      clearRoundUi();
      saveGameState({ activeCategories: [], round: 0, finished: false });
      if (screenBeforeSettings === 'game') screenBeforeSettings = 'categories';
    }
  }
  renderSettings();
  renderCategories();
  updateResumeBanner();
}

function togglePowersSetting() {
  const settings = loadSettings();
  const next = settings.powers === false;
  saveSettings({ ...settings, powers: next });
  renderSettings();
  if (!next) setPowerSheetOpen(false);
  updatePowerUI();
  if (next) playGameSound('toggle');
}

function toggleRoundRulesSetting() {
  const settings = loadSettings();
  const next = settings.roundRules === false;
  saveSettings({ ...settings, roundRules: next });
  renderSettings();
  renderRoundRule();
  if (next) playGameSound('toggle');
}

function openSettings() {
  const active = document.querySelector('.screen.active');
  const current = active ? active.id.replace(/^screen-/, '') : 'register';
  if (current !== 'settings') screenBeforeSettings = current;
  closeGameMenu();
  renderSettings();
  showScreen('settings');
}

function closeSettings() {
  const target = screenBeforeSettings && screenBeforeSettings !== 'settings'
    ? screenBeforeSettings
    : 'register';
  showScreen(target);
  if (target === 'game') updatePowerUI();
  if (target === 'categories') updateResumeBanner();
}

function renderRoundLength() {
  document.querySelectorAll('[data-round-length]').forEach(btn => {
    const active = Number(btn.dataset.roundLength) === selectedRoundLength;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function setRoundLength(value) {
  const next = Number(value);
  if (!ROUND_LENGTH_OPTIONS.includes(next)) return;
  selectedRoundLength = next;
  renderRoundLength();
  playGameSound('toggle');
}

async function finishRoundFromMenu() {
  closeGameMenu();
  finishRound();
}

async function savePinFromSettings() {
  const input = document.getElementById('input-pin');
  const pin = (input && input.value ? input.value : '').trim();
  if (!/^\d{4,6}$/.test(pin)) {
    await uiAlert('PIN inválido', 'Use de 4 a 6 dígitos numéricos.', 'Ok');
    if (input) input.focus();
    return;
  }
  const settings = loadSettings();
  saveSettings({ ...settings, pinEnabled: true, pinHash: hashPin(pin) });
  if (input) input.value = '';
  renderSettings();
}

async function removePinFromSettings() {
  const ok = await uiConfirm(
    'Remover PIN?',
    'O app deixará de pedir PIN ao abrir neste aparelho.',
    { confirmText: 'Remover', cancelText: 'Manter' }
  );
  if (!ok) return;
  const settings = loadSettings();
  saveSettings({ ...settings, pinEnabled: false, pinHash: null });
  renderSettings();
}

function showPinLock() {
  const settings = loadSettings();
  const lock = document.getElementById('pin-lock');
  if (!lock || !settings.pinEnabled || !settings.pinHash) return;
  const input = document.getElementById('pin-unlock-input');
  const error = document.getElementById('pin-lock-error');
  if (error) error.textContent = '';
  if (input) input.value = '';
  lock.classList.remove('hidden');
  document.body.classList.add('pin-locked');
  if (input) setTimeout(() => input.focus(), 50);
}

function tryUnlockPin() {
  const lock = document.getElementById('pin-lock');
  const input = document.getElementById('pin-unlock-input');
  const error = document.getElementById('pin-lock-error');
  const pin = (input && input.value ? input.value : '').trim();

  if (verifyPin(pin)) {
    if (lock) lock.classList.add('hidden');
    document.body.classList.remove('pin-locked');
    if (input) input.value = '';
    if (error) error.textContent = '';
    return;
  }

  if (error) error.textContent = 'PIN incorreto. Tente de novo.';
  if (input) {
    input.value = '';
    input.focus();
  }
  if (lock) {
    lock.classList.remove('shake');
    void lock.offsetWidth;
    lock.classList.add('shake');
  }
  playGameSound('error');
}

// ===== EVENTOS =====
document.getElementById('btn-add-player').addEventListener('click', async () => {
  const nameInput = document.getElementById('input-name');
  const gender = document.getElementById('select-gender').value;
  const orientation = document.getElementById('select-orientation').value;
  if (await addPlayer(nameInput.value, gender, orientation)) {
    nameInput.value = '';
    document.getElementById('select-gender').value = '';
    document.getElementById('select-orientation').value = '';
  }
  nameInput.focus();
});

document.getElementById('btn-nav-jogadores').addEventListener('click', () => {
  renderRegistration();
  showScreen('register');
});

function handleSecretKeydown(event) {
  if (!activeSecret) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    if (activeSecret.revealed) hideSecretReveal();
    else closeSecretModal();
    return;
  }
  if (event.key === 'Tab') {
    const { handoff, reveal } = secretOverlayVisible();
    trapFocusIn(reveal || handoff, event);
  }
}

document.addEventListener('keydown', handleSecretKeydown);

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && powerSheetOpen) {
    event.preventDefault();
    closePowerSheet();
  } else if (event.key === 'Escape') {
    closeGameMenu();
  }
});

document.getElementById('btn-nav-settings').addEventListener('click', openSettings);
document.getElementById('btn-settings-back').addEventListener('click', closeSettings);
document.getElementById('btn-toggle-sounds').addEventListener('click', toggleSoundsSetting);
document.getElementById('btn-toggle-adult').addEventListener('click', toggleAdultsSetting);
document.getElementById('btn-toggle-powers').addEventListener('click', togglePowersSetting);
document.getElementById('btn-toggle-round-rules').addEventListener('click', toggleRoundRulesSetting);
document.getElementById('btn-save-pin').addEventListener('click', savePinFromSettings);
document.getElementById('btn-remove-pin').addEventListener('click', removePinFromSettings);
document.getElementById('btn-pin-unlock').addEventListener('click', tryUnlockPin);

document.querySelectorAll('[data-power]').forEach(btn => {
  btn.addEventListener('click', () => usePower(btn.dataset.power));
});
document.getElementById('btn-power-sheet').addEventListener('click', openPowerSheet);
document.getElementById('btn-power-close').addEventListener('click', closePowerSheet);
document.getElementById('power-sheet-backdrop').addEventListener('click', closePowerSheet);
document.getElementById('round-rule').addEventListener('click', toggleRoundRuleOpen);
document.getElementById('btn-game-menu').addEventListener('click', toggleGameMenu);
document.getElementById('btn-end-round').addEventListener('click', finishRoundFromMenu);
document.getElementById('btn-game-settings').addEventListener('click', () => {
  closeGameMenu();
  openSettings();
});
document.getElementById('btn-game-exit').addEventListener('click', requestExitGame);
document.getElementById('btn-resume-game').addEventListener('click', () => {
  if (!resumeSavedRound()) updateResumeBanner();
});
document.getElementById('btn-resume-game-register').addEventListener('click', () => {
  if (!resumeSavedRound()) updateResumeBanner();
});
document.getElementById('btn-play-again').addEventListener('click', playAgain);
document.getElementById('btn-change-categories').addEventListener('click', goToCategories);
document.getElementById('btn-change-crew').addEventListener('click', goToRegisterFromResult);
document.getElementById('btn-secret-show').addEventListener('click', showSecretReveal);
document.getElementById('btn-secret-cancel').addEventListener('click', closeSecretModal);
document.getElementById('btn-secret-complete').addEventListener('click', completeCard);
document.getElementById('btn-secret-skip').addEventListener('click', skipCard);
document.getElementById('btn-secret-hide').addEventListener('click', hideSecretReveal);

document.getElementById('pin-unlock-input').addEventListener('keydown', event => {
  if (event.key === 'Enter') tryUnlockPin();
});
document.getElementById('input-pin').addEventListener('keydown', event => {
  if (event.key === 'Enter') savePinFromSettings();
});

['pin-unlock-input', 'input-pin'].forEach(id => {
  const input = document.getElementById(id);
  if (input) {
    input.addEventListener('input', () => {
      input.value = input.value.replace(/\D/g, '').slice(0, 6);
    });
  }
});

document.getElementById('btn-go-categories').addEventListener('click', startGame);
document.getElementById('btn-play-selected').addEventListener('click', startSelectedCategories);
document.getElementById('btn-select-all').addEventListener('click', toggleAllCategories);
document.getElementById('btn-random-category').addEventListener('click', randomCategory);
document.getElementById('btn-next-card').addEventListener('click', completeCard);
document.getElementById('btn-skip-card').addEventListener('click', skipCard);
document.querySelectorAll('[data-round-length]').forEach(btn => {
  btn.addEventListener('click', () => setRoundLength(btn.dataset.roundLength));
});

document.getElementById('input-name').addEventListener('keydown', event => {
  if (event.key === 'Enter') document.getElementById('btn-add-player').click();
});

// Permite digitar Enter no nome e já cadastrar o jogador; os selects continuam navegáveis.

// ===== INICIALIZAÇÃO =====
document.addEventListener('DOMContentLoaded', () => {
  cleanupLegacyRelationships();
  renderRegistration();
  renderRoundLength();
  renderSettings();
  updatePowerUI();
  showPinLock();

  if (!resumeSavedRound()) {
    renderCategories();
    const gs = loadGameState();
    const active = Array.isArray(gs.activeCategories)
      ? gs.activeCategories.filter(idx => CHALLENGES_DATA[idx])
      : [];
    if (active.length) {
      document.getElementById('game-category-name').textContent = gameTitleFor(active);
    }
  }
  updateResumeBanner();
});

// Persistência ao sair/minimizar a aba, só se houver rodada em andamento.
function saveActiveRoundIfAny() {
  const gs = loadGameState();
  if (Array.isArray(gs.activeCategories) && gs.activeCategories.length && !gs.finished) {
    saveGameState(gs);
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveActiveRoundIfAny();
});
window.addEventListener('pagehide', saveActiveRoundIfAny);
