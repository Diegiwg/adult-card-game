# Desafios & Perguntas 🎴

Jogo de cartas web para casal e amigos, em português do Brasil. É uma SPA estática: **abra `index.html` no navegador** e jogue. As cartas ficam em arquivos YAML individuais e um build em Bun gera o array JS estático usado pela página.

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

As categorias e a quantidade de cartas são definidas em `cards/` e o build mostra o total atual; o README não fixa números para não ficar desatualizado a cada carta nova.

- **Clássicos**: Cavaleiros, Damas, Aventureiros, Românticos e Desafiadores.
- **Picantes 18+**: o deck adulto original.
- **Fetiches 18+**: cuckold, cuckqueen, **ballbusting em níveis** (alvo masculino; com direito de negar/passar em cada carta), exibição, voyeurismo, massagens, dominação leve, podolatria e brinquedos.
- **Explícitos 18+**: oral, masturbação, dedos, penetração, anal, edging e gozadas.
- **Grupal & Sem Limites 18+**: correntes de oral, orgias, DP, gangue, troca de casais, chuva dourada opcional e rodízios.
- Cartas para **2 a 10 pessoas**, com nomes reais substituídos nos templates `{p1}` a `{p10}` e `{todos}`.
- Cada carta é um arquivo YAML com `id`, `text`, `minPlayers` e `contact` (pares/regras de contato entre placeholders ou grupo).
- Gênero e orientação **filtram combinações em todas as categorias**: hétero só combina com gênero oposto, gay/lésbica com mesmo gênero, bissexual com qualquer um; campos em branco não restringem. O filtro é por contato: quem só assiste ou faz ação neutra pode ser qualquer pessoa.
- Os participantes são sorteados de forma independente pela seed da partida, respeitando os contatos compatíveis e sem repetir a mesma pessoa no mesmo card.
- Os textos explícitos usam o gênero cadastrado para concordar os termos (`pau`/`buceta`, `seios`/`peito`, `clitóris`/`glande` e adjetivos como `exibido`/`exibida`).
- Cada categoria tem tema visual próprio nas cartas: cor, padrão de fundo, emoji e animação de entrada diferentes (especialmente perceptível no mix).
- Os decks adultos têm aviso de consentimento antes de iniciar; qualquer pessoa pode passar, baixar o tom, pausar ou parar quando quiser.

## Modos de jogo especiais

- **⚡ Cartas de poder** (padrão ligado): gaste pontos do placar para **🎲 Trocar carta** (2 pts, não conta como passada), **🔥 Dobrar** (1 pt; Fiz vale +3 líquido +2, Passo perde -1 extra) ou **🛡️ Passar protegido** (2 pts; mantém a sequência). Limite de 1 poder por carta; botões desabilitados explicam o motivo.
- **🎲 Regras da mesa** (padrão ligado): um modificador social temporário a cada bloco de 5 cartas, sorteado de forma determinística pela seed (`cards/round-modifiers.yml`). Pode ser desligado nas configurações.
- **🤫 Cartas secretas**: cartas marcadas com `secret` no YAML mostram só “carta secreta para [nome]”; o celular é entregue para a pessoa, que lê o desafio em um overlay privado com poderes, regra da mesa e ações de Fiz/Passo. O texto não é inserido no card público.
- **Prenda da mesa**: se o placar final ficar negativo, a tela de resultado sorteia uma prenda coletiva leve.

## Configurações locais (`⚙️ Config`)

- **Efeitos sonoros**: liga/desliga bipes sintetizados via WebAudio (sem arquivos externos); padrão ligado.
- **Desafios adultos**: liga/desliga os decks +18; quando desligado, as categorias adultas somem da seleção e não podem ser iniciadas.
- **Cartas de poder** e **Regras da mesa**: liga/desliga individualmente os modos acima.
- **PIN para abrir o app**: PIN local de 4 a 6 dígitos, salvo com hash simples no `localStorage`; ao reabrir/recarregar o app, a tela de bloqueio pede o PIN. É proteção simples local (não criptografia forte); para remover sem lembrar, limpe os dados do site no navegador.
- Tudo fica salvo em `cardgame_settings`, só neste aparelho.

## PWA (instalável no celular)

- `manifest.webmanifest` com `display: standalone`, `start_url: ./`, ícones PNG 192×192, 512×512 e maskable 512×512.
- `sw.js` com precache versionado do app shell e funcionamento offline; a versão de cache muda a cada build.
- `js/pwa.js` registra o service worker e mostra o botão **📲 Instalar na tela inicial** no rodapé da tela inicial quando o navegador dispara `beforeinstallprompt` (Android/Chrome/Edge); é apenas um atalho do site (não baixa APK nem vem de loja de apps) e dá acesso sem internet após a primeira visita. No iOS use Compartilhar → Adicionar à Tela de Início.
- O `index.html` inclui `manifest`, `apple-touch-icon`, metas `apple-mobile-web-app-*` e `mobile-web-app-capable`.
- O registro do service worker e instalação exigem **HTTPS** (GitHub Pages) ou `localhost`; em `http://192.168...` na LAN o celular não habilita instalação/offline.

