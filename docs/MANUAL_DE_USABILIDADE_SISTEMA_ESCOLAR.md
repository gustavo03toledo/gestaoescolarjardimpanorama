# Manual do Usuário — Sistema de Gestão Escolar

Bem-vindo ao **Sistema de Gestão Escolar**.  
Este guia foi feito para ajudar a secretaria e a equipe escolar a usar todas as funções e configurações do sistema no dia a dia, de forma simples e direta.

---

## Como o sistema está organizado?

No **menu escuro à esquerda**, você encontra os **4 blocos** do sistema:

- **Bolsa Família:** conferência da frequência bimestral e configurações gerais (escola e ano letivo).
- **Declarações:** emissão e impressão em folha A4 timbrada (**Matrícula**, **Transferência**, **Conclusão** e **Frequência CRAS**).
- **Lista Piloto:** conferência das turmas com o PDF da SED, busca/edição de alunos, consulta de turmas e **Quadro Escolar**.
- **Chamada INA:** abre o sistema de chamada diária em uma nova aba do navegador.

> **Na barra branca do topo**, você vê a escola selecionada e botões rápidos como **Sincronizar**, **Atualizar** e **Imprimir**.

---

## 1. Primeiros Passos (Configuração Inicial)

Antes de começar a usar (ou quando mudar de ano), confira se as pastas do Google Drive estão ligadas ao sistema:

### Como pegar o link de uma pasta no Google Drive:
Abra a pasta desejada no Google Drive, clique uma vez lá em cima na barra de endereço do navegador (onde aparece `https://drive.google.com/...`), copie e cole no sistema.

### Ligando as duas pastas principais:
1. **Pasta das Listas Piloto:**
   - No menu à esquerda, abra **Lista Piloto → Configurações**.
   - Cole o link da pasta onde estão as planilhas das turmas e clique em **Salvar Pasta**.
   - *(Opcional)* Confira o campo **Data Padrão de Chegada (MS)** no formato `DD/MM` (usada ao incluir alunos novos).
2. **Pasta dos Diários de Classe:**
   - No menu à esquerda, abra **Bolsa Família → Diários**.
   - Cole o link da pasta onde ficam os diários da escola e clique em **Salvar e Escanear**.
   - Em seguida, clique no botão laranja **Atualizar Índice** e aguarde concluir. *(Esse botão lê todos os alunos dos diários para que o Bolsa Família e as Declarações funcionem rápido.)*

> **Dica para as planilhas no Google Drive:**
> - Deixe as Listas Piloto no formato **Planilhas Google** (se estiverem em `.xlsx`, abra no Drive e vá em *Arquivo → Salvar como Planilhas Google*). Só assim o sistema consegue gravar alterações nelas.
> - Coloque **MANHÃ** ou **TARDE** no nome de cada planilha (ex.: `1º A - MANHÃ`, `3º B - TARDE`, `JD. II A - MANHÃ`, `AEE - TARDE`). Assim o Quadro Escolar separa os turnos sozinho.

---

## 2. Lista Piloto: Atualizar Turmas com o PDF da SED

Sempre que baixar o relatório **"Alunos por Classe"** em PDF na SED:

1. No menu à esquerda, abra **Lista Piloto → Conferência SED**.
2. Confira se as turmas do Drive estão carregadas no primeiro quadro. *(Se alguém mexeu em alguma planilha no Drive recentemente, clique em **Sincronizar**.)*
3. No segundo quadro, confira a data em **Chegada (MS)** (`DD/MM`) e clique em **Selecionar** para enviar o PDF **"Alunos por Classe"** da SED.
4. O sistema compara tudo na hora e mostra:
   - **Salas em Dia:** turmas sem nenhuma diferença (não precisa fazer nada).
   - **Com Mudanças:** turmas com aluno novo, transferência ou correção.
