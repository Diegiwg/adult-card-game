// ===== ESTADO GLOBAL =====
let players = loadPlayers();
const CHALLENGES_DATA = loadChallenges();
const MAX_CARDS_ON_STACK = 5;

// Paleta "Doce Ameixa" (cores claras, contraste AA com tinta escura).
const CATEGORY_COLORS = ['#A7C7E7', '#F4A6B8', '#A9C484', '#D3CDD1', '#FCDFE1'];
const CATEGORY_ICONS = ['🛡️', '💖', '🧭', '💌', '⭐'];

let currentCardIndex = -1;

/** Mostra uma tela, escondendo todas as outras. */
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById(`screen-${name}`);
  if (target) target.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'auto' });
}

/** Renderiza a lista de jogadores e o contador do topo. */
function renderRegistration() {
  const list = document.getElementById('players-list');
  if (!list) return;

  if (players.length === 0) {
    list.innerHTML = '<li class="player-item player-empty">(nenhum jogador ainda)</li>';
  } else {
    list.innerHTML = players.map((p, idx) => `
      <li class="player-item">
        <span class="player-name">${escapeHtml(p.name)}</span>
        <span class="player-meta">${p.gender ? escapeHtml(p.gender) : '—'} · ${p.orientation ? escapeHtml(p.orientation) : '—'}</span>
        <button class="icon-btn" aria-label="Remover ${escapeHtml(p.name)}" onclick="removePlayer(${idx})">✕</button>
      </li>
    `).join('');
  }

  document.getElementById('player-count-display').textContent =
    `${players.length} jogador${players.length === 1 ? '' : 'es'}`;

  const setupBtn = document.getElementById('btn-go-setup');
  if (setupBtn) setupBtn.disabled = players.length < 2;
}

/** Remove um jogador e limpa relações que envolviam ele. */
function removePlayer(idx) {
  const p = players[idx];
  if (!p || !confirm(`Remover ${p.name} do jogo?`)) return;

  players.splice(idx, 1);
  savePlayers(players);
  saveRelationships(loadRelationships().filter(r => r.a !== p.name && r.b !== p.name));
  renderRegistration();
  renderSetup();
}

/** Adiciona um novo jogador. */
function addPlayer(name, gender, orientation) {
  if (!name.trim()) {
    alert('Digite um nome!');
    return false;
  }
  players.push({ id: Date.now(), name: name.trim(), gender, orientation });
  savePlayers(players);
  renderRegistration();
  return true;
}

/** Renderiza os vínculos de cada jogador: tipos, múltiplos links e simetria. */
function renderSetup() {
  const container = document.getElementById('relationships-container');
  if (!container) return;

  if (players.length < 2) {
    container.innerHTML = '<p class="hint-box">Cadastre pelo menos 2 jogadores para definir as relações.</p>';
    return;
  }

  container.innerHTML = players.map((p, idx) => {
    const rels = relationshipsFor(p.name);
    const chips = rels.length
      ? rels.map(r => {
          const other = otherPerson(r, p.name);
          return `<span class="rel-chip">${REL_TYPES[r.type]} ${escapeHtml(other)}${r.external ? '<small> (fora do jogo)</small>' : ''}<button class="rel-chip-remove" aria-label="Remover vínculo com ${escapeHtml(other)}" onclick="removeRel(${Number(r.id)})">✕</button></span>`;
        }).join('')
      : '<span class="rel-chip rel-chip-empty">solteiro(a) por enquanto</span>';

    const targets = ['<option value="solteiro">Escolha alguém...</option>']
      .concat(players.filter((_, i) => i !== idx).map(other =>
        `<option value="${escapeHtml(other.name)}">${escapeHtml(other.name)}</option>`
      ))
      .concat('<option value="__external__">➕ Alguém de fora do jogo</option>');

    return `
      <div class="relationship-card">
        <div class="relationship-head">
          <span class="relationship-label">${escapeHtml(p.name)}</span>
          <span class="relationship-status">${rels.length} vínculo${rels.length === 1 ? '' : 's'}</span>
        </div>
        <div class="relationship-links">${chips}</div>
        <div class="relationship-add">
          <select aria-label="Tipo de relação de ${escapeHtml(p.name)}" id="rel-type-${idx}">
            ${Object.entries(REL_TYPES).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}
          </select>
          <select aria-label="Com quem ${escapeHtml(p.name)} se relaciona" id="rel-target-${idx}" onchange="toggleExternal(${idx})">${targets.join('')}</select>
          <input type="text" id="rel-external-${idx}" class="hidden" placeholder="Nome de quem não joga" maxlength="24" />
          <button class="btn btn-small" type="button" onclick="addRelFor(${idx})">+ Adicionar vínculo</button>
        </div>
      </div>`;
  }).join('');
}

