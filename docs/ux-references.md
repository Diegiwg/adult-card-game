# Referências de UX e design (pesquisa 2026)

Resumo das referências usadas para definir o tema pixel art claro, a UX de revelação de cartas e as regras de consentimento do deck adulto.

## Pixel art + cores claras

| Referência | Uso no projeto |
|---|---|
| https://lospec.com/palette-list/tag/pastel · https://lospec.com/palette-list/pastel-16 | Pastel precisa de um "ink" escuro para não virar sopa — daí o contorno `#5B4A63`. |
| https://coolors.co/palettes/trending/pastel | Paletas pastel e contraste. |
| https://www.stylekit.top/en/styles/pixel-art | Tokens: radius 0, grid 4px, borda 3–4px, `box-shadow: 4px 4px 0`, active = translate + sombra colapsada. |
| https://www.subframe.com/tips/css-pixel-art-examples · https://codefoodpixels.com/blog/2022/01/17/pixelated-rounded-corners-with-css-clip-path/ | Cantos em degraus e sombra dura sem imagens. |
| https://csswitch.github.io/jekyll-pixel-theme/2024/01/22/css-pixel-art-techniques/ | `image-rendering`, grid com `repeating-linear-gradient`, scanlines com `pointer-events: none`. |
| https://fonts.google.com/specimen/Press+Start+2P · https://fonts.google.com/specimen/Atkinson+Hyperlegible | Press Start 2P para rótulos curtos; Atkinson Hyperlegible para o texto das cartas (PT-BR com acentos e legibilidade). |
| https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html · https://webaim.org/resources/contrastchecker/ | Contraste AA: tinta `#3A2E3A` sobre pastel; nunca branco sobre pastel. |

**Paleta "Doce Ameixa":** fundo `#FFF7F2`, superfície `#FFFDFB`, contorno `#5B4A63`, rosa `#F4A6B8`, azul `#A7C7E7`, verde `#A9C484`, tinta `#3A2E3A`, tinta suave `#6D5E70`.

## UX de jogo (casal e grupo)

| Referência | Lição aplicada |
|---|---|
| https://www.smushapp.com/ | Escolha da vibe antes de jogar; intensidade ajustável; ninguém precisa "go first". |
| https://couplestruthdare.com/ · https://cheekydeck.com/ | Um celular, uma carta por vez, "dealt not scrolled"; ações explícitas de saída ("we did it" / "can't do this one"). |
| https://dev.to/dhaval109/designing-games-for-one-shared-phone-7-ux-patterns-from-30-pass-and-play-games-34hp | Ordem de turno justa, autosave a cada ação, funcionar offline, saídas visíveis. |
| https://www.nngroup.com/articles/usability-heuristics-applied-video-games/ · https://www.nngroup.com/articles/empty-state-interface-design | Feedback imediato, "saída de emergência" visível, estados vazios com caminho claro. |
| https://developer.apple.com/design/human-interface-guidelines/patterns/playing-haptics | Haptic leve ao revelar, médio ao concluir; causalidade e moderação. |
| https://developers.google.com/youtube/gaming/playables/certification/best_practices_design | Alvos ≥ 48dp, estados visuais distintos, no máximo 2 fontes e 3–5 cores. |
| https://blog.logrocket.com/ux-design/ui-card-design · https://m3.material.io/components/cards/guidelines | Revelação com antecipação (200–500ms), container transform só para momentos "hero". |

**Aplicado:** carta entregue com anticipate ("a carta tá escolhendo…"), flip de 500ms, vibração na revelação, botões **"Fiz, próxima"** e **"Passo essa"** sempre visíveis após revelar, barra de progresso em blocos, microcopy e `prefers-reduced-motion`.

## Consentimento e conteúdo adulto

| Referência | Lição aplicada |
|---|---|
| https://www.smushapp.com/spicy-couple-games | Dial de intensidade que sobe **e desce**; "pular é uma resposta completa"; duplo cego para desejos. |
| https://dl.acm.org/doi/full/10.1145/3544548.3580911 (CHI 2023) | Consentimento inequívoco, recorrente e negociado antes — não é evento único. |
| https://pickmeupgame.com/blogs/pick-me-up-blog/how-to-play-were-not-really-strangers-a-guide-to-building-meaningful-connections | Regra do skip antes da primeira carta, níveis progressivos, carta final, sem pressão. |
| https://truthordarego.com/blog/extreme-truth-or-dare-questions-for-adults · https://dronkapp.com/pt/verdade-ou-desafio | Estrutura de desafios por número de participantes. |

- **Aplicado:** gate 18+ antes do deck adulto; aviso de que qualquer pessoa pode passar/baixar/parar; todas as cartas adultas trazem saída explícita; requisitos por carta (`minPlayers` e `relations`) impedem que apareçam desafios que não fazem sentido para a configuração atual de jogadores/vínculos.

## Revisão de mesa mobile e imersão (2026)

- **Mesa em tela cheia:** a tela de jogo virou um shell `100dvh` sem scroll de página (chrome curto + HUD em chips + regra recolhível + carta dimensionada pela altura + dock fixa com safe-area), seguindo o padrão “dealt not scrolled” de pass-and-play.
- **Ações no polegar:** Fiz/Passo na dock inferior; coringas em bottom sheet aberta pelo botão 🃏, com custo, saldo e motivo visível (nada de tooltip `title` em botão desabilitado no toque).
- **Ritmo:** duração selecionável (10/20/30/todas), encerrar e ver placar pelo menu `⋯`, retomada de partida e “jogar de novo” nas mesmas categorias.
- **Imersão / copy diegética:** remover tags de sistema do texto das cartas (64 cartas antigas de Picantes tinham `[1 jogador]` etc.), mover metadados para campos estruturados e validar na build; na mesa, evitar “DESAFIO 1”, “1/430”, “pts”, “jogadores” — usar “Carta 1 de 20”, “⭐”, “mesa toda”, “mesa/Config”.
- **Privacidade e acessibilidade:** deck salvo sem o texto das cartas (reidratado no sorteio), overlays com foco preso/restaurado e fundo inerte, “Esconder e voltar”/Esc na carta secreta.
- **Offline de verdade:** fontes `.woff2` locais no repositório, precached no service worker e incluídas no hash do build.
