# CONTEXTO.md — Diário Vivo (gestaoescolarjardimpanorama)

## Estado atual (2026-12-30)
- **Branch**: `main` (sincronizada com `origin/main`).
- **Extrator PDF SED (`web/src/services/sedExtractor.ts`)**: unificado byte-a-byte com o projeto geral `SistemaBolsaFamilia-Cotia`, eliminando a perda de primeiro nome causada por `xNrEnd = hNr.x + 18` + classificação apenas pelo `x` inicial.
- **Testes unitários (`web/src/services/sedExtractor.test.ts`)**: 8/8 passando, `tsc --noEmit` limpo e `vite build` verde.
- **Validação com PDF oficial SED (16 turmas / 402 alunos, somente local)**: 402/402 alunos extraídos, 1.659/1.659 palavras conferidas contra oráculo independente (0 divergências, 0 nomes incompletos, 0 alunos sem RA, 0 logs de descarte), simulação de reimportação limpa 16/16 salas `OK_SEM_ALTERACAO` e simulação de 20 nomes sem primeiro nome 20/20 detectados como `DIVERGENCIA_DADOS` preservando RM/IM/Observações.

## Histórico de entregas

### 2026-12-30 — Correção da perda de primeiro nome e unificação do extrator SED
- **O que foi feito**:
  - Auditoria do extrator antigo (`sedExtractor.ts`): identificada a causa raiz no PDF real — `xNrEnd = Math.min(62, hNr.x + 18) = 60.2` combinado com o descarte `if (i.x < xNrEnd)` (ignorando `width`/`right`) cortava silenciosamente o primeiro nome de 7 alunos cujo primeiro nome centralizado começava em `x = 59.9..60.1`; na reimportação, `nomesCompativeisVariacaoLeve` rejeitava nomes sem primeiro nome (`simPrimeiro < 0.8`) e `analisarDiferencasTurmaPiloto` não detectava nome incompleto mesmo quando o RA batia.
  - Substituído `web/src/services/sedExtractor.ts` pela versão unificada (idêntica ao projeto `SistemaBolsaFamilia-Cotia`), com calibração pelos dados reais + cabeçalho multi-linha, detecção de datas fragmentadas (`pdf.js`), expansão de itens fundidos (`Nº+Nome` e `Série+Nº+Nome`), classificação por intervalo `[x, right]`, continuações seguras em 2ª passagem e log de depuração sob `DEBUG_SED_EXTRACTION`.
  - Alinhado `web/src/types/sbf.ts` (adicionados `nomeAtual`, `nrAtual` e compatibilidade de tipos opcionais de RM do ano anterior para igualdade total do extrator) e atualizada a revisão em `web/src/components/ListaPilotoSedView.tsx` para destacar `Planilha → SED` em divergências de nome e Nº.
  - Adicionada suíte de 8 testes unitários sintéticos (`web/src/services/sedExtractor.test.ts`), idêntica nos dois repositórios, e scripts `test` e `lint` em `package.json` e `web/package.json`.
  - Criados `AGENTS.md` e `CONTEXTO.md`.
- **Decisões**:
  - Manter `web/src/services/sedExtractor.ts` e `web/src/services/sedExtractor.test.ts` 100% idênticos entre `gestaoescolarjardimpanorama` e `SistemaBolsaFamilia-Cotia`.
  - Usar `node:test` nativo do Node 24+ (zero dependências extras) e `tsc --noEmit` como `lint`.
  - Preservar `apps-script/BACK_ListaPiloto.js` sem mudanças fora do escopo do sintoma; pontos extras da auditoria estão registrados abaixo para decisão.

## Pendências / Pontos de auditoria para decisão
1. **Sincronização de `apps-script/BACK_ListaPiloto.js` com melhorias do projeto geral** (Média): o backend do Panorama ainda não limpa `\r\n\t` dentro de células de nome na leitura, aceita menos variações do título da coluna RA, não faz strip defensivo de RA embutido na escrita e usa `split('-')` em `extrairRaBaseLimpoPiloto_`; em `mesclarRegistrosDuplicadosPiloto_`, pode passar a preferir o nome mais completo.
2. **Divergência de data de movimentação ou nascimento já preenchida** (Média): hoje só sugere atualização quando ausente na planilha.
3. **Normalização de siglas secundárias da SED** (Média): `NC`/`NCOM`, `DESI`/`CEDE`, `OBITO`/`OBIT` ainda sem equivalência canônica.
4. **Código canônico de turmas `AEE MANHA` / `AEE TARDE`** (Baixa): depende do fallback por sobreposição de alunos (>35%) se o PDF trouxer `"ANUAL"`.
5. **Visualização "Ver Alunos" (`turmaExpandidaCompleta`)** (Baixa): busca por `p.nr === alSed.nr`, podendo exibir `"NÃO CONSTAVA"` quando o Nº mudou (sem afetar a comparação principal).

## Próximo passo
- Reimportar o PDF oficial da SED nas Listas Piloto 2027 da EM Jardim Panorama, validar visualmente as divergências de nomes incompletos propostas pelo sistema e confirmar a gravação preservando RM, IM e Observações.
