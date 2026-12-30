import test from 'node:test';
import assert from 'node:assert/strict';
import {
  agruparItensPorLinhaPdf,
  analisarDiferencasTurmaPiloto,
  compararRelatorioSedComListasPiloto,
  detectarECalibrarColunasTabelaSed,
  extrairAlunosDeLinhasPaginaSed,
  extrairRelatorioSedDePaginasItens,
  normalizarNomeAluno,
  extrairRaBaseLimpo,
  normalizarSituacaoEscolar,
  extrairDiaMesCurto
} from './sedExtractor.ts';
import type {
  AlunoListaPilotoDrive,
  TurmaListaPilotoDrive,
  TurmaRelatorioSed
} from '../types/sbf.ts';

function pdfItem(str: string, x: number, y: number, width?: number, fontSize = 8) {
  const w = width ?? Math.max(4, str.length * fontSize * 0.52);
  return {
    str,
    width: w,
    transform: [fontSize, 0, 0, fontSize, x, y]
  };
}

function criarCabecalhoPadraoSed(turma = '1° ANO A MANHA ANUAL', nrClasse = '990000001') {
  return [
    pdfItem('Ano Letivo:', 10, 831.5),
    pdfItem('2027', 60, 831.1),
    pdfItem('Data:', 460, 830.7),
    pdfItem('18/12/2026, 15:43:48', 480, 830.3),
    pdfItem('Escola:', 10, 805.2),
    pdfItem('99999 - ESCOLA TESTE SINTETICA', 40, 804.8),
    pdfItem('NR. Classe:', 465, 804.5),
    pdfItem(nrClasse, 510, 804.1),
    pdfItem('Turma:', 10, 777.5),
    pdfItem(turma, 60, 777.1),
    pdfItem('Ativos:', 10, 764.7),
    pdfItem('5', 40, 764.3),
    pdfItem('Cadastrados:', 490, 761.7),
    pdfItem('5', 540, 761.7),
    // Cabeçalho de tabela da SED em 2 linhas (layout real)
    pdfItem('Série', 15, 748.2, 18),
    pdfItem('Nr', 42.2, 748.2, 8.4),
    pdfItem('Nome', 96.6, 748.2, 21.5),
    pdfItem('do', 120.1, 748.2, 9.1),
    pdfItem('Aluno', 131.1, 748.2, 20.6),
    pdfItem('RA', 219.3, 748.2, 10.1),
    pdfItem('Dig.', 265.5, 748.2, 13.7),
    pdfItem('UF', 298.5, 748.2, 9.7),
    pdfItem('Data', 342.6, 748.2, 16.6),
    pdfItem('de', 361.2, 748.2, 8.7),
    pdfItem('Situação', 399.2, 748.2, 31.2),
    pdfItem('Data', 465.5, 748.2, 16.5),
    pdfItem('Deficiência', 529.1, 748.2, 39.2),
    // 2ª linha do cabeçalho da tabela (não pode virar continuação do aluno #1!)
    pdfItem('RA', 267.3, 738.8, 10.1),
    pdfItem('RA', 298.3, 738.8, 10.1),
    pdfItem('Nascimento', 334.7, 738.8, 43.1),
    pdfItem('Movimentação', 447.2, 738.8, 53.0)
  ];
}

function criarAlunoPiloto(overrides: Partial<AlunoListaPilotoDrive>): AlunoListaPilotoDrive {
  const nome = overrides.nome ?? 'JOAO PEDRO PEREIRA';
  const ra = overrides.ra ?? '100000001-2';
  const situacao = overrides.situacao ?? '';
  const dataMov = overrides.dataMovimentacao ?? '';
  return {
    linhaPlanilha: overrides.linhaPlanilha ?? 5,
    rm: overrides.rm ?? '4501',
    nr: overrides.nr ?? 1,
    nome,
    nomeNormalizado: overrides.nomeNormalizado ?? normalizarNomeAluno(nome),
    situacao,
    situacaoNormalizada: overrides.situacaoNormalizada ?? normalizarSituacaoEscolar(situacao),
    dataMovimentacao: dataMov,
    dataMovimentacaoCurta: overrides.dataMovimentacaoCurta ?? extrairDiaMesCurto(dataMov),
    dataNascimento: overrides.dataNascimento ?? '10/03/2020',
    ra,
    raLimpo: overrides.raLimpo ?? extrairRaBaseLimpo(ra),
    direitoImagem: overrides.direitoImagem ?? 'P+UE',
    observacoes: overrides.observacoes ?? 'TEG | TIO CARLOS'
  };
}

