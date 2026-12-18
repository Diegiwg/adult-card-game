# Revisão de conteúdo 2026 — 679 cartas

Revisão carta a carta das 9 categorias (630 cartas originais) feita em 2026, seguida da aplicação de **todas** as correções editoriais, de segurança/consentimento e mecânicas, além da criação de novas cartas.

## Resultado

| Categoria | Antes | Ajustes aplicados (P0/P1/P2) | Novas | Agora |
|---|---:|---:|---:|---:|
| Cavaleiros | 50 | 30 (1/14/15) | 5 | 55 |
| Damas | 50 | 27 (0/13/14) | 6 | 56 |
| Aventureiros | 50 | 37 (3/21/13) | 5 | 55 |
| Românticos | 51 | 32 (0/20/12) | 5 | 56 |
| Desafiadores | 50 | 39 (1/24/14) | 6 | 56 |
| Picantes 18+ | 150 | 61 (2/25/34) | 5 | 155 |
| Fetiches 18+ | 97 | 59 (12/18/29) | 6 | 103 |
| Explícitos 18+ | 72 | 66 (6/54/6) | 6 | 78 |
| Grupal & Sem Limites 18+ | 60 | 59 (5/26/28) | 5 | 65 |
| **Total** | **630** | **410 (30/215/165)** | **49** | **679** |

Todas as 679 cartas são validadas pelo `bun run build` (schema, sequência, ids únicos, placeholders, `contact`, `roles`, `secret`, sem tags de sistema) e pela suíte exaustiva de compatibilidade.

## O que foi corrigido

- **Consentimento e segurança (30 P0):** limites/recusa explícita em desafios físicos e adultos; remoção de “sem limites”, venda/restrição sem pausa, obediência cega e “desejo qualquer”; ballbusting com “chega/passo”.
- **Mecânica:** `contact` coerente com contato físico/opcional; `secret` removido de contatos físicos em que a outra pessoa não via o desafio; `spread`/`spread2`/`anypair`/`anyOf` ajustados; `ring` + `{todos}` substituído por placeholders nominais; contagens fixas (“outros quatro”) trocadas por “a turma”; tokens anatômicos adaptativos (`{pN:receber}`, `{pN:saco_em}` sem preposição duplicada).
- **Imersão e língua:** sem tags `[1 jogador]`, sem jargão de planilha; gênero neutro em falas; abreviações `15s/20s` expandidas; textos ambíguos/truncados reescritos.
- **Duplicidade:** cartas quase idênticas entre categorias clássicas ou blocos adultos foram retemadas.
- **Diversidade:** novas cartas com 3–10 pessoas, `{todos}`, cartas secretas com gancho real e aftercare/check-in.

## Novas cartas

- Cavaleiros `051–055`, Damas `051–056`, Aventureiros `051–055`, Românticos `052–056`, Desafiadores `051–056`, Picantes `151–155`, Fetiches `098–103`, Explícitos `073–078`, Grupal `061–065`.
- Destaques: `fetiches-098` aftercare/check-in, `explicitos-073` segredo solo de masturbação, `grupal-sem-limites-062` “Semáforo do tesão”, `cavaleiros-054` missão secreta e `aventureiros-054` resgate em trio.