5. Nos cartões das turmas **Com Mudanças**, você pode revisar cada linha antes de salvar:
   - **Sel.:** deixe marcado apenas o que você quer gravar na planilha.
   - **RM:** digite o RM da escola para alunos novos.
   - **Sit. / Data Mov.:** sigla da movimentação (**`TRAN`/`BXTR`** = transferido, **`REMA`** = remanejado, **`NCOM`** = não comparecimento, **`CEDE`/`ABAN`** = desistência/abandono; para aluno novo aparece **`MS`** na observação) e a data (`DD/MM`).
   - **IM (Direito de Imagem):** escolha **`P+UE`** *(Público + Escola)*, **`P`** *(Público)*, **`UE`** *(Uso na Escola)*, **`NÃO`** *(Não autorizado)* ou em branco.
   - **Observações:** clique nos botõezinhos abaixo do campo (**`@`**, **`TEG`**, **`TIO TIAGO`**, **`TIO ZEZINHO`**, etc.) para adicionar sem apagar o que já está escrito.
6. Clique no botão verde **Aplicar** dentro da turma, ou em **Aplicar Todas** no topo para atualizar todas de uma vez no Google Drive.

> **Para ver a turma inteira:** clique em **Ver Alunos** no cartão da turma.

---

## 3. Buscar e Editar Alunos (E Ver Turmas)

### Na aba "Buscar Aluno":
1. Abra **Lista Piloto → Buscar Aluno**.
2. Use a busca por **Nome, RA, RM, NIS ou observação**, ou filtre por **Série**, **Turma**, **Transporte/Obs** (**`TEG`**, **`Peruas`**, **`@`**, etc.) e **Situação** (incluindo quem recebe **Bolsa Família**).
3. No cartão do aluno encontrado, você pode:
   - Copiar o **Nome** ou o **RA** com 1 clique no ícone de copiar;
   - Clicar em **Editar** para alterar qualquer dado (Nome, RM, R.A., Nascimento, Direito de Imagem, Situação, Data Mov. e Observações/Peruas) e depois clicar em **Salvar** para gravar direto no Google Drive;
   - Clicar em **Matrícula**, **Transferência**, **Conclusão** ou **Frequência CRAS** no rodapé do cartão para abrir a declaração já preenchida para aquele aluno;
   - Clicar em **Planilha** para abrir a Lista Piloto da turma no Google Drive.

### Na aba "Turmas":
Abra **Lista Piloto → Turmas** e clique no nome de qualquer turma para ver a lista completa dos alunos na tela ou clicar em **Abrir Planilha**.

---

## 4. Quadro Escolar (QE)

O **Quadro Escolar** soma automaticamente os alunos ativos de todas as Listas Piloto por turno e por etapa:

1. No menu à esquerda, abra **Lista Piloto → Quadro Escolar**.
2. Na linha de cima ficam as turmas da **MANHÃ** e na de baixo as turmas da **TARDE**.
3. **Para mudar a capacidade de uma sala:** clique na caixinha da linha **capacidade** abaixo da turma, digite o número e clique em **Salvar Capacidades**.
4. **Para conferir vagas:** logo abaixo ficam a tabela por **Etapas** (salas, alunos, capacidade e vagas) e o **Resumo Geral de Matrículas**.
5. **Para imprimir:** se quiser, ajuste o **Mês** no topo do quadro e clique em **Imprimir QE** (sai pronto em folha A4 deitada).

> **Turma apareceu no turno errado?** Se a planilha no Drive não tinha "MANHÃ" ou "TARDE" no nome, aparece um aviso amarelo no topo do quadro para você trocar com 1 clique (`MANHÃ ⇄ TARDE`).

---

## 5. Emitindo Declarações (A4 Timbrada)

No menu à esquerda, clique em **Declarações** e escolha o modelo desejado. Você vê a folha A4 pronta em tempo real na parte de baixo da tela:

- **Matrícula:** digite o nome em **Buscar Aluno** e clique no aluno. O sistema preenche Nome, R.A., Nascimento, Turma e Horário (**Manhã `07:00 às 11:40`** / **Tarde `13:00 às 17:40`**). Confira e clique em **Imprimir A4**.
- **Transferência:** busque o aluno. O texto padrão vem com prazo de **40 dias**, mas tanto o texto quanto a **Observação** podem ser editados antes de clicar em **Imprimir A4**.
- **Conclusão:** escolha **Individual** (para 1 aluno) ou **Lote por Turma** (para gerar 1 folha por aluno ativo da turma selecionada). Você pode editar dados na lista, marcar/desmarcar alunos e clicar em **Imprimir Lote**.
- **Frequência CRAS (com faltas):**
  1. Digite o nome do aluno (e escolha a turma, se quiser) e clique em **Buscar Frequência**.
  2. O sistema lê os diários e preenche os meses de Fevereiro a Dezembro (**60%** Infantil / **75%** Fundamental), destacando em amarelo os meses abaixo do limite.
  3. O **R.A.** é puxado automaticamente da Lista Piloto (e pode ser editado se precisar).
  4. Use os atalhos em **Período:** para escolher quais meses mostrar e, em **Observações (OBS:)**, use os botões prontos (**Sem Justificativa** ou **Com Atestado**) ou digite seu texto.
  5. Clique em **Imprimir A4**.

### Dica para imprimir com o papel timbrado sem cortar:
Na janela de impressão que abrir no navegador:
1. Clique em **Mais definições**.
2. Marque a caixinha **Gráficos de segundo plano** *(faz o papel timbrado e as cores aparecerem)*.
3. Coloque **Margens: Nenhuma** e **Escala: Padrão**.
*(Para salvar no computador em vez de imprimir no papel, troque a impressora para **Salvar como PDF**.)*

---

## 6. Bolsa Família (Conferência Bimestral)

1. **Importar o PDF:**
   - Abra **Bolsa Família → Importar PDF**.
   - Escolha o **Ciclo Bimestral** (ex.: *Abril a maio*) e confirme o **Ano Letivo**.
   - Se houve entrada de alunos novos nos diários, clique em **Atualizar Índice** antes.
   - Clique em **Selecionar PDF do Bolsa Família**, escolha o arquivo e clique em **Processar Conferência**.

2. **Resolver Pendências e Conferir (siga a ordem das abas):**
   - **Pendências:** reúne em um só lugar os alunos **Não encontrados** e **Para revisar** *(use os botões de filtro no topo da lista e as setas **`↑`** e **`↓`** do teclado para navegar)*. Na direita, ajuste o nome ou clique na turma, aperte **Enter** (ou clique em **Buscar**), marque o aluno certo e clique em **Confirmar Vínculo** *(o sistema memoriza pelo NIS para os próximos bimestres)*. Em casos de **Dados incompletos**, clique em **Ajustar P/F** para lançar presenças e faltas direto ali; se o aluno saiu ou não é da escola, clique em **Transferido / Exceção**, escolha o motivo e clique em **Salvar**.
   - **Abaixo do Limite:** alunos abaixo de **60%** (Infantil) ou **75%** (Fundamental). Filtre por **Falta lançar** ou **Lançados**, use **Copiar** para copiar o NIS, marque a caixinha **Lançado** conforme lança no portal do governo, ou use **Editar P/F**, **Exceção** (se o aluno foi transferido) e **Declaração** (folha CRAS).
   - **Movimentações:** lista de transferidos e exceções do ciclo, também com controle de **Lançado**. Clique em **Editar** para corrigir motivo/data/observação ou em **Vincular Diário** caso o aluno tenha sido marcado como transferido por engano e precise voltar para a frequência normal.
   - **Conferidos:** consulta geral de todos os alunos encontrados no ciclo (com busca, filtro **OK / Abaixo do limite** e atalhos para ajustar faltas, registrar exceção ou emitir declaração).
   - **Vínculos NIS / Histórico:** consulta aos vínculos salvos (com busca e opção **Remover**) e histórico dos processamentos.

3. **Fechar o Bimestre:**
   - Clique em **Imprimir** (no topo direito da tela **Conferência**) para imprimir quem ficou abaixo do limite (ou a lista de Movimentações, se estiver nela) e em **Aprovar Ciclo** para salvar a planilha oficial no Google Drive (ela fica acessível no botão **Aprovadas** no topo).