function criarTurmaPiloto(alunos: AlunoListaPilotoDrive[]): TurmaListaPilotoDrive {
  return {
    idUnico: 'planilha-1::Aba1',
    planilhaId: 'planilha-1',
    planilhaNome: '1° ANO A MANHÃ',
    planilhaUrl: 'https://docs.google.com/spreadsheets/d/planilha-1',
    mimeType: 'application/vnd.google-apps.spreadsheet',
    editavelNoSheets: true,
    nomeAba: 'Aba1',
    turmaCodigo: 'FUND_1A',
    turmaExibicao: '1° ANO A MANHÃ',
    sala: '001',
    professora: 'PROFESSORA TESTE',
    horarios: '07:00 às 11:40',
    anoLetivo: '2027',
    linhaCabecalho: 4,
    ultimaLinhaComAluno: 4 + alunos.length,
    proximaLinhaDisponivel: 5 + alunos.length,
    totalAlunos: alunos.length,
    totalAtivos: alunos.filter((a) => a.situacaoNormalizada === 'ATIVO').length,
    totalMovimentados: alunos.filter((a) => a.situacaoNormalizada !== 'ATIVO').length,
    alunos
  };
}

test('1. Nome normal em 1 linha com cabeçalho de 2 linhas (sem poluir aluno #1 com "RA RA") e datas fragmentadas', () => {
  const rawItems = [
    ...criarCabecalhoPadraoSed(),
    // Aluno 1 com datas fragmentadas como no PDF real da SED
    pdfItem('1', 21.7, 724.5, 4.5),
    pdfItem('1', 44.1, 724.5, 4.5),
    pdfItem('CARLOS', 88, 724.5, 32),
    pdfItem('ALBERTO', 122, 724.5, 36),
    pdfItem('EXEMPLO', 160, 724.5, 34),
    pdfItem('000100000001', 197.4, 724.5, 53.9),
    pdfItem('2', 270.1, 724.5, 4.5),
    pdfItem('SP', 298.5, 724.5, 9.7),
    pdfItem('10/', 335.0, 724.5, 12.3),
    pdfItem('03/', 347.3, 724.5, 12.3),
    pdfItem('2020', 359.6, 724.5, 17.9),
    pdfItem('ATIVO', 403.7, 724.5, 22.2),
    pdfItem('22/', 452.5, 724.5, 12.2),
    pdfItem('12/', 464.7, 724.5, 12.3),
    pdfItem('2027', 477.0, 724.5, 18.0),
    // Deficiência larga em 1 linha começando à esquerda do título "Deficiência"
    pdfItem('AUTISTA', 511.7, 724.5, 31.7),
    pdfItem('INFANTIL', 545.4, 724.5, 33.8)
  ];

  const res = extrairRelatorioSedDePaginasItens([{ pageNumber: 1, items: rawItems }]);
  assert.equal(res.turmas.length, 1);
  assert.equal(res.totalAlunosSed, 1);

  const al = res.turmas[0].alunos[0];
  assert.equal(al.nr, 1);
  assert.equal(al.nome, 'CARLOS ALBERTO EXEMPLO');
  assert.equal(al.raFormatado, '100000001-2');
  assert.equal(al.ufRa, 'SP');
  assert.equal(al.dataNascimento, '10/03/2020');
  assert.equal(al.situacaoNormalizada, 'ATIVO');
  assert.equal(al.dataMovimentacao, '22/12/2027');
  assert.equal(al.dataMovimentacaoCurta, '');
  assert.equal(al.deficiencia, 'AUTISTA INFANTIL');
});

