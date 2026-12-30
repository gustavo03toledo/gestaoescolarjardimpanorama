# CONTEXTO.md — Diário Vivo (gestaoescolarjardimpanorama)

## Estado atual (2026-12-30)
- **Branch**: `main` (sincronizada com `origin/main`).
- **Extrator PDF SED (`web/src/services/sedExtractor.ts`) e testes (`web/src/services/sedExtractor.test.ts`)**: unificados byte-a-byte com o projeto geral `SistemaBolsaFamilia-Cotia` (SHA-256 idênticos).
- **Backend GAS (`apps-script/BACK_ListaPiloto.js`, local fora do Git via `.git/info/exclude`)**: igualado byte-a-byte com `backend-clasp/BACK_ListaPiloto.js` do projeto geral `SistemaBolsaFamilia-Cotia`.
- **Testes unitários (`web/src/services/sedExtractor.test.ts`)**: 16/16 passando (incluindo MS opcional em lote/individual, datas divergentes, siglas canônicas, AEE, cruzamento por identidade e paridade do `apps-script/BACK_ListaPiloto.js`), `tsc --noEmit` limpo e `vite build` verde.
- **Validação com PDF oficial SED (16 turmas / 402 alunos, somente local)**: 402/402 alunos extraídos sem nomes incompletos ou sem RA (0 logs de descarte), reimportação limpa 16/16 salas `OK_SEM_ALTERACAO`, simulação de 20 nomes sem primeiro nome 20/20 detectados como `DIVERGENCIA_DADOS` sem duplicar, e MS opcional validada (0 `MS:` automáticos; 0 `MS:` sem suplementar; 402/402 com `MS:` quando escolhida).

## Histórico de entregas

### 2026-12-30 (Rodada 2) — Matrícula Suplementar opcional e resolução das pendências da auditoria
- **O que foi feito**:
  - **Matrícula Suplementar (MS) opcional**: removida a inserção automática de `MS: DD/MM` e data de chegada em alunos novos. Adicionado modal único de confirmação ao aplicar **todos de uma sala**, **todas as salas pendentes** ou **um aluno específico** (nova coluna `"Ação"` com botão `"Aplicar"` por aluno), oferecendo `"Aplicar somente as correções"` ou `"Aplicar com matrícula suplementar"` (com data pré-preenchida com hoje e editável). No lote `"aplicar todos"`, a escolha vale para o lote inteiro sem perguntar aluno por aluno e aplica MS somente aos novos alunos ativos, preservando sempre `RM`, `IM` e `Observações`.
  - **Data de movimentação divergente**: para alunos movimentados, se a planilha já tiver data e o SED trouxer outra, gera `DIVERGENCIA_DADOS` visível e selecionada propondo a do SED (sem afetar data de MS de aluno ativo).
  - **Data de nascimento divergente**: quando o RA coincide mas a data de nascimento difere do SED, mantém o pareamento sem duplicar e gera `DIVERGENCIA_DADOS` visível e selecionada exibindo `Planilha → SED` na revisão.
  - **Mapeamento canônico único de siglas de situação**: consolidado `MAPA_SITUACOES_CANONICAS` cobrindo `NC`/`NCOM`/`NCON`, `DESI`/`CEDE`, `OBITO`/`OBIT`, `TR`/`TRAN`, `BXTR`, `REMA`, `ABAN`, `CONC`, `PROM`, `RETI` e `RECL`, idêntico nos dois projetos e no Apps Script.
  - **Códigos canônicos estáveis para `AEE MANHA` / `AEE TARDE`**: `extrairCodigoCanonicoTurma` e `extrairCodigoCanonicoTurmaPiloto_` geram `AEE_MANHA`, `AEE_TARDE`, `AEE_INTEGRAL`, `AEE_NOITE` e `AEE_<letra>` mesmo sem letra única e com `"ANUAL"` ou `"À TARDE"`, sem depender do fallback por sobreposição.
  - **Tabela `"Ver Alunos"` por identidade**: usa `mapearPareamentoTurmaPiloto` para cruzar por RA/pareamento em vez de `p.nr === alSed.nr`, exibindo `(Pil. X)` quando o aluno apenas trocou de número de chamada.
  - **Paridade completa de `apps-script/BACK_ListaPiloto.js`**: igualado byte-a-byte com o projeto geral — sanitização de `\r\n\t` no nome em leitura/escrita/reorganização, variações do título da coluna RA, strip defensivo de RA embutido na escrita, `extrairRaBaseLimpoPiloto_` com `-`/`–`/`/`/espaço e qualquer UF, siglas canônicas, AEE estável e `mesclarRegistrosDuplicadosPiloto_` priorizando o nome mais completo quando uma duplicata estiver cortada.
  - **Testes unitários**: ampliada `web/src/services/sedExtractor.test.ts` de 8 para 16 testes (idênticos nos dois repositórios, incluindo validação direta do `apps-script/BACK_ListaPiloto.js` via `node:vm`).
- **Decisões**:
  - Em lotes `"aplicar todos"` com matrícula suplementar selecionada, `prepararMudancasParaGravacaoPiloto` grava `MS: DD/MM` apenas nos `NOVO_ALUNO` ativos (`aplicarEmExistentesAtivos: false`), preservando intactas as datas/observações de alunos já existentes; na aplicação de um aluno específico (`aplicarEmExistentesAtivos: true`), aplica também ao aluno ativo selecionado quando o operador escolher MS.

### 2026-12-30 (Rodada 1) — Correção da perda de primeiro nome e unificação do extrator SED
- **O que foi feito**:
  - Unificado `web/src/services/sedExtractor.ts` com o projeto geral `SistemaBolsaFamilia-Cotia`, eliminando a perda de primeiro nome por corte em `xNrEnd = 60.2`, absorvendo cabeçalhos de 2 linhas, datas fragmentadas, itens fundidos e continuações seguras.
  - Atualizados `web/src/types/sbf.ts`, `web/src/components/ListaPilotoSedView.tsx`, suíte inicial de 8 testes, `AGENTS.md` e `CONTEXTO.md`.

## Pendências
1. **Publicar o backend Apps Script via `clasp`**: publicar `apps-script/BACK_ListaPiloto.js` no Google Apps Script (`clasp push` / `clasp deploy` em `apps-script/`) para ativar em produção a sanitização de quebras de linha, novos títulos de RA, strip defensivo e mesclagem priorizando nome completo.
2. **Validação humana em produção (Listas Piloto 2027 — EM Jardim Panorama)**: testar a importação com o modal de Matrícula Suplementar opcional tanto no lote da sala quanto no botão `"Aplicar"` por aluno.

## Próximo passo
- Executar `clasp push` / `clasp deploy` em `apps-script/` para publicar o `BACK_ListaPiloto.js` atualizado e realizar a conferência das Listas Piloto 2027 na interface.