---

## 7. Chamada INA

No final do menu escuro à esquerda, clique em **Chamada INA** para abrir o sistema de chamada diária em uma nova aba do navegador, sem fechar o Gestão Escolar.

---

## 8. Outras Configurações e Virada de Ano

### Cadastrar novas Peruas ou Marcadores (`@`, `TEG`, `TIO ...`)
- Em **Lista Piloto → Configurações**, no quadro **Peruas Escolares e Marcadores de Observação**, digite a **Sigla (OBS)** (ex.: `TIO JOÃO`), escolha a **Categoria**, informe o **Rótulo** e clique em **Adicionar**. Para remover, clique na lixeira.

### Trocar Papel Timbrado e Dados da Escola nas Declarações
- Em qualquer tela de **Declarações**, clique em **Timbrado** no topo para enviar a imagem do novo papel timbrado (clique em **Padrão** se quiser voltar ao original).
- Em **Matrícula**, **Transferência** ou **Conclusão**, clique em **Dados da Escola** para editar nome, endereço, telefone, e-mail, cidade e assinatura.

### Trocar de Escola ou Cadastrar Nova Escola
- Para trocar rápido: clique no nome da escola lá em cima no canto esquerdo.
- Para cadastrar ou renomear: abra **Bolsa Família → Configurações** → quadro **Unidades Escolares**.

### Virada de Ano Letivo (Novo Ano ou Zerar Ciclos)
1. Abra **Bolsa Família → Configurações** (ou clique no botão do ano, ex.: `2026`, na barra branca do topo).
2. Em **Ano Letivo e Virada de Ano**, digite o novo ano (ex.: `2027`) e clique em **Abrir Ano 2027**.
   - Tudo do ano anterior continua salvo para consulta!
   - Depois de abrir o novo ano, atualize o link da **Pasta de Diários** e da **Pasta das Listas Piloto** para as pastas do novo ano.
3. Se precisar limpar os ciclos do ano atual para recomeçar, use **Zerar Ciclos** (mantenha marcadas as opções de backup e de manter vínculos NIS).

### Reaproveitar Pastas/Banco Existentes e Ajustes Extras
- Em **Bolsa Família → Configurações**:
  - **Vincular Banco e Pastas Existentes (Drive):** permite colar links de uma planilha ou pasta já existente. *(Lembre-se de compartilhar esses arquivos no Google Drive como **Editor** com a conta dona do sistema.)*
  - **Parâmetros e Conexão:** ajustes de sensibilidade de nomes (`Similaridade Mínima`, padrão `0.82`), quantidade de sugestões e endereço de servidor — **só altere se a coordenação ou suporte orientar**.

---

## Dúvidas Rápidas

- **Alterei uma Lista Piloto direto no Google Drive e não mudou no sistema. O que faço?**  
  Clique em **Sincronizar** no topo direito da aba **Lista Piloto** (ou dentro do **Quadro Escolar**).

- **Na Declaração Frequência CRAS, o R.A. veio em branco. Por quê?**  
  Confira se o R.A. já está preenchido na Lista Piloto da turma do aluno (e clique em **Sincronizar**). Se preferir, basta digitar o R.A. direto no campo na própria declaração.

- **Ao imprimir a declaração, saiu sem fundo ou cortada. Como resolver?**  
  Na janela de impressão, abra **Mais definições**, marque **Gráficos de segundo plano**, mude **Margens** para **Nenhuma** e deixe **Escala** em **Padrão**.

- **Deu erro de permissão ao conectar uma pasta ou salvar na planilha.**  
  No Google Drive, confira se a pasta/planilha está compartilhada como **Editor** com a conta do sistema e se as Listas Piloto estão no formato **Planilhas Google** (e não `.xlsx`).

- **Entrei em "Editar" na ficha do aluno e não quero mudar nada.**  
  Clique em **Cancelar** ou **Fechar** — nada é salvo nem alterado.