## YAML e build

- Fonte de conteúdo: `cards/categories.yml` + `cards/<slug>/NNN.yml` (uma carta por arquivo); modificadores em `cards/round-modifiers.yml`.
- `bun run build` valida todos os YAMLs e modificadores, gera `data/challenges.generated.js` (`window.challenges` + `window.roundModifiers`) e aplica cache busting (`?v=<hash>`) nos assets do `index.html`.
- O jogo publicado continua estático: `index.html` + CSS + JS + arquivo gerado.

## Baralho sem repetição

Cada partida/mix cria uma seed com o **timestamp atual (`Date.now()`)**, embaralha as cartas com `mulberry32` (com estado interno real) e salva a ordem e os participantes sorteados no estado do jogo (sobrevive a reload). As cartas usadas recentemente são empurradas para o fim do baralho via `cardgame_history`, evitando repetição entre rodadas.

## Design

Tema pixel art claro "Doce Ameixa" — fundo `#FFF7F2`, superfície `#FFFDFB`, contorno `#5B4A63`, rosa `#F4A6B8`, azul `#A7C7E7`, verde `#A9C484`, tinta `#3A2E3A`. Sombras duras, cantos retos, scanlines discretas, fontes Press Start 2P (títulos) e Atkinson Hyperlegible (texto) carregadas do Google Fonts (sem conexão, usa fallback do sistema — o jogo continua funcionando). Layout adaptativo: 2 colunas no celular, 3 no tablet e 4 no desktop. Respeita `prefers-reduced-motion` e permite zoom. Referências em [`docs/ux-references.md`](docs/ux-references.md).

## Arquivos

| Arquivo | Função |
|---|---|
| `index.html` | Shell SPA com as telas e os scripts |
| `css/style.css` | Tema pixel art responsivo, seleção de categorias e animação de flip |
| `js/storage.js` | localStorage, substituição de placeholders/tokens de gênero e histórico |
| `js/compatibility.js` | Regras puras de atração, contatos, atribuição e validação (também usado nos testes) |
| `js/modal.js` | Modal pixel art de avisos e confirmações (sem `alert`/`confirm` nativos) |
| `js/sounds.js` | Efeitos sonoros sintetizados em WebAudio, respeitando a configuração |
| `js/app.js` | Navegação, cadastro, categorias, mix, baralho, placar, configurações e PIN |
| `js/pwa.js` | Registro do service worker e botão de instalação do PWA |
| `manifest.webmanifest` | Manifesto do app instalável e ícones |
| `sw.js` | Service worker com precache/offline (versão injetada no build) |
| `icons/` | Ícones PNG 192/512, maskable e apple-touch-icon |
| `cards/categories.yml` | Metadados/ordem das 9 categorias |
| `cards/round-modifiers.yml` | Modificadores sociais temporários (Regra da mesa) |
| `cards/**/*.yml` | Uma carta por arquivo no formato `id`, `text`, `minPlayers`, `contact` (+ `roles`/`secret` opcionais) |
| `scripts/build.ts` | Build/validação YAML -> `data/challenges.generated.js` |
| `data/challenges.generated.js` | Array estático gerado pelo build (não editar manualmente) |
| `tests/*.test.ts` | Testes unitários, exaustivos e de integração em Bun + happy-dom |

## Build e testes (Bun)

```bash
bun install          # dependências de teste (happy-dom)
bun run build        # valida cards/**/*.yml e gera data/challenges.generated.js
bun test             # unitários + integração + exaustivo
bun run check        # build + todos os testes
```

- `tests/unit.test.ts`: matriz de atração, cada tipo de regra de contato, validação de todos os YAMLs e do arquivo gerado.
- `tests/integration.test.ts`: app real em `happy-dom` (cadastro, filtro por orientação, modal de consentimento, deck sem par viciado, placar +1/-1, temas, substituição de gênero, configurações de sons/adultos, bloqueio/remoção de PIN, poderes, regras da mesa e fluxo de carta secreta).
- `tests/pwa.test.ts`: valida manifest, ícones PNG/tamanhos, metas mobile, service worker versionado/precache e registro do PWA.
- `tests/exhaustive-*.test.ts`: gera todas as composições de 2 a 10 jogadores para os perfis de gênero/orientação e valida cada assinatura de carta em todas elas (dividido em arquivos paralelos por tamanho de equipe); também testa cada carta com atribuição válida e texto 100% substituído.

## Deploy

GitHub Pages: publicar a raiz do repositório (o `index.html` é a entrada). Também funciona em qualquer servidor estático.