test('2. Nome em 2 linhas (tanto continuação abaixo quanto continuação acima centralizada sem anexar ao aluno errado)', () => {
  const rawItems = [
    ...criarCabecalhoPadraoSed(),
    // Aluno 1: nome normal de 2 linhas (2ª linha abaixo da âncora, dyPrev=9.4, dyNext=14.4)
    pdfItem('1', 21.7, 710.0, 4.5),
    pdfItem('1', 44.1, 710.0, 4.5),
    pdfItem('FERNANDA', 60.0, 710.0, 40),
    pdfItem('EXEMPLO', 102.0, 710.0, 38),
    pdfItem('NOGUEIRA', 142.0, 710.0, 42),
    pdfItem('000100000010', 197.4, 710.0, 53.9),
    pdfItem('5', 270.1, 710.0, 4.5),
    pdfItem('SP', 298.5, 710.0, 9.7),
    pdfItem('04/05/2020', 335.0, 710.0, 42.5),
    pdfItem('ATIVO', 403.7, 710.0, 22.2),
    pdfItem('22/12/2027', 452.5, 710.0, 42.5),
    // 2ª linha do Aluno 1 (usando sobrenome brasileiro comum "NASCIMENTO" para garantir que não seja confundido com cabeçalho)
    pdfItem('NASCIMENTO', 105.0, 700.6, 50),

    // Aluno 2: alinhamento centralizado/inferior — 1ª linha do nome veio 6pt ACIMA da âncora do Aluno 2
    // (dyPrev = 17.6pt do Aluno 1, dyNext = 6.0pt do Aluno 2 -> DEVE ir com PREPEND para Aluno 2!)
    pdfItem('HELENA', 62.0, 683.0, 30),
    pdfItem('EXEMPLO', 94.0, 683.0, 30),
    pdfItem('RIBEIRO', 126.0, 683.0, 32),

    pdfItem('1', 21.7, 677.0, 4.5),
    pdfItem('2', 44.1, 677.0, 4.5),
    pdfItem('MENDES', 105.0, 677.0, 35),
    pdfItem('000100000020', 197.4, 677.0, 53.9),
    pdfItem('X', 270.1, 677.0, 5.0),
    pdfItem('SP', 298.5, 677.0, 9.7),
    pdfItem('18/08/2020', 335.0, 677.0, 42.5),
    pdfItem('ATIVO', 403.7, 677.0, 22.2),
    pdfItem('22/12/2027', 452.5, 677.0, 42.5)
  ];

  const res = extrairRelatorioSedDePaginasItens([{ pageNumber: 1, items: rawItems }]);
  const alunos = res.turmas[0].alunos;
  assert.equal(alunos.length, 2);
  assert.equal(alunos[0].nome, 'FERNANDA EXEMPLO NOGUEIRA NASCIMENTO');
  assert.equal(alunos[1].nome, 'HELENA EXEMPLO RIBEIRO MENDES');
  assert.equal(alunos[1].raFormatado, '100000020-X');
});

test('3. Item fundido Nº+Nome ("1 MARIA CLARA") e Série+Nº+Nome ("1 2 PEDRO LUCAS") preservando primeiro nome', () => {
  const rawItems = [
    ...criarCabecalhoPadraoSed(),
    // Caso A: Série separada + item fundido "1 MARIA CLARA"
    pdfItem('1', 21.7, 720.0, 4.5),
    pdfItem('1 MARIA CLARA', 44.1, 720.0, 75),
    pdfItem('EXEMPLO', 122.0, 720.0, 38),
    pdfItem('000100000031', 197.4, 720.0, 53.9),
    pdfItem('1', 270.1, 720.0, 4.5),
    pdfItem('SP', 298.5, 720.0, 9.7),
    pdfItem('01/02/2020', 335.0, 720.0, 42.5),
    pdfItem('ATIVO', 403.7, 720.0, 22.2),
    pdfItem('22/12/2027', 452.5, 720.0, 42.5),

    // Caso B: SEM Série (ex.: Pré-Escola / AEE) + item fundido "2 BEATRIZ GOMES"
    pdfItem('2 BEATRIZ EXEMPLO', 44.1, 705.0, 82),
    pdfItem('000100000032', 197.4, 705.0, 53.9),
    pdfItem('3', 270.1, 705.0, 4.5),
    pdfItem('SP', 298.5, 705.0, 9.7),
    pdfItem('11/04/2020', 335.0, 705.0, 42.5),
    pdfItem('ATIVO', 403.7, 705.0, 22.2),
    pdfItem('22/12/2027', 452.5, 705.0, 42.5),

    // Caso C: Série+Nº+Nome todos no mesmo item ("1 3 PEDRO LUCAS ROCHA")
    pdfItem('1 3 PEDRO LUCAS EXEMPLO', 21.7, 690.0, 125),
    pdfItem('000100000033', 197.4, 690.0, 53.9),
    pdfItem('9', 270.1, 690.0, 4.5),
    pdfItem('SP', 298.5, 690.0, 9.7),
    pdfItem('25/09/2020', 335.0, 690.0, 42.5),
    pdfItem('ATIVO', 403.7, 690.0, 22.2),
    pdfItem('22/12/2027', 452.5, 690.0, 42.5)
  ];

  const res = extrairRelatorioSedDePaginasItens([{ pageNumber: 1, items: rawItems }]);
  const alunos = res.turmas[0].alunos;
  assert.equal(alunos.length, 3);

  assert.equal(alunos[0].nr, 1);
  assert.equal(alunos[0].nome, 'MARIA CLARA EXEMPLO');

  assert.equal(alunos[1].nr, 2);
  assert.equal(alunos[1].nome, 'BEATRIZ EXEMPLO');

  assert.equal(alunos[2].nr, 3);
  assert.equal(alunos[2].serie, '1');
  assert.equal(alunos[2].nome, 'PEDRO LUCAS EXEMPLO');
});