/** Mostra o campo de nome quando o vínculo é com alguém de fora do jogo. */
function toggleExternal(playerIdx) {
  const input = document.getElementById(`rel-external-${playerIdx}`);
  const target = document.getElementById(`rel-target-${playerIdx}`);
  if (input && target) input.classList.toggle('hidden', target.value !== '__external__');
}

/** Cria o vínculo. Com outro jogador cadastrado, ele aparece para os dois lados. */
function addRelFor(playerIdx) {
  const p = players[playerIdx];
  if (!p) return;

  const type = document.getElementById(`rel-type-${playerIdx}`).value;
  const target = document.getElementById(`rel-target-${playerIdx}`).value;

  if (target === 'solteiro') {
    alert('Escolha com quem criar o vínculo.');
    return;
  }

  let other;
  let external = false;
  if (target === '__external__') {
    const input = document.getElementById(`rel-external-${playerIdx}`);
    other = input.value.trim();
    external = true;
    if (!other) {
      alert('Digite o nome de quem não está no jogo.');
      input.focus();
      return;
    }
  } else {
    other = target;
  }

  addRelationship(p.name, other, type, external);
  renderSetup();
}

/** Remove um vínculo (registro único, some dos dois lados). */
function removeRel(id) {
  removeRelationship(id);
  renderSetup();
}

/** Entra na tela de setup. */
function goToSetup() {
  if (players.length < 2) {
    alert('Cadastre pelo menos 2 jogadores!');
    return;
  }
  renderSetup();
  showScreen('setup');
}

/** Entra na tela de categorias. */
function startGame() {
  if (players.length < 2) {
    alert('Precisa de pelo menos 2 jogadores!');
    return;
  }
  saveGameState({ currentCategory: -1, round: 0 });
  renderCategories();
  showScreen('categories');
}

/** Renderiza o grid de categorias. */
function renderCategories() {
  const container = document.getElementById('categories-grid');
  if (!container) return;

  if (!CHALLENGES_DATA.length) {
    container.innerHTML = '<p class="hint-box">Ops! O banco de desafios não carregou. Recarregue a página.</p>';
    return;
  }

  container.innerHTML = CHALLENGES_DATA.map((cat, idx) => {
    const min = cat.minPlayers || 2;
    const available = getEligibleCards(idx).length;
    const locked = players.length < min || available === 0;
    const icon = cat.consent ? '🔞' : CATEGORY_ICONS[idx % CATEGORY_ICONS.length];
    const countLabel = players.length < min
      ? `mín. ${min} jogadores`
      : available === 0 ? 'sem cartas liberadas' : `${available} desafios`;
    return `
      <button class="category-card${locked ? ' category-locked' : ''}" style="--cat-color:${CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}" ${locked ? 'disabled' : `onclick="startGameCategory(${idx})"`}>
        <span class="category-emoji">${icon}</span>
        <span class="category-name">${escapeHtml(cat.name)}</span>
        <span class="category-desc">${escapeHtml(cat.description)}</span>
        <span class="category-count">${countLabel}</span>
      </button>`;
  }).join('');
}

/** Participantes de uma carta, escolhidos em rodízio para ninguém ficar de fora. */
function participantsForCard(template, cardIndex) {
  const found = [...String(template).matchAll(/\{p([1-9])\}/g)].map(m => Number(m[1]));
  const count = Math.max(2, found.length ? Math.max(...found) : 2);
  if (!players.length) return [];

  const list = [];
  for (let i = 0; i < count; i++) {
    list.push(players[(cardIndex + i) % players.length]);
  }
  return list;
}

