# AGENTS.md — gestaoescolarjardimpanorama (Projeto Panorama)

## O que é o sistema
Instância dedicada da escola **EM Jardim Panorama (Cotia/SP)** para rotinas de secretaria escolar:
- Conferência bimestral do **Bolsa Família** (PDF oficial × Diários no Google Drive);
- Conferência e atualização das **Listas Piloto** (PDF "Alunos por Classe" da SED × Google Sheets no Drive);
- **Quadro Escolar (QE)** e emissão de **Declarações Escolares / Faltas** em A4 timbrado.

## Arquitetura
- **Frontend (`web/`)**: React 18 + TypeScript + Vite 6 + Tailwind CSS 4 + `pdfjs-dist` (extração de PDFs 100% client-side).
- **Proxy Serverless (`api/gas.ts`, `web/api/gas.ts`)**: encaminha requisições JSON do frontend para o Google Apps Script na Vercel (`vercel.json`).
- **Backend Google Apps Script (`apps-script/`, fora do Git via `.git/info/exclude`)**: mantido localmente e publicado via `clasp` para leitura/gravação no Google Sheets e Google Drive; manter `apps-script/BACK_ListaPiloto.js` em paridade com `backend-clasp/BACK_ListaPiloto.js` no repositório geral `SistemaBolsaFamilia-Cotia`.
- **Extrator unificado (`web/src/services/sedExtractor.ts`)**: deve ser mantido **100% idêntico** ao repositório geral `SistemaBolsaFamilia-Cotia`.

## Regras de negócio que NUNCA podem quebrar
1. **Privacidade**: nunca commitar PDFs reais (`Alunos_por_Classe.pdf` e demais `*.pdf` são ignorados no `.gitignore`), planilhas `.xlsx`/`.csv` ou dados reais de alunos (nem em testes ou relatórios).
2. **Campos da escola intocáveis**: `RM`, `Direito de Imagem (IM)` e `Observações` pertencem à escola e **nunca** podem ser apagados ou sobrescritos por importação da SED.
3. **Sem correção silenciosa e sem duplicação**: divergência de nome ou número de chamada entre PDF SED e Lista Piloto deve aparecer visível e selecionada na revisão humana antes de gravar.
4. **Pareamento da Lista Piloto (ordem obrigatória)**:
   1. RA equivalente (independente de zeros à esquerda, separador ou dígito colado);
   2. Nº de chamada igual + nome da planilha sendo sufixo do nome do SED ou variação leve (sem conflito de RA ou data de nascimento);
   3. Nome completo exato (sem conflito de RA ou nascimento).
5. **Extração SED segura**: classificar colunas pelo intervalo `[x, right]`, expandir itens fundidos (`Nº+Nome` e `Série+Nº+Nome`), não anexar continuação ao aluno anterior quando puder pertencer ao próximo e nunca descartar texto alfabético da zona do nome sem log sob `DEBUG_SED_EXTRACTION`.
6. **Matrícula Suplementar (MS) opcional**: nunca inserir `MS: DD/MM` ou data de chegada automaticamente; ao aplicar todos de uma sala (ou todas as salas) e ao aplicar um aluno específico, perguntar entre `"Aplicar somente as correções"` e `"Aplicar com matrícula suplementar"` (com data editável pré-preenchida com hoje), preservando sempre `RM`, `IM` e `Observações`.

## Como testar e publicar
```powershell
# Testes unitários (Node 24+)
npm run test

# Verificação de tipos (lint/typecheck)
npm run lint

# Build de produção do frontend
npm --prefix web run build
```
- **Publicação do Frontend**: `git push origin main` dispara deploy automático na Vercel (`vercel.json`).
- **Publicação do Backend GAS (quando houver alteração em `apps-script/`)**: usar `clasp push` / `clasp deploy` dentro de `apps-script/`.

## Regra permanente de encerramento de tarefa
Ao terminar **qualquer** tarefa neste repositório:
1. Atualizar `CONTEXTO.md` com data, o que foi feito, decisões, pendências e próximo passo;
2. Rodar `npm run test`, `npm run lint` e `npm --prefix web run build`;
3. Commitar todas as alterações permitidas (nunca PDFs ou dados reais de alunos) e fazer `git push`.
