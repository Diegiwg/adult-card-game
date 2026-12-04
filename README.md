# Desafios & Perguntas 🎴

Jogo de cartas web para casal e amigos, em português do Brasil. É uma SPA estática: **abra `index.html` no navegador** e jogue. Sem framework, sem build, sem servidor obrigatório.

> Jogo online: https://diegiwg.github.io/adult-card-game/ · Repositório: https://github.com/Diegiwg/adult-card-game
>
> **Aviso:** contém conteúdo adulto (18+), consensual e sem nudez. Não é adequado para menores.

## Como jogar

1. **Cadastre jogadores** (nome, gênero, orientação) — mínimo 2.
2. **Defina relações**: cada jogador pode ter vários vínculos (`namoro`, `casado`, `amizade`), inclusive com alguém de fora do jogo. Um vínculo entre dois jogadores cadastrados aparece automaticamente nos dois lados.
3. **Escolha uma categoria** (ou "Surpresa").
4. **Toque na carta** para revelar o desafio. Use **"Fiz, próxima"** ou **"Passo essa"** — pular não tem penalty.
5. Ao terminar a categoria, tela de fim de jogo com opção de jogar de novo.

Tudo fica salvo no `localStorage` (`cardgame_players`, `cardgame_relationships`, `cardgame_gamestate`, `cardgame_history`).

## Conteúdo

- **251 desafios** nas 5 categorias clássicas (Cavaleiros, Damas, Aventureiros, Românticos, Desafiadores).
- **95 desafios** em **um único deck adulto (18+)**, com cartas para **1, 2, 3, 4 ou N pessoas**.
- **Total: 346 cartas únicas**, todas com nomes reais substituídos nos templates `{p1}` a `{p4}` e `{todos}`.
- Cada carta adulta tem um requisito (`requires`): `minPlayers` (mínimo de pessoas) ou `relations` (exige vínculo de namoro/casado entre jogadores do jogo). Cartas que não atendem aos requisitos **não aparecem**.
- O deck adulto tem aviso de consentimento antes de iniciar; qualquer pessoa pode passar, baixar o tom ou parar quando quiser.

## Baralho sem repetição

Cada rodada cria uma **seed baseada em `Date.now()`**, embaralha os índices com `mulberry32` e salva a ordem no estado do jogo (sobrevive a reload). As cartas usadas recentemente são empurradas para o fim do baralho via `cardgame_history`, evitando repetição entre rodadas.

## Design

Tema pixel art claro "Doce Ameixa" — fundo `#FFF7F2`, superfície `#FFFDFB`, contorno `#5B4A63`, rosa `#F4A6B8`, azul `#A7C7E7`, verde `#A9C484`, tinta `#3A2E3A`. Sombras duras, cantos retos, scanlines discretas, fontes Press Start 2P (títulos) e Atkinson Hyperlegible (texto) carregadas do Google Fonts (sem conexão, usa fallback do sistema — o jogo continua funcionando). Layout adaptativo: 2 colunas no celular, 3 no tablet e 4 no desktop. Respeita `prefers-reduced-motion` e permite zoom. Referências em [`docs/ux-references.md`](docs/ux-references.md).

## Arquivos

| Arquivo | Função |
|---|---|
| `index.html` | Shell SPA com as 5 telas e os scripts |
| `css/style.css` | Tema pixel art responsivo e animação de flip |
| `js/storage.js` | localStorage, relações, substituição de placeholders e histórico |
| `js/app.js` | Navegação, cadastro, vínculos, categorias, baralho e cartas |
| `data/challenges.js` | 251 desafios clássicos |
| `data/challenges-adulto.js` | 95 desafios adultos para 1..N pessoas, com `requires` por carta |

## Testes

O fluxo completo foi verificado com jsdom (cadastro, vínculos simétricos, 6 categorias, filtro por relacionamento, placeholders, seed/baralho, revelação, skip, fim de jogo) e visualmente no Chrome DevTools em viewport mobile (375×812) e desktop (1440×900).

## Deploy

GitHub Pages: publicar a raiz do repositório (o `index.html` é a entrada). Também funciona em qualquer servidor estático.