test('4. Primeiro nome começando à esquerda do limite nominal da coluna Nome + nome longo encostando na coluna do RA', () => {
  const rawItems = [
    ...criarCabecalhoPadraoSed(),
    // Aluno 1: nome curto para ancorar xNomeMin mais à direita se fosse ingênuo
    pdfItem('1', 21.7, 720.0, 4.5),
    pdfItem('1', 44.1, 720.0, 4.5),
    pdfItem('ANA', 95.0, 720.0, 18),
    pdfItem('EXEMPLO', 115.0, 720.0, 34),
    pdfItem('000100000041', 197.4, 720.0, 53.9),
    pdfItem('4', 270.1, 720.0, 4.5),
    pdfItem('SP', 298.5, 720.0, 9.7),
    pdfItem('03/03/2020', 335.0, 720.0, 42.5),
    pdfItem('ATIVO', 403.7, 720.0, 22.2),
    pdfItem('22/12/2027', 452.5, 720.0, 42.5),

    // Aluno 2: primeiro nome inicia em x=59.5 (width=32, right=91.5) e último nome encosta/ultrapassa xRaMin (x=185, width=22, right=207, RA em 209)
    pdfItem('1', 21.7, 705.0, 4.5),
    pdfItem('2', 41.9, 705.0, 9.0),
    pdfItem('GABRIELA', 59.5, 705.0, 38.0),
    pdfItem('TESTE', 99.5, 705.0, 42.0),
    pdfItem('MONTEIRO', 143.5, 705.0, 39.5),
    pdfItem('EXEMPLO', 185.0, 705.0, 22.0),
    pdfItem('000100000042', 209.0, 705.0, 53.9),
    pdfItem('7', 270.1, 705.0, 4.5),
    pdfItem('SP', 298.5, 705.0, 9.7),
    pdfItem('14/06/2020', 335.0, 705.0, 42.5),
    pdfItem('ATIVO', 403.7, 705.0, 22.2),
    pdfItem('22/12/2027', 452.5, 705.0, 42.5)
  ];

  // Também testamos com xNomeMin artificialmente deslocado para 63 (simulando o antigo corte em xNrEnd=60.2)
  const linhas = agruparItensPorLinhaPdf(rawItems, 2.8);
  const col = {
    ...detectarECalibrarColunasTabelaSed(linhas),
    xNomeMin: 63,
    xRaMin: 194
  };
  const alunos = extrairAlunosDeLinhasPaginaSed(linhas, col);
  assert.equal(alunos.length, 2);
  assert.equal(alunos[1].nome, 'GABRIELA TESTE MONTEIRO EXEMPLO');
  assert.equal(alunos[1].raFormatado, '100000042-7');
});