/** Uma carta só aparece se seus requisitos de pessoas/vínculo forem atendidos. */
function isCardAllowed(card, rels) {
  const req = card && card.requires ? card.requires : {};
  if (players.length < (req.minPlayers || 2)) return false;

  if (Array.isArray(req.relations) && req.relations.length) {
    const names = new Set(players.map(p => p.name));
    return rels.some(r => !r.external &&
      req.relations.includes(r.type) && names.has(r.a) && names.has(r.b));
  }
  return true;
}

/** Cartas liberadas da categoria, com nomes já substituídos e índice original. */
function getEligibleCards(categoryIndex) {
  const data = CHALLENGES_DATA[categoryIndex];
  if (!data || !Array.isArray(data.cards)) return [];

  const rels = loadRelationships();
  const allNames = players.map(p => p.name);

  return data.cards
    .map((raw, index) => ({ index, raw, text: typeof raw === 'string' ? raw : (raw && raw.text) || '' }))
    .filter(entry => isCardAllowed(entry.raw, rels))
    .map(entry => ({
      index: entry.index,
      text: substituteChallenge(entry.text, participantsForCard(entry.text, entry.index), allNames)
    }));
}

/** Compatibilidade: texto das cartas liberadas, em ordem. */
function getCardsForCategory(categoryIndex) {
  return getEligibleCards(categoryIndex).map(entry => entry.text);
}

