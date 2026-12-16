# Desafios & Perguntas 🎴

Jogo de cartas web para casal e amigos, em português do Brasil. É uma SPA estática: **abra `index.html` no navegador** e jogue. Sem framework, sem build, sem servidor obrigatório.

> Jogo online: https://diegiwg.github.io/adult-card-game/ · Repositório: https://github.com/Diegiwg/adult-card-game
>
> **Aviso:** contém conteúdo adulto explícito (18+), linguagem sexual explícita e fetiches, sempre consensual e com direito de passar, pausar ou usar palavra de segurança. Não é adequado para menores.

## Como jogar

1. **Cadastre jogadores** (nome, gênero, orientação) — mínimo 2, máximo 10.
2. **Escolha as categorias**: a tela é dividida em **Clássicos** e **+18**. Selecione uma, várias para montar um mix ou todas de uma vez; o botão "Surpresa!" sorteia uma categoria disponível.
3. **Toque na carta** para revelar o desafio. **"Fiz, próxima"** dá **+1 ponto** e aumenta a sequência; **"Passo essa"** custa **-1 ponto** e zera a sequência.
4. Ao terminar o baralho, tela de fim de jogo com placar final, feitas/passadas, melhor sequência e um título de desempenho.

Tudo fica salvo no `localStorage` (`cardgame_players`, `cardgame_gamestate`, `cardgame_history`). A chave antiga de relações é removida automaticamente.

## Conteúdo

- **251 desafios** nas 5 categorias clássicas (Cavaleiros, Damas, Aventureiros, Românticos, Desafiadores).
- **150 desafios** no deck **Picantes 18+** (o deck adulto original).
- **72 desafios** no deck **Fetiches 18+**: cuckold, cuckqueen, exibição, voyeurismo, massagens, dominação leve, podolatria e brinquedos.
- **72 desafios** no deck **Explícitos 18+**: oral, masturbação, dedos, penetração, anal, edging e gozadas.
- **60 desafios** no deck **Grupal & Sem Limites 18+**: correntes de oral, orgias, DP, gangue, troca de casais, chuva dourada opcional e rodízios.
- **Total: 605 cartas únicas**, para **2 a 10 pessoas**, com nomes reais substituídos nos templates `{p1}` a `{p10}` e `{todos}`.
- Cada carta tem apenas requisito de quantidade (`requires.minPlayers`). Não existe filtro de relação, gênero ou orientação: qualquer combinação de jogadores pode cair, desde que haja pessoas suficientes.
- Os participantes de cada carta são sorteados de forma independente pela seed da partida.
- Os textos explícitos usam o gênero cadastrado de cada jogador para concordar os termos (`pau`/`buceta`, `seios`/`peito`, `clitóris`/`glande` e adjetivos como `exibido`/`exibida`).
- Cada categoria tem tema visual próprio nas cartas: cor, padrão de fundo, emoji e animação de entrada diferentes (especialmente perceptível no mix).
- Os decks adultos têm aviso de consentimento antes de iniciar; qualquer pessoa pode passar, baixar o tom, pausar ou parar quando quiser.

## Baralho sem repetição

Cada partida/mix cria uma seed com o **timestamp atual (`Date.now()`)**, embaralha as cartas com `mulberry32` e salva a ordem e os participantes sorteados no estado do jogo (sobrevive a reload). As cartas usadas recentemente são empurradas para o fim do baralho via `cardgame_history`, evitando repetição entre rodadas.

## Design

Tema pixel art claro "Doce Ameixa" — fundo `#FFF7F2`, superfície `#FFFDFB`, contorno `#5B4A63`, rosa `#F4A6B8`, azul `#A7C7E7`, verde `#A9C484`, tinta `#3A2E3A`. Sombras duras, cantos retos, scanlines discretas, fontes Press Start 2P (títulos) e Atkinson Hyperlegible (texto) carregadas do Google Fonts (sem conexão, usa fallback do sistema — o jogo continua funcionando). Layout adaptativo: 2 colunas no celular, 3 no tablet e 4 no desktop. Respeita `prefers-reduced-motion` e permite zoom. Referências em [`docs/ux-references.md`](docs/ux-references.md).

## Arquivos

| Arquivo | Função |
|---|---|
| `index.html` | Shell SPA com as telas e os scripts |
| `css/style.css` | Tema pixel art responsivo, seleção de categorias e animação de flip |
| `js/storage.js` | localStorage, substituição de placeholders e histórico |
| `js/modal.js` | Modal pixel art de avisos e confirmações (sem `alert`/`confirm` nativos) |
| `js/app.js` | Navegação, cadastro, categorias, mix, baralho e cartas |
| `data/challenges.js` | 251 desafios clássicos |
| `data/challenges-adulto.js` | 150 desafios adultos (`Picantes 18+`) |
| `data/challenges-fetiches.js` | 204 desafios adultos (`Fetiches`, `Explícitos` e `Grupal & Sem Limites`) |

## Testes

O fluxo completo foi verificado localmente no Chromium (cadastro de 2 e 10 jogadores, limite de 10, 9 categorias separadas em Clássicos e +18, seleção múltipla/mix/todas, filtro por `minPlayers`, combinações independentes de participantes, suporte a `{p10}`, textos adaptados ao gênero cadastrado, seed com timestamp, placar com +1/-1 e sequência, temas/animações por categoria, persistência do deck, revelação, próxima, skip, fim de jogo com resumo e jogar de novo), sem erros de console. O modal pixel art substitui `alert`/`confirm` nativos em avisos, consentimento 18+, remoção de jogador e reinício. O layout responsivo foi conferido visualmente em desktop e mobile (390×844).

## Deploy

GitHub Pages: publicar a raiz do repositório (o `index.html` é a entrada). Também funciona em qualquer servidor estático.