test('5. Aluno sem RA (extração completa preservando nome longo mesmo sem coluna RA preenchida)', () => {
  const rawItems = [
    ...criarCabecalhoPadraoSed(),
    pdfItem('1', 21.7, 720.0, 4.5),
    pdfItem('5', 44.1, 720.0, 4.5),
    pdfItem('RAFAEL', 60.2, 720.0, 30),
    pdfItem('TESTE', 92.2, 720.0, 42),
    pdfItem('CAMPOS', 136.2, 720.0, 34),
    pdfItem('EXEMPLO', 172.2, 720.0, 38),
    // Sem RA, sem Dig., sem UF — apenas nascimento, situação e movimentação
    pdfItem('09/', 335.0, 720.0, 12.3),
    pdfItem('11/', 347.3, 720.0, 12.3),
    pdfItem('2020', 359.6, 720.0, 17.9),
    pdfItem('ATIVO', 403.7, 720.0, 22.2),
    pdfItem('22/', 452.5, 720.0, 12.2),
    pdfItem('12/', 464.7, 720.0, 12.3),
    pdfItem('2027', 477.0, 720.0, 18.0)
  ];

  const res = extrairRelatorioSedDePaginasItens([{ pageNumber: 1, items: rawItems }]);
  assert.equal(res.totalAlunosSed, 1);
  const al = res.turmas[0].alunos[0];
  assert.equal(al.nr, 5);
  assert.equal(al.nome, 'RAFAEL TESTE CAMPOS EXEMPLO');
  assert.equal(al.raLimpo, '');
  assert.equal(al.raFormatado, '');
  assert.equal(al.dataNascimento, '09/11/2020');
  assert.equal(al.situacaoNormalizada, 'ATIVO');
});

test('6. Reimportação com nome sem primeiro nome e RA igual: gera divergência visível (sem duplicar) e preserva RM, IM e Observações', () => {
  const turmaSed: TurmaRelatorioSed = {
    nrClasse: '990000001',
    turmaSed: '1° ANO A MANHA ANUAL',
    turmaCodigo: 'FUND_1A',
    tipoEnsino: 'ENSINO FUNDAMENTAL DE 9 ANOS',
    sala: '001',
    anoLetivo: '2027',
    dataGeracao: '18/12/2026',
    escola: 'ESCOLA TESTE',
    resumoTopo: { ativos: 2, transferidos: 0, abandonos: 0, ncom: 0, outros: 0, cadastrados: 2 },
    alunos: [
      {
        serie: '1',
        nr: 1,
        nome: 'PATRICIA EXEMPLO PEREIRA',
        nomeNormalizado: 'PATRICIA EXEMPLO PEREIRA',
        ra: '000100000101',
        raLimpo: '100000101',
        digRa: '0',
        raFormatado: '100000101-0',
        ufRa: 'SP',
        dataNascimento: '26/08/2020',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '22/12/2027',
        dataMovimentacaoCurta: '',
        deficiencia: ''
      },
      {
        serie: '1',
        nr: 2,
        nome: 'RICARDO TESTE DE SOUZA',
        nomeNormalizado: 'RICARDO TESTE DE SOUZA',
        ra: '000100000102',
        raLimpo: '100000102',
        digRa: '5',
        raFormatado: '100000102-5',
        ufRa: 'SP',
        dataNascimento: '14/02/2020',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '22/12/2027',
        dataMovimentacaoCurta: '',
        deficiencia: ''
      }
    ]
  };

  // Na Lista Piloto, o aluno 1 perdeu o PRIMEIRO nome ("EXEMPLO PEREIRA"), mas manteve RA, RM, IM e Observações
  const turmaPiloto = criarTurmaPiloto([
    criarAlunoPiloto({
      linhaPlanilha: 5,
      nr: 1,
      rm: '8801',
      nome: 'EXEMPLO PEREIRA',
      ra: '100000101-0',
      dataNascimento: '26/08/2020',
      direitoImagem: 'P+UE',
      observacoes: 'TIO MARCOS | @'
    }),
    criarAlunoPiloto({
      linhaPlanilha: 6,
      nr: 2,
      rm: '8802',
      nome: 'RICARDO TESTE DE SOUZA',
      ra: '100000102-5',
      dataNascimento: '14/02/2020',
      direitoImagem: 'UE',
      observacoes: 'TEG'
    })
  ]);

  const analise = analisarDiferencasTurmaPiloto(turmaSed, turmaPiloto, '18/12');
  // Nenhum aluno novo, nenhum "não consta no SED", nenhum duplicado
  assert.equal(analise.extrasNaPiloto.length, 0);
  assert.equal(analise.mudancas.length, 1);

  const div = analise.mudancas[0];
  assert.equal(div.tipo, 'DIVERGENCIA_DADOS');
  assert.equal(div.selecionada, true);
  assert.equal(div.linhaPlanilha, 5);
  assert.equal(div.nomeAtual, 'EXEMPLO PEREIRA');
  assert.equal(div.nome, 'PATRICIA EXEMPLO PEREIRA');
  assert.match(div.descricaoMudanca, /Nome incompleto/i);
  // Campos da escola 100% preservados!
  assert.equal(div.rmGravar, '8801');
  assert.equal(div.direitoImagemGravar, 'P+UE');
  assert.equal(div.observacoesGravar, 'TIO MARCOS | @');

  // Após aplicar a correção do nome, reimportar resulta em OK_SEM_ALTERACAO
  const turmaPilotoCorrigida = criarTurmaPiloto([
    criarAlunoPiloto({
      linhaPlanilha: 5,
      nr: 1,
      rm: div.rmGravar,
      nome: div.nome,
      ra: div.raGravar,
      dataNascimento: div.dataNascimentoGravar,
      direitoImagem: div.direitoImagemGravar,
      observacoes: div.observacoesGravar
    }),
    turmaPiloto.alunos[1]
  ]);
  const comparacaoApos = compararRelatorioSedComListasPiloto([turmaSed], [turmaPilotoCorrigida], '18/12');
  assert.equal(comparacaoApos[0].statusSala, 'OK_SEM_ALTERACAO');
  assert.equal(comparacaoApos[0].mudancas.length, 0);
  assert.equal(comparacaoApos[0].extrasNaPiloto.length, 0);
});

