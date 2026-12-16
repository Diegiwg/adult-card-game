# Desafios & Perguntas 🎴

Jogo de cartas web para casal e amigos, em português do Brasil. É uma SPA estática: **abra `index.html` no navegador** e jogue. Sem framework, sem build, sem servidor obrigatório.

> Jogo online: https://diegiwg.github.io/adult-card-game/ · Repositório: https://github.com/Diegiwg/adult-card-game
>
> **Aviso:** contém conteúdo adulto (18+), consensual e sem nudez. Não é adequado para menores.

## Como jogar

1. **Cadastre jogadores** (nome, gênero, orientação) — mínimo 2.
2. **Escolha as categorias**: selecione uma, várias para montar um mix ou todas de uma vez. O botão "Surpresa!" sorteia uma categoria disponível.
3. **Toque na carta** para revelar o desafio. Use **"Fiz, próxima"** ou **"Passo essa"** — pular não tem penalidade.
4. Ao terminar o baralho, tela de fim de jogo com opção de jogar de novo.

Tudo fica salvo no `localStorage` (`cardgame_players`, `cardgame_gamestate`, `cardgame_history`). A chave antiga de relações é removida automaticamente.

## Conteúdo

- **251 desafios** nas 5 categorias clássicas (Cavaleiros, Damas, Aventureiros, Românticos, Desafiadores).
- **150 desafios** em **um único deck adulto (18+)**, com cartas para **1, 2, 3, 4 ou N pessoas**.
- **Total: 401 cartas únicas**, todas com nomes reais substituídos nos templates `{p1}` a `{p4}` e `{todos}`.
- Cada carta adulta tem apenas um requisito de quantidade (`requires.minPlayers`). Não existe filtro de relação, gênero ou orientação: qualquer combinação de jogadores pode cair, desde que haja pessoas suficientes.
- Os participantes de cada carta são sorteados de forma independente pela seed da partida.
- O deck adulto tem aviso de consentimento antes de iniciar; qualquer pessoa pode passar, baixar o tom ou parar quando quiser.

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
| `js/app.js` | Navegação, cadastro, categorias, mix, baralho e cartas |
| `data/challenges.js` | 251 desafios clássicos |
| `data/challenges-adulto.js` | 150 desafios adultos para 1..N pessoas, com `requires.minPlayers` por carta |

## Testes

O fluxo completo foi verificado localmente no Chromium (cadastro de 2 e 4 jogadores, 6 categorias, seleção múltipla/mix/todas, filtro por `minPlayers`, combinações independentes de participantes, seed com timestamp, persistência do deck, revelação, próxima, skip, fim de jogo e jogar de novo), sem erros de console. O layout responsivo foi conferido visualmente em desktop e mobile.

## Deploy

GitHub Pages: publicar a raiz do repositório (o `index.html` é a entrada). Também funciona em qualquer servidor estático.