/** PRNG determinístico (mulberry32) para embaralhar com seed. */
function mulberry32(seed) {
  return function () {
    let t = seed + 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Embaralha os índices pela seed e joga as cartas recentes para o fim do baralho. */
function buildDeck(categoryIndex, seed) {
  if (!CHALLENGES_DATA[categoryIndex]) return [];

  const indices = getEligibleCards(categoryIndex).map(entry => entry.index);
  const random = mulberry32(seed >>> 0);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const recent = new Set(loadHistory()[String(categoryIndex)] || []);
  return [
    ...indices.filter(i => !recent.has(i)),
    ...indices.filter(i => recent.has(i))
  ];
}

/** Cria um elemento de carta. */
function createCardElement(challengeText, cardIndex, categoryIndex) {
  const cardEl = document.createElement('article');
  cardEl.className = 'card';
  cardEl.dataset.cardIndex = String(cardIndex);
  cardEl.style.setProperty('--card-accent', CATEGORY_COLORS[categoryIndex % CATEGORY_COLORS.length]);

  const categoryName = CHALLENGES_DATA[categoryIndex]
    ? escapeHtml(CHALLENGES_DATA[categoryIndex].name) : 'Desafio';

  const raw = CHALLENGES_DATA[categoryIndex].cards[cardIndex];
  const template = typeof raw === 'string' ? raw : (raw && raw.text) || '';
  const pair = participantsForCard(template, cardIndex);
  const playersLabel = [...new Set(pair.filter(Boolean).map(p => p.name))].map(escapeHtml).join(' + ');
  const rel = pair[0] && pair[1] ? relationshipBetween(pair[0].name, pair[1].name) : null;
  const relLabel = rel ? ` · ${REL_TYPES[rel.type]}` : '';

  const req = raw && raw.requires;
  const reqLabel = req
    ? req.relations
      ? `🔒 requer ${req.relations.map(t => (REL_TYPES[t] || t).split(' ').pop()).join(' ou ')}`
      : `🔒 ${req.minPlayers}+ pessoas`
    : '';

  cardEl.classList.add('is-dealing');
  cardEl.innerHTML = `
    <div class="card-inner">
      <div class="card-front">
        <span class="card-emoji">🃏</span>
        <span class="card-front-label">${categoryName}</span>
        <span class="card-front-hint">a carta tá escolhendo…</span>
      </div>
      <div class="card-back">
        <span class="card-kicker">DESAFIO ${cardIndex + 1}${reqLabel ? ` · ${reqLabel}` : ''}</span>
        <p class="challenge-text">${escapeHtml(challengeText)}</p>
        <span class="card-players">👉 ${playersLabel}${relLabel}</span>
        <span class="card-safe-hint">pular é parte do jogo, sem drama 🙈</span>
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

/** Revela a carta e libera os botões de reação. */
function revealCard(cardEl) {
  if (cardEl.dataset.revealed === '1') return;
  cardEl.dataset.revealed = '1';
  cardEl.classList.remove('is-dealing');
  cardEl.classList.add('flipped');

  if (navigator.vibrate) navigator.vibrate(35);

  const container = document.getElementById('card-stack-container');
  Array.from(container.children).forEach(other => {
    if (other !== cardEl) other.classList.add('is-past');
  });

  const total = getCardsForCategory(loadGameState().currentCategory).length;
  document.getElementById('btn-next-card').classList.remove('hidden');
  document.getElementById('btn-skip-card').classList.remove('hidden');
  document.getElementById('round-counter').textContent = `Rodada ${currentCardIndex + 1} de ${total}`;
  setGameToast(['Boa! Bora ver o que vem 😄', 'Essa vai boa… 👀', 'Respira, é só um jogo! 💖'][currentCardIndex % 3]);
  updateProgress(currentCardIndex + 1, total);
}

/** Microcopy divertida durante a rodada. */
function setGameToast(text) {
  const toast = document.getElementById('game-toast');
  if (toast) toast.textContent = text;
}

/** Pula a carta sem culpa e segue o jogo. */
function skipCard() {
  if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
  setGameToast('Passou! Sem nota, sem drama 🙈');
  drawNextCard();
}

/** Atualiza a barra de progresso em blocos. */
function updateProgress(current, total) {
  const fill = document.getElementById('progress-fill');
  const label = document.getElementById('progress-label');
  if (fill) fill.style.width = `${Math.round((current / total) * 100)}%`;
  if (label) label.textContent = `${current}/${total}`;
}

/** Reinicia o stack e sortea a primeira carta da categoria. */
function startRound(categoryIndex) {
  const container = document.getElementById('card-stack-container');
  container.innerHTML = '';
  currentCardIndex = -1;
  document.getElementById('btn-next-card').classList.add('hidden');
  document.getElementById('btn-skip-card').classList.add('hidden');
  setGameToast('Sorteando a primeira carta… 🎴');
  updateProgress(0, getEligibleCards(categoryIndex).length);

  // Seed baseada no timestamp: cada rodada tem uma ordem nova, salva no state.
  const seed = Date.now() + Math.floor(Math.random() * 1000);
  saveGameState({
    currentCategory: categoryIndex,
    round: 0,
    seed,
    deck: buildDeck(categoryIndex, seed)
  });
  drawNextCard();
}

/** Inicia uma categoria específica. */
function startGameCategory(categoryIndex) {
  const cat = CHALLENGES_DATA[categoryIndex];
  if (!cat) return;

  const min = cat.minPlayers || 2;
  if (players.length < min) {
    alert(`Esse deck precisa de pelo menos ${min} jogadores.`);
    return;
  }
  if (cat.consent && !confirm(
    'Deck 18+: todo mundo aqui está de boa com desafios ousados? ' +
    'Qualquer pessoa pode passar, baixar o tom ou parar quando quiser, sem explicação.'
  )) return;

  if (!getEligibleCards(categoryIndex).length) {
    alert('Nenhuma carta liberada. Cadastre mais jogadores ou defina vínculos (namoro/casado) na tela de relações.');
    return;
  }

  saveGameState({ currentCategory: categoryIndex, round: 0 });
  document.getElementById('game-category-name').textContent = CHALLENGES_DATA[categoryIndex].name;
  document.getElementById('btn-reset-game').classList.remove('hidden');
  showScreen('game');
  startRound(categoryIndex);
}

/** Escolhe uma categoria aleatória. */
function randomCategory() {
  const available = CHALLENGES_DATA
    .map((cat, idx) => idx)
    .filter(idx => players.length >= (CHALLENGES_DATA[idx].minPlayers || 2)
      && getEligibleCards(idx).length > 0);
  if (!available.length) return;
  startGameCategory(available[Math.floor(Math.random() * available.length)]);
}

/** Desenha a próxima carta do stack. */
function drawNextCard() {
  const container = document.getElementById('card-stack-container');
  const categoryIndex = loadGameState().currentCategory;

  if (typeof categoryIndex !== 'number' || categoryIndex < 0) {
    goToCategories();
    return;
  }

  const gs = loadGameState();
  const eligible = getEligibleCards(categoryIndex);
  if (currentCardIndex + 1 >= eligible.length) {
    if (navigator.vibrate) navigator.vibrate([40, 60, 90]);
    showScreen('result');
    return;
  }

  document.getElementById('btn-next-card').classList.add('hidden');
  document.getElementById('btn-skip-card').classList.add('hidden');
  setGameToast('A carta tá escolhendo… 🎴');

  currentCardIndex += 1;
  const deck = Array.isArray(gs.deck) && gs.deck.length
    ? gs.deck
    : eligible.map(entry => entry.index);
  const cardIndex = deck[currentCardIndex];
  const entry = eligible.find(item => item.index === cardIndex) || eligible[currentCardIndex];
  const cardEl = createCardElement(entry.text, entry.index, categoryIndex);
  container.appendChild(cardEl);
  recordCardDrawn(categoryIndex, cardIndex);

  while (container.children.length > MAX_CARDS_ON_STACK) {
    container.removeChild(container.firstElementChild);
  }

  // Revelação automática após meio segundo; o toque na carta antecipa a revelação.
  cardEl._revealTimer = setTimeout(() => {
    cardEl._revealTimer = null;
    revealCard(cardEl);
  }, 550);

  saveGameState({ ...gs, round: currentCardIndex + 1 });
}

/** Volta para categorias e limpa a partida atual. */
function goToCategories() {
  const container = document.getElementById('card-stack-container');
  if (container) container.innerHTML = '';
  currentCardIndex = -1;
  saveGameState({ currentCategory: -1, round: 0 });
  document.getElementById('btn-reset-game').classList.add('hidden');
  document.getElementById('btn-next-card').classList.add('hidden');
  document.getElementById('btn-skip-card').classList.add('hidden');
  renderCategories();
  showScreen('categories');
}

/** Reinicia tudo, mantendo jogadores e relações. */
function resetGame() {
  if (confirm('Reiniciar a partida? Jogadores e relações serão mantidos.')) goToCategories();
}

// ===== EVENTOS =====
document.getElementById('btn-add-player').addEventListener('click', () => {
  const nameInput = document.getElementById('input-name');
  const gender = document.getElementById('select-gender').value;
  const orientation = document.getElementById('select-orientation').value;
  if (addPlayer(nameInput.value, gender, orientation)) {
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

document.getElementById('btn-go-setup').addEventListener('click', goToSetup);
document.getElementById('btn-start-game').addEventListener('click', startGame);
document.getElementById('btn-random-category').addEventListener('click', randomCategory);
document.getElementById('btn-next-card').addEventListener('click', drawNextCard);
document.getElementById('btn-skip-card').addEventListener('click', skipCard);
document.getElementById('btn-reset-game').addEventListener('click', resetGame);
document.getElementById('btn-back-categories').addEventListener('click', goToCategories);

document.getElementById('input-name').addEventListener('keydown', event => {
  if (event.key === 'Enter') document.getElementById('btn-add-player').click();
});

// Permite digitar Enter no nome e já cadastrar o jogador; os selects continuam navegáveis.

// ===== INICIALIZAÇÃO =====
document.addEventListener('DOMContentLoaded', () => {
  renderRegistration();
  renderCategories();
  renderSetup();

  const gs = loadGameState();
  if (typeof gs.currentCategory === 'number' && CHALLENGES_DATA[gs.currentCategory]) {
    document.getElementById('game-category-name').textContent = CHALLENGES_DATA[gs.currentCategory].name;
  }
});

// Persistência automática enquanto o jogo está ativo.
setInterval(() => {
  const gs = loadGameState();
  if (typeof gs.currentCategory === 'number' && gs.currentCategory >= 0) saveGameState(gs);
}, 5000);