test('7. Ordem de pareamento: (2) Nº igual + sufixo sem RA/conflito (mesmo 1 palavra) e (3) nome completo exato com Nº divergente', () => {
  const turmaSed: TurmaRelatorioSed = {
    nrClasse: '990000002',
    turmaSed: '1° ANO A MANHA ANUAL',
    turmaCodigo: 'FUND_1A',
    tipoEnsino: 'ENSINO FUNDAMENTAL DE 9 ANOS',
    sala: '001',
    anoLetivo: '2027',
    dataGeracao: '18/12/2026',
    escola: 'ESCOLA TESTE',
    resumoTopo: { ativos: 2, transferidos: 0, abandonos: 0, ncom: 0, outros: 0, cadastrados: 2 },
    alunos: [
      {
        serie: '1',
        nr: 1,
        nome: 'RODRIGO FICTICIO',
        nomeNormalizado: 'RODRIGO FICTICIO',
        ra: '',
        raLimpo: '',
        digRa: '',
        raFormatado: '',
        ufRa: '',
        dataNascimento: '04/01/2021',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '22/12/2027',
        dataMovimentacaoCurta: '',
        deficiencia: ''
      },
      {
        serie: '1',
        nr: 4,
        nome: 'CAMILA EXEMPLO CASTRO',
        nomeNormalizado: 'CAMILA EXEMPLO CASTRO',
        ra: '',
        raLimpo: '',
        digRa: '',
        raFormatado: '',
        ufRa: '',
        dataNascimento: '12/05/2020',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '22/12/2027',
        dataMovimentacaoCurta: '',
        deficiencia: ''
      }
    ]
  };

  const turmaPiloto = criarTurmaPiloto([
    // Passo 2: Sem RA, Nº 1 igual, nome na planilha é apenas sufixo ("FICTICIO")
    criarAlunoPiloto({
      linhaPlanilha: 5,
      nr: 1,
      rm: '9001',
      nome: 'FICTICIO',
      ra: '',
      dataNascimento: '04/01/2021',
      direitoImagem: 'NÃO',
      observacoes: 'OBS ESCOLA 1'
    }),
    // Passo 3: Sem RA, Nº mudou de 3 -> 4, nome completo exato
    criarAlunoPiloto({
      linhaPlanilha: 6,
      nr: 3,
      rm: '9002',
      nome: 'CAMILA EXEMPLO CASTRO',
      ra: '',
      dataNascimento: '12/05/2020',
      direitoImagem: 'P',
      observacoes: 'OBS ESCOLA 2'
    })
  ]);

  const analise = analisarDiferencasTurmaPiloto(turmaSed, turmaPiloto, '18/12');
  assert.equal(analise.extrasNaPiloto.length, 0);
  assert.equal(analise.mudancas.length, 2);

  const m1 = analise.mudancas.find((m) => m.linhaPlanilha === 5)!;
  assert.equal(m1.tipo, 'DIVERGENCIA_DADOS');
  assert.equal(m1.selecionada, true);
  assert.equal(m1.nomeAtual, 'FICTICIO');
  assert.equal(m1.nome, 'RODRIGO FICTICIO');
  assert.equal(m1.rmGravar, '9001');
  assert.equal(m1.direitoImagemGravar, 'NÃO');
  assert.equal(m1.observacoesGravar, 'OBS ESCOLA 1');

  const m2 = analise.mudancas.find((m) => m.linhaPlanilha === 6)!;
  assert.equal(m2.tipo, 'DIVERGENCIA_DADOS');
  assert.equal(m2.selecionada, true);
  assert.equal(m2.nrAtual, 3);
  assert.equal(m2.nr, 4);
  assert.equal(m2.rmGravar, '9002');
  assert.equal(m2.direitoImagemGravar, 'P');
  assert.equal(m2.observacoesGravar, 'OBS ESCOLA 2');
});

test('8. Bloqueio de falso pareamento em conflito de nascimento/RA e log sob DEBUG_SED_EXTRACTION', () => {
  // Conflito de nascimento deve impedir pareamento por Nº + sufixo
  const turmaSed: TurmaRelatorioSed = {
    nrClasse: '990000003',
    turmaSed: '1° ANO A MANHA ANUAL',
    turmaCodigo: 'FUND_1A',
    tipoEnsino: 'ENSINO FUNDAMENTAL DE 9 ANOS',
    sala: '001',
    anoLetivo: '2027',
    dataGeracao: '18/12/2026',
    escola: 'ESCOLA TESTE',
    resumoTopo: { ativos: 1, transferidos: 0, abandonos: 0, ncom: 0, outros: 0, cadastrados: 1 },
    alunos: [
      {
        serie: '1',
        nr: 1,
        nome: 'CLARA TESTE EXEMPLO',
        nomeNormalizado: 'CLARA TESTE EXEMPLO',
        ra: '',
        raLimpo: '',
        digRa: '',
        raFormatado: '',
        ufRa: '',
        dataNascimento: '01/01/2020',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '22/12/2027',
        dataMovimentacaoCurta: '',
        deficiencia: ''
      }
    ]
  };
  const turmaPilotoConflito = criarTurmaPiloto([
    criarAlunoPiloto({
      linhaPlanilha: 5,
      nr: 1,
      rm: '9100',
      nome: 'TESTE EXEMPLO',
      ra: '',
      dataNascimento: '30/12/2019' // Data conflitante!
    })
  ]);
  const analiseConflito = analisarDiferencasTurmaPiloto(turmaSed, turmaPilotoConflito, '18/12');
  assert.equal(analiseConflito.mudancas[0].tipo, 'NOVO_ALUNO');
  assert.equal(analiseConflito.extrasNaPiloto.length, 1);
  assert.equal(analiseConflito.extrasNaPiloto[0].tipo, 'NAO_CONSTA_NO_SED');

  // Testar que texto alfabético ignorado em continuação distante dispara log apenas com DEBUG_SED_EXTRACTION
  const logs: any[] = [];
  const origDebug = console.debug;
  console.debug = (...args: any[]) => {
    logs.push(args);
  };
  try {
    const rawItems = [
      ...criarCabecalhoPadraoSed(),
      pdfItem('1', 21.7, 720.0, 4.5),
      pdfItem('1', 44.1, 720.0, 4.5),
      pdfItem('ALUNO TESTE EXEMPLO', 80.0, 720.0, 60),
      pdfItem('000100000050', 197.4, 720.0, 53.9),
      pdfItem('2', 270.1, 720.0, 4.5),
      pdfItem('SP', 298.5, 720.0, 9.7),
      pdfItem('10/03/2020', 335.0, 720.0, 42.5),
      pdfItem('ATIVO', 403.7, 720.0, 22.2),
      pdfItem('22/12/2027', 452.5, 720.0, 42.5),
      // Linha muito distante (dyPrev = 120pt) na zona do nome
      pdfItem('TEXTO SOLTO RODAPE', 80.0, 600.0, 80)
    ];

    extrairRelatorioSedDePaginasItens([{ pageNumber: 1, items: rawItems }], { debug: false });
    assert.equal(logs.length, 0);

    extrairRelatorioSedDePaginasItens([{ pageNumber: 1, items: rawItems }], { debug: true });
    assert.ok(logs.length >= 1, 'Deve registrar log de depuração sob DEBUG_SED_EXTRACTION');
    assert.match(String(logs[0][0]), /\[DEBUG_SED_EXTRACTION\]/);
  } finally {
    console.debug = origDebug;
  }
});
