import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import {
  agruparItensPorLinhaPdf,
  analisarDiferencasTurmaPiloto,
  compararRelatorioSedComListasPiloto,
  detectarECalibrarColunasTabelaSed,
  extrairAlunosDeLinhasPaginaSed,
  extrairCodigoCanonicoTurma,
  extrairRelatorioSedDePaginasItens,
  mapearPareamentoTurmaPiloto,
  normalizarNomeAluno,
  extrairRaBaseLimpo,
  normalizarSituacaoEscolar,
  obterDataHojeCurta,
  obterRotuloSituacao,
  extrairDiaMesCurto,
  prepararMudancasParaGravacaoPiloto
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

test('9. Matrícula Suplementar opcional — Aplicar TODOS de uma sala (sem suplementar vs com suplementar e data), preservando RM/IM/OBS', () => {
  const turmaSed: TurmaRelatorioSed = {
    nrClasse: '990000009',
    turmaSed: '2° ANO A MANHA ANUAL',
    turmaCodigo: 'FUND_2A',
    tipoEnsino: 'ENSINO FUNDAMENTAL DE 9 ANOS',
    sala: '002',
    anoLetivo: '2027',
    dataGeracao: '15/02/2027',
    escola: 'ESCOLA TESTE',
    resumoTopo: { ativos: 2, transferidos: 1, abandonos: 0, ncom: 0, outros: 0, cadastrados: 3 },
    alunos: [
      {
        serie: '2',
        nr: 1,
        nome: 'MARCOS EXEMPLO PEREIRA',
        nomeNormalizado: 'MARCOS EXEMPLO PEREIRA',
        ra: '000200000001',
        raLimpo: '200000001',
        digRa: '1',
        raFormatado: '200000001-1',
        ufRa: 'SP',
        dataNascimento: '10/01/2019',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '01/02/2027',
        dataMovimentacaoCurta: '',
        deficiencia: ''
      },
      {
        serie: '2',
        nr: 2,
        nome: 'JULIANA TESTE OLIVEIRA',
        nomeNormalizado: 'JULIANA TESTE OLIVEIRA',
        ra: '000200000002',
        raLimpo: '200000002',
        digRa: '2',
        raFormatado: '200000002-2',
        ufRa: 'SP',
        dataNascimento: '12/04/2019',
        situacao: 'TRAN',
        situacaoNormalizada: 'TRAN',
        dataMovimentacao: '18/03/2027',
        dataMovimentacaoCurta: '18/03',
        deficiencia: ''
      },
      {
        serie: '2',
        nr: 3,
        nome: 'EDUARDO FICTICIO COSTA',
        nomeNormalizado: 'EDUARDO FICTICIO COSTA',
        ra: '000200000003',
        raLimpo: '200000003',
        digRa: '3',
        raFormatado: '200000003-3',
        ufRa: 'SP',
        dataNascimento: '20/07/2019',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '15/02/2027',
        dataMovimentacaoCurta: '',
        deficiencia: 'AUTISTA'
      }
    ]
  };

  const turmaPiloto = criarTurmaPiloto([
    // Aluno 1 existente com nome cortado e MS antiga que NÃO deve ser tocada
    criarAlunoPiloto({
      linhaPlanilha: 5,
      nr: 1,
      rm: '5101',
      nome: 'EXEMPLO PEREIRA',
      ra: '200000001-1',
      dataNascimento: '10/01/2019',
      dataMovimentacao: '10/02',
      direitoImagem: 'P+UE',
      observacoes: 'MS: 10/02 | TEG'
    }),
    // Aluno 2 existente que agora foi transferido
    criarAlunoPiloto({
      linhaPlanilha: 6,
      nr: 2,
      rm: '5102',
      nome: 'JULIANA TESTE OLIVEIRA',
      ra: '200000002-2',
      dataNascimento: '12/04/2019',
      direitoImagem: 'UE',
      observacoes: 'TIO MARCOS'
    })
  ]);

  const analise = analisarDiferencasTurmaPiloto(turmaSed, turmaPiloto, '15/02');
  assert.equal(analise.mudancas.length, 3);

  // Aluno novo NÃO recebe MS nem data automaticamente na análise
  const mudNovo = analise.mudancas.find((m) => m.tipo === 'NOVO_ALUNO')!;
  assert.equal(mudNovo.dataMovGravar, '');
  assert.equal(mudNovo.observacoesGravar, 'AUTISTA');

  // Cenário A: Aplicar TODOS da sala — "Aplicar somente as correções"
  const loteSemMs = prepararMudancasParaGravacaoPiloto(analise.mudancas, {
    incluirMatriculaSuplementar: false
  });
  const gravDivSemMs = loteSemMs.find((g) => g.tipo === 'DIVERGENCIA_DADOS')!;
  const gravMovSemMs = loteSemMs.find((g) => g.tipo === 'NOVA_MOVIMENTACAO')!;
  const gravNovoSemMs = loteSemMs.find((g) => g.tipo === 'NOVO_ALUNO')!;

  assert.equal(gravDivSemMs.nome, 'MARCOS EXEMPLO PEREIRA');
  assert.equal(gravDivSemMs.rm, '5101');
  assert.equal(gravDivSemMs.direitoImagem, 'P+UE');
  assert.equal(gravDivSemMs.dataMovimentacao, '10/02');
  assert.equal(gravDivSemMs.observacoes, 'MS: 10/02 | TEG');

  assert.equal(gravMovSemMs.situacao, 'TRAN');
  assert.equal(gravMovSemMs.dataMovimentacao, '18/03');
  assert.equal(gravMovSemMs.rm, '5102');
  assert.equal(gravMovSemMs.direitoImagem, 'UE');
  assert.match(gravMovSemMs.observacoes, /TIO MARCOS/);

  assert.equal(gravNovoSemMs.nome, 'EDUARDO FICTICIO COSTA');
  assert.equal(gravNovoSemMs.dataMovimentacao, '');
  assert.equal(gravNovoSemMs.observacoes, 'AUTISTA');

  // Cenário B: Aplicar TODOS da sala — "Aplicar com matrícula suplementar" (data 15/02 para o lote inteiro)
  const loteComMs = prepararMudancasParaGravacaoPiloto(analise.mudancas, {
    incluirMatriculaSuplementar: true,
    dataMatriculaSuplementar: '15/02'
  });
  const gravDivComMs = loteComMs.find((g) => g.tipo === 'DIVERGENCIA_DADOS')!;
  const gravMovComMs = loteComMs.find((g) => g.tipo === 'NOVA_MOVIMENTACAO')!;
  const gravNovoComMs = loteComMs.find((g) => g.tipo === 'NOVO_ALUNO')!;

  // Aluno novo recebe Data Mov. e MS: 15/02 preservando a deficiência
  assert.equal(gravNovoComMs.dataMovimentacao, '15/02');
  assert.equal(gravNovoComMs.observacoes, 'MS: 15/02 | AUTISTA');

  // Aluno existente com divergência NÃO perde RM/IM/OBS nem tem sua MS antiga sobrescrita pelo lote
  assert.equal(gravDivComMs.rm, '5101');
  assert.equal(gravDivComMs.direitoImagem, 'P+UE');
  assert.equal(gravDivComMs.dataMovimentacao, '10/02');
  assert.equal(gravDivComMs.observacoes, 'MS: 10/02 | TEG');

  // Aluno transferido mantém data de movimentação do SED, sem MS
  assert.equal(gravMovComMs.situacao, 'TRAN');
  assert.equal(gravMovComMs.dataMovimentacao, '18/03');
  assert.equal(gravMovComMs.observacoes.includes('MS:'), false);
});

test('10. Matrícula Suplementar opcional — Aplicar UM ALUNO ESPECÍFICO dos dois jeitos (sem e com suplementar + data pré-preenchida)', () => {
  // Pré-preenchimento da data com hoje (DD/MM)
  assert.equal(obterDataHojeCurta(new Date(2027, 1, 9)), '09/02');

  const turmaSed: TurmaRelatorioSed = {
    nrClasse: '990000010',
    turmaSed: '2° ANO A MANHA ANUAL',
    turmaCodigo: 'FUND_2A',
    tipoEnsino: 'ENSINO FUNDAMENTAL DE 9 ANOS',
    sala: '002',
    anoLetivo: '2027',
    dataGeracao: '22/04/2027',
    escola: 'ESCOLA TESTE',
    resumoTopo: { ativos: 2, transferidos: 0, abandonos: 0, ncom: 0, outros: 0, cadastrados: 2 },
    alunos: [
      {
        serie: '2',
        nr: 1,
        nome: 'ALINE EXEMPLO MENDES',
        nomeNormalizado: 'ALINE EXEMPLO MENDES',
        ra: '000200000011',
        raLimpo: '200000011',
        digRa: '4',
        raFormatado: '200000011-4',
        ufRa: 'SP',
        dataNascimento: '05/03/2019',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '01/02/2027',
        dataMovimentacaoCurta: '',
        deficiencia: ''
      },
      {
        serie: '2',
        nr: 2,
        nome: 'DANIEL FICTICIO BARROS',
        nomeNormalizado: 'DANIEL FICTICIO BARROS',
        ra: '000200000012',
        raLimpo: '200000012',
        digRa: '8',
        raFormatado: '200000012-8',
        ufRa: 'SP',
        dataNascimento: '11/09/2019',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '22/04/2027',
        dataMovimentacaoCurta: '',
        deficiencia: ''
      }
    ]
  };

  const turmaPiloto = criarTurmaPiloto([
    criarAlunoPiloto({
      linhaPlanilha: 5,
      nr: 1,
      rm: '5201',
      nome: 'EXEMPLO MENDES',
      ra: '200000011-4',
      dataNascimento: '05/03/2019',
      direitoImagem: 'P',
      observacoes: 'TEG | TIO CARLOS'
    })
  ]);

  const analise = analisarDiferencasTurmaPiloto(turmaSed, turmaPiloto, '');
  const mudExistente = analise.mudancas.find((m) => m.tipo === 'DIVERGENCIA_DADOS')!;
  const mudNovo = {
    ...analise.mudancas.find((m) => m.tipo === 'NOVO_ALUNO')!,
    rmGravar: '5299',
    direitoImagemGravar: 'P+UE',
    observacoesGravar: 'TIO TESTE'
  };

  // Aluno específico (NOVO_ALUNO): sem MS
  const [novoSemMs] = prepararMudancasParaGravacaoPiloto([mudNovo], {
    incluirMatriculaSuplementar: false,
    aplicarEmExistentesAtivos: true
  });
  assert.equal(novoSemMs.dataMovimentacao, '');
  assert.equal(novoSemMs.observacoes, 'TIO TESTE');
  assert.equal(novoSemMs.rm, '5299');
  assert.equal(novoSemMs.direitoImagem, 'P+UE');

  // Aluno específico (NOVO_ALUNO): com MS e data 22/04
  const [novoComMs] = prepararMudancasParaGravacaoPiloto([mudNovo], {
    incluirMatriculaSuplementar: true,
    dataMatriculaSuplementar: '22/04',
    aplicarEmExistentesAtivos: true
  });
  assert.equal(novoComMs.dataMovimentacao, '22/04');
  assert.equal(novoComMs.observacoes, 'MS: 22/04 | TIO TESTE');
  assert.equal(novoComMs.rm, '5299');
  assert.equal(novoComMs.direitoImagem, 'P+UE');

  // Aluno específico (DIVERGENCIA_DADOS): sem MS
  const [divSemMs] = prepararMudancasParaGravacaoPiloto([mudExistente], {
    incluirMatriculaSuplementar: false,
    aplicarEmExistentesAtivos: true
  });
  assert.equal(divSemMs.nome, 'ALINE EXEMPLO MENDES');
  assert.equal(divSemMs.dataMovimentacao, '');
  assert.equal(divSemMs.observacoes, 'TEG | TIO CARLOS');
  assert.equal(divSemMs.rm, '5201');
  assert.equal(divSemMs.direitoImagem, 'P');

  // Aluno específico (DIVERGENCIA_DADOS): com MS e data 22/04
  const [divComMs] = prepararMudancasParaGravacaoPiloto([mudExistente], {
    incluirMatriculaSuplementar: true,
    dataMatriculaSuplementar: '22/04',
    aplicarEmExistentesAtivos: true
  });
  assert.equal(divComMs.nome, 'ALINE EXEMPLO MENDES');
  assert.equal(divComMs.dataMovimentacao, '22/04');
  assert.equal(divComMs.observacoes, 'MS: 22/04 | TEG | TIO CARLOS');
  assert.equal(divComMs.rm, '5201');
  assert.equal(divComMs.direitoImagem, 'P');
});

test('11. Data de movimentação divergente em aluno movimentado gera DIVERGENCIA_DADOS selecionada (sem afetar MS de ativo)', () => {
  const turmaSed: TurmaRelatorioSed = {
    nrClasse: '990000011',
    turmaSed: '1° ANO A MANHA ANUAL',
    turmaCodigo: 'FUND_1A',
    tipoEnsino: 'ENSINO FUNDAMENTAL DE 9 ANOS',
    sala: '001',
    anoLetivo: '2027',
    dataGeracao: '20/03/2027',
    escola: 'ESCOLA TESTE',
    resumoTopo: { ativos: 1, transferidos: 1, abandonos: 0, ncom: 0, outros: 0, cadastrados: 2 },
    alunos: [
      {
        serie: '1',
        nr: 1,
        nome: 'TIAGO EXEMPLO LIMA',
        nomeNormalizado: 'TIAGO EXEMPLO LIMA',
        ra: '000300000001',
        raLimpo: '300000001',
        digRa: '5',
        raFormatado: '300000001-5',
        ufRa: 'SP',
        dataNascimento: '10/03/2020',
        situacao: 'TRAN',
        situacaoNormalizada: 'TRAN',
        dataMovimentacao: '15/03/2027',
        dataMovimentacaoCurta: '15/03',
        deficiencia: ''
      },
      {
        serie: '1',
        nr: 2,
        nome: 'VITORIA EXEMPLO RAMOS',
        nomeNormalizado: 'VITORIA EXEMPLO RAMOS',
        ra: '000300000002',
        raLimpo: '300000002',
        digRa: '9',
        raFormatado: '300000002-9',
        ufRa: 'SP',
        dataNascimento: '21/06/2020',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '22/12/2027',
        dataMovimentacaoCurta: '',
        deficiencia: ''
      }
    ]
  };

  const turmaPiloto = criarTurmaPiloto([
    criarAlunoPiloto({
      linhaPlanilha: 5,
      nr: 1,
      rm: '6101',
      nome: 'TIAGO EXEMPLO LIMA',
      ra: '300000001-5',
      situacao: 'TRAN',
      dataMovimentacao: '10/03', // Divergente de 15/03 no SED!
      dataNascimento: '10/03/2020',
      direitoImagem: 'UE',
      observacoes: 'TR: 10/03 | TEG'
    }),
    criarAlunoPiloto({
      linhaPlanilha: 6,
      nr: 2,
      rm: '6102',
      nome: 'VITORIA EXEMPLO RAMOS',
      ra: '300000002-9',
      situacao: '',
      dataMovimentacao: '12/02', // Data de MS da escola em aluno ATIVO — não deve acusar divergência!
      dataNascimento: '21/06/2020',
      direitoImagem: 'P+UE',
      observacoes: 'MS: 12/02'
    })
  ]);

  const analise = analisarDiferencasTurmaPiloto(turmaSed, turmaPiloto, '');
  assert.equal(analise.mudancas.length, 1);
  const m = analise.mudancas[0];
  assert.equal(m.tipo, 'DIVERGENCIA_DADOS');
  assert.equal(m.selecionada, true);
  assert.equal(m.linhaPlanilha, 5);
  assert.equal(m.dataMovAtual, '10/03');
  assert.equal(m.dataMovGravar, '15/03');
  assert.match(m.descricaoMudanca, /Data de movimentação divergente/i);
  assert.equal(m.rmGravar, '6101');
  assert.equal(m.direitoImagemGravar, 'UE');
  assert.equal(m.observacoesGravar, 'TR: 10/03 | TEG');
});

test('12. Data de nascimento divergente com RA igual gera DIVERGENCIA_DADOS selecionada sem quebrar pareamento nem duplicar', () => {
  const turmaSed: TurmaRelatorioSed = {
    nrClasse: '990000012',
    turmaSed: '1° ANO A MANHA ANUAL',
    turmaCodigo: 'FUND_1A',
    tipoEnsino: 'ENSINO FUNDAMENTAL DE 9 ANOS',
    sala: '001',
    anoLetivo: '2027',
    dataGeracao: '20/03/2027',
    escola: 'ESCOLA TESTE',
    resumoTopo: { ativos: 1, transferidos: 0, abandonos: 0, ncom: 0, outros: 0, cadastrados: 1 },
    alunos: [
      {
        serie: '1',
        nr: 1,
        nome: 'RENATA EXEMPLO DUARTE',
        nomeNormalizado: 'RENATA EXEMPLO DUARTE',
        ra: '000300000301',
        raLimpo: '300000301',
        digRa: '4',
        raFormatado: '300000301-4',
        ufRa: 'SP',
        dataNascimento: '05/06/2020',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '01/02/2027',
        dataMovimentacaoCurta: '',
        deficiencia: ''
      }
    ]
  };

  const turmaPiloto = criarTurmaPiloto([
    criarAlunoPiloto({
      linhaPlanilha: 5,
      nr: 1,
      rm: '6201',
      nome: 'RENATA EXEMPLO DUARTE',
      ra: '300000301-4',
      dataNascimento: '06/05/2020', // Dia/mês invertido na planilha
      direitoImagem: 'NÃO',
      observacoes: 'TIO PEDRO'
    })
  ]);

  const analise = analisarDiferencasTurmaPiloto(turmaSed, turmaPiloto, '');
  assert.equal(analise.extrasNaPiloto.length, 0);
  assert.equal(analise.mudancas.length, 1);

  const m = analise.mudancas[0];
  assert.equal(m.tipo, 'DIVERGENCIA_DADOS');
  assert.equal(m.selecionada, true);
  assert.equal(m.linhaPlanilha, 5);
  assert.equal(m.dataNascimentoAtual, '06/05/2020');
  assert.equal(m.dataNascimentoGravar, '05/06/2020');
  assert.match(m.descricaoMudanca, /Data de nascimento divergente/i);
  assert.equal(m.rmGravar, '6201');
  assert.equal(m.direitoImagemGravar, 'NÃO');
  assert.equal(m.observacoesGravar, 'TIO PEDRO');
});

test('13. Mapeamento canônico único de siglas de situação (NC/NCOM, DESI/CEDE, OBITO/OBIT e secundárias) e reimportação limpa', () => {
  // Aliases canônicos
  assert.equal(normalizarSituacaoEscolar('NC'), 'NCOM');
  assert.equal(normalizarSituacaoEscolar('NCOM'), 'NCOM');
  assert.equal(normalizarSituacaoEscolar('NCON'), 'NCOM');
  assert.equal(normalizarSituacaoEscolar('NÃO COMPARECIMENTO'), 'NCOM');

  assert.equal(normalizarSituacaoEscolar('DESI'), 'CEDE');
  assert.equal(normalizarSituacaoEscolar('CEDE'), 'CEDE');
  assert.equal(normalizarSituacaoEscolar('DESISTÊNCIA'), 'CEDE');

  assert.equal(normalizarSituacaoEscolar('OBITO'), 'OBIT');
  assert.equal(normalizarSituacaoEscolar('ÓBITO'), 'OBIT');
  assert.equal(normalizarSituacaoEscolar('OBIT'), 'OBIT');
  assert.equal(normalizarSituacaoEscolar('FALECIDO'), 'OBIT');

  assert.equal(normalizarSituacaoEscolar('CONCLUÍDO'), 'CONC');
  assert.equal(normalizarSituacaoEscolar('PROMOVIDO'), 'PROM');
  assert.equal(normalizarSituacaoEscolar('RETIDO'), 'RETI');
  assert.equal(normalizarSituacaoEscolar('RECLASSIFICADO'), 'RECL');
  assert.equal(normalizarSituacaoEscolar('TR'), 'TRAN');
  assert.equal(normalizarSituacaoEscolar('BAIXA TRANSF'), 'BXTR');

  assert.match(obterRotuloSituacao('OBITO'), /OBIT/);
  assert.match(obterRotuloSituacao('DESI'), /CEDE/);
  assert.match(obterRotuloSituacao('NC'), /NCOM/);
  assert.match(obterRotuloSituacao('CONCLUIDO'), /CONC/);

  // Reimportação limpa: planilha com NC/DESI/OBITO vs SED com NCOM/CEDE/OBIT -> sem alterações
  const turmaSed: TurmaRelatorioSed = {
    nrClasse: '990000013',
    turmaSed: '1° ANO A MANHA ANUAL',
    turmaCodigo: 'FUND_1A',
    tipoEnsino: 'ENSINO FUNDAMENTAL DE 9 ANOS',
    sala: '001',
    anoLetivo: '2027',
    dataGeracao: '20/03/2027',
    escola: 'ESCOLA TESTE',
    resumoTopo: { ativos: 0, transferidos: 0, abandonos: 0, ncom: 1, outros: 2, cadastrados: 3 },
    alunos: [
      {
        serie: '1',
        nr: 1,
        nome: 'ALUNO UM EXEMPLO',
        nomeNormalizado: 'ALUNO UM EXEMPLO',
        ra: '000400000001',
        raLimpo: '400000001',
        digRa: '1',
        raFormatado: '400000001-1',
        ufRa: 'SP',
        dataNascimento: '01/01/2020',
        situacao: 'NCOM',
        situacaoNormalizada: 'NCOM',
        dataMovimentacao: '10/02/2027',
        dataMovimentacaoCurta: '10/02',
        deficiencia: ''
      },
      {
        serie: '1',
        nr: 2,
        nome: 'ALUNO DOIS EXEMPLO',
        nomeNormalizado: 'ALUNO DOIS EXEMPLO',
        ra: '000400000002',
        raLimpo: '400000002',
        digRa: '2',
        raFormatado: '400000002-2',
        ufRa: 'SP',
        dataNascimento: '02/02/2020',
        situacao: 'CEDE',
        situacaoNormalizada: 'CEDE',
        dataMovimentacao: '11/02/2027',
        dataMovimentacaoCurta: '11/02',
        deficiencia: ''
      },
      {
        serie: '1',
        nr: 3,
        nome: 'ALUNO TRES EXEMPLO',
        nomeNormalizado: 'ALUNO TRES EXEMPLO',
        ra: '000400000003',
        raLimpo: '400000003',
        digRa: '3',
        raFormatado: '400000003-3',
        ufRa: 'SP',
        dataNascimento: '03/03/2020',
        situacao: 'OBIT',
        situacaoNormalizada: 'OBIT',
        dataMovimentacao: '12/02/2027',
        dataMovimentacaoCurta: '12/02',
        deficiencia: ''
      }
    ]
  };

  const turmaPiloto = criarTurmaPiloto([
    criarAlunoPiloto({
      linhaPlanilha: 5,
      nr: 1,
      nome: 'ALUNO UM EXEMPLO',
      ra: '400000001-1',
      dataNascimento: '01/01/2020',
      situacao: 'NC',
      dataMovimentacao: '10/02'
    }),
    criarAlunoPiloto({
      linhaPlanilha: 6,
      nr: 2,
      nome: 'ALUNO DOIS EXEMPLO',
      ra: '400000002-2',
      dataNascimento: '02/02/2020',
      situacao: 'DESI',
      dataMovimentacao: '11/02'
    }),
    criarAlunoPiloto({
      linhaPlanilha: 7,
      nr: 3,
      nome: 'ALUNO TRES EXEMPLO',
      ra: '400000003-3',
      dataNascimento: '03/03/2020',
      situacao: 'OBITO',
      dataMovimentacao: '12/02'
    })
  ]);

  const comp = compararRelatorioSedComListasPiloto([turmaSed], [turmaPiloto], '');
  assert.equal(comp[0].statusSala, 'OK_SEM_ALTERACAO');
  assert.equal(comp[0].mudancas.length, 0);
});

test('14. Turmas AEE MANHA / AEE TARDE têm código canônico estável mesmo com "ANUAL" e pareiam sem depender de sobreposição de alunos', () => {
  assert.equal(extrairCodigoCanonicoTurma('AEE MANHA'), 'AEE_MANHA');
  assert.equal(extrairCodigoCanonicoTurma('AEE MANHÃ ANUAL'), 'AEE_MANHA');
  assert.equal(extrairCodigoCanonicoTurma('AEE MATUTINO ANUAL'), 'AEE_MANHA');
  assert.equal(extrairCodigoCanonicoTurma('AEE TARDE'), 'AEE_TARDE');
  assert.equal(extrairCodigoCanonicoTurma('AEE TARDE ANUAL'), 'AEE_TARDE');
  assert.equal(extrairCodigoCanonicoTurma('AEE À TARDE'), 'AEE_TARDE');
  assert.equal(extrairCodigoCanonicoTurma('AEE VESPERTINO ANUAL'), 'AEE_TARDE');
  assert.equal(extrairCodigoCanonicoTurma('AEE A'), 'AEE_A');
  assert.equal(extrairCodigoCanonicoTurma('AEE - A MANHA ANUAL'), 'AEE_A');

  const sedAeeManha: TurmaRelatorioSed = {
    nrClasse: '990000014',
    turmaSed: 'AEE MANHA ANUAL',
    turmaCodigo: extrairCodigoCanonicoTurma('AEE MANHA ANUAL'),
    tipoEnsino: 'ATENDIMENTO EDUCACIONAL ESPECIALIZADO',
    sala: 'AEE1',
    anoLetivo: '2027',
    dataGeracao: '20/03/2027',
    escola: 'ESCOLA TESTE',
    resumoTopo: { ativos: 1, transferidos: 0, abandonos: 0, ncom: 0, outros: 0, cadastrados: 1 },
    alunos: [
      {
        serie: 'AEE',
        nr: 1,
        nome: 'LUCAS EXEMPLO MANHA',
        nomeNormalizado: 'LUCAS EXEMPLO MANHA',
        ra: '000500000001',
        raLimpo: '500000001',
        digRa: '1',
        raFormatado: '500000001-1',
        ufRa: 'SP',
        dataNascimento: '10/03/2020',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '01/02/2027',
        dataMovimentacaoCurta: '',
        deficiencia: 'AUTISTA'
      }
    ]
  };
  const sedAeeTarde: TurmaRelatorioSed = {
    ...sedAeeManha,
    nrClasse: '990000015',
    turmaSed: 'AEE TARDE ANUAL',
    turmaCodigo: extrairCodigoCanonicoTurma('AEE TARDE ANUAL'),
    sala: 'AEE2',
    alunos: [
      {
        ...sedAeeManha.alunos[0],
        nome: 'SOFIA EXEMPLO TARDE',
        nomeNormalizado: 'SOFIA EXEMPLO TARDE',
        ra: '000500000002',
        raLimpo: '500000002',
        digRa: '2',
        raFormatado: '500000002-2'
      }
    ]
  };

  // Planilhas vazias (0% de sobreposição de alunos) — o pareamento precisa funcionar só pelo código canônico!
  const pilAeeManha: TurmaListaPilotoDrive = {
    ...criarTurmaPiloto([]),
    idUnico: 'aee-m::Aba1',
    planilhaId: 'aee-m',
    planilhaNome: 'AEE MANHÃ - LISTA PILOTO',
    turmaCodigo: extrairCodigoCanonicoTurma('AEE MANHÃ - LISTA PILOTO'),
    turmaExibicao: 'AEE MANHÃ'
  };
  const pilAeeTarde: TurmaListaPilotoDrive = {
    ...criarTurmaPiloto([]),
    idUnico: 'aee-t::Aba1',
    planilhaId: 'aee-t',
    planilhaNome: 'AEE TARDE - LISTA PILOTO',
    turmaCodigo: extrairCodigoCanonicoTurma('AEE TARDE - LISTA PILOTO'),
    turmaExibicao: 'AEE TARDE'
  };

  const comps = compararRelatorioSedComListasPiloto(
    [sedAeeManha, sedAeeTarde],
    [pilAeeTarde, pilAeeManha],
    ''
  );
  assert.equal(comps.length, 2);
  const cManha = comps.find((c) => c.turmaSed?.nrClasse === '990000014')!;
  const cTarde = comps.find((c) => c.turmaSed?.nrClasse === '990000015')!;
  assert.equal(cManha.turmaPiloto?.planilhaId, 'aee-m');
  assert.equal(cTarde.turmaPiloto?.planilhaId, 'aee-t');
});

test('15. Tabela "Ver Todos os Alunos" (mapearPareamentoTurmaPiloto) cruza por identidade mesmo quando o aluno troca de número de chamada', () => {
  const turmaSed: TurmaRelatorioSed = {
    nrClasse: '990000016',
    turmaSed: '1° ANO A MANHA ANUAL',
    turmaCodigo: 'FUND_1A',
    tipoEnsino: 'ENSINO FUNDAMENTAL DE 9 ANOS',
    sala: '001',
    anoLetivo: '2027',
    dataGeracao: '20/03/2027',
    escola: 'ESCOLA TESTE',
    resumoTopo: { ativos: 3, transferidos: 0, abandonos: 0, ncom: 0, outros: 0, cadastrados: 3 },
    alunos: [
      {
        serie: '1',
        nr: 5,
        nome: 'BRUNO EXEMPLO NOVAES',
        nomeNormalizado: 'BRUNO EXEMPLO NOVAES',
        ra: '000600000001',
        raLimpo: '600000001',
        digRa: '7',
        raFormatado: '600000001-7',
        ufRa: 'SP',
        dataNascimento: '10/03/2020',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '01/02/2027',
        dataMovimentacaoCurta: '',
        deficiencia: ''
      },
      {
        serie: '1',
        nr: 8,
        nome: 'LARISSA FICTICIA TEIXEIRA',
        nomeNormalizado: 'LARISSA FICTICIA TEIXEIRA',
        ra: '',
        raLimpo: '',
        digRa: '',
        raFormatado: '',
        ufRa: '',
        dataNascimento: '15/08/2020',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '01/02/2027',
        dataMovimentacaoCurta: '',
        deficiencia: ''
      },
      {
        serie: '1',
        nr: 9,
        nome: 'MATHEUS EXEMPLO CAMPOS',
        nomeNormalizado: 'MATHEUS EXEMPLO CAMPOS',
        ra: '',
        raLimpo: '',
        digRa: '',
        raFormatado: '',
        ufRa: '',
        dataNascimento: '22/09/2020',
        situacao: 'ATIVO',
        situacaoNormalizada: 'ATIVO',
        dataMovimentacao: '01/02/2027',
        dataMovimentacaoCurta: '',
        deficiencia: ''
      }
    ]
  };

  const turmaPiloto = criarTurmaPiloto([
    // Trocou de número: era N° 2 na Piloto, agora é N° 5 no SED (cruza por RA)
    criarAlunoPiloto({
      linhaPlanilha: 5,
      nr: 2,
      rm: '7001',
      nome: 'BRUNO EXEMPLO NOVAES',
      ra: '600000001-7',
      dataNascimento: '10/03/2020',
      direitoImagem: 'P+UE',
      observacoes: 'TEG'
    }),
    // Trocou de número sem RA: era N° 7 na Piloto, agora é N° 8 no SED (cruza por nome completo exato)
    criarAlunoPiloto({
      linhaPlanilha: 6,
      nr: 7,
      rm: '7002',
      nome: 'LARISSA FICTICIA TEIXEIRA',
      ra: '',
      dataNascimento: '15/08/2020',
      direitoImagem: 'UE',
      observacoes: 'TIO CARLOS'
    }),
    // Mesmo número mas sem primeiro nome (cruza por N° + sufixo)
    criarAlunoPiloto({
      linhaPlanilha: 7,
      nr: 9,
      rm: '7003',
      nome: 'EXEMPLO CAMPOS',
      ra: '',
      dataNascimento: '22/09/2020',
      direitoImagem: 'P',
      observacoes: '@'
    })
  ]);

  const mapa = mapearPareamentoTurmaPiloto(turmaSed, turmaPiloto);
  assert.equal(mapa.size, 3);
  assert.equal(mapa.get(0)?.rm, '7001');
  assert.equal(mapa.get(0)?.nr, 2);
  assert.equal(mapa.get(1)?.rm, '7002');
  assert.equal(mapa.get(1)?.nr, 7);
  assert.equal(mapa.get(2)?.rm, '7003');
  assert.equal(mapa.get(2)?.nome, 'EXEMPLO CAMPOS');
});

test('16. Paridade do backend Apps Script (BACK_ListaPiloto.js): sanitização, títulos RA, strip defensivo, RA base, siglas, AEE e mesclagem de duplicata com nome completo', (t) => {
  const dirAtual = path.dirname(fileURLToPath(import.meta.url));
  const raizRepo = path.resolve(dirAtual, '..', '..', '..');
  const candidatos = [
    path.join(raizRepo, 'apps-script', 'BACK_ListaPiloto.js'),
    path.join(raizRepo, 'backend-clasp', 'BACK_ListaPiloto.js')
  ];
  const caminhoGas = candidatos.find((p) => fs.existsSync(p));
  if (!caminhoGas) {
    t.skip('BACK_ListaPiloto.js não presente neste clone (ex.: backend-clasp fora do Git)');
    return;
  }

  const codigo = fs.readFileSync(caminhoGas, 'utf8');
  const celulasGravadas: Record<string, any> = {};
  const criarRangeMock = (row: number, col: number, numRows = 1, numCols = 1) => ({
    setNumberFormat: () => {},
    setValue: (v: any) => {
      celulasGravadas[`${row}:${col}`] = v;
    },
    setValues: () => {},
    setBackground: () => {},
    setBackgrounds: () => {},
    clearContent: () => {},
    copyTo: () => {},
    getDisplayValues: () => {
      const baseMatriz = [
        ['1° ANO A MANHA', '', '', '', '', '', '', '', ''],
        ['CLASSE: 1° ANO A', '', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', '', ''],
        ['RM', 'N°', 'NOME DO ALUNO', 'SIT.', 'DATA MOV.', 'DATA NASC.', 'RA DO ALUNO', 'IM', 'OBSERVAÇÕES'],
        ['4501', '1', 'CARLOS\nALBERTO\tEXEMPLO', 'NC', '10/02', '10/03/2020', '000100000001-2 SP', 'P+UE', 'TEG']
      ];
      return baseMatriz.slice(row - 1, row - 1 + numRows).map((r) => r.slice(col - 1, col - 1 + numCols));
    }
  });

  const mockSheet = {
    getName: () => 'Aba1',
    getLastRow: () => 5,
    getLastColumn: () => 9,
    getMaxRows: () => 50,
    getRange: (row: number, col: number, numRows?: number, numCols?: number) =>
      criarRangeMock(row, col, numRows || 1, numCols || 1)
  };

  const sandbox: Record<string, any> = {
    MIME_GOOGLE_SHEETS: 'application/vnd.google-apps.spreadsheet',
    extrairIdDrive: (x: string) => String(x || '').trim(),
    DriveApp: {
      getFileById: () => ({
        getName: () => '1° ANO A MANHA',
        getMimeType: () => 'application/vnd.google-apps.spreadsheet'
      })
    },
    SpreadsheetApp: {
      openById: () => ({
        getSheetByName: () => mockSheet,
        getSheets: () => [mockSheet]
      }),
      CopyPasteType: { PASTE_FORMAT: 'PASTE_FORMAT' }
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(codigo, sandbox);

  // 1) Sanitização de \r\n\t no nome ao ler + variações de título RA ("RA DO ALUNO") + sigla canônica ("NC" -> "NCOM")
  const turmaLida = sandbox.extrairDadosAbaListaPiloto_(
    mockSheet,
    {
      id: 'sheet-1',
      nome: 'AEE MANHA ANUAL - LISTA PILOTO',
      url: 'https://docs.google.com/spreadsheets/d/sheet-1',
      mimeType: 'application/vnd.google-apps.spreadsheet'
    },
    false
  );
  assert.equal(turmaLida.turmaCodigo, 'AEE_MANHA');
  assert.equal(turmaLida.alunos.length, 1);
  assert.equal(turmaLida.alunos[0].nome, 'CARLOS ALBERTO EXEMPLO');
  assert.equal(turmaLida.alunos[0].raLimpo, '100000001');
  assert.equal(turmaLida.alunos[0].situacaoNormalizada, 'NCOM');

  // 2) Variações do título da coluna RA
  for (const tituloRa of ['RA', 'R.A', 'R.A.', 'N. RA', 'NUM RA', 'RA ALUNO', 'RA DO ALUNO', 'REGISTRO DO ALUNO']) {
    const cab = sandbox.localizarCabecalhoListaPiloto_([
      ['RM', 'Nº', 'NOME', 'SIT.', 'DATA MOV.', 'NASC.', tituloRa, 'IM', 'OBS']
    ]);
    assert.ok(cab, `Cabeçalho deveria ser reconhecido para "${tituloRa}"`);
    assert.equal(cab.colunas.ra, 6, `Coluna RA deveria ser índice 6 para "${tituloRa}"`);
  }

  // 3) Extração de RA base e dígito com -, –, /, espaço e UFs diversas
  assert.equal(sandbox.extrairRaBaseLimpoPiloto_('00012345678-9 SP'), '12345678');
  assert.equal(sandbox.extrairRaBaseLimpoPiloto_('00012345678–X MG'), '12345678');
  assert.equal(sandbox.extrairRaBaseLimpoPiloto_('00012345678/7 RJ'), '12345678');
  assert.equal(sandbox.extrairRaBaseLimpoPiloto_('00012345678 5 SP'), '12345678');
  assert.equal(sandbox.extrairDigitoRaPiloto_('00012345678-X MG'), 'X');
  assert.equal(sandbox.extrairDigitoRaPiloto_('00012345678/7 RJ'), '7');

  // 4) Siglas de situação canônicas e AEE MANHA/TARDE com "ANUAL"
  assert.equal(sandbox.normalizarSituacaoPiloto_('NC'), 'NCOM');
  assert.equal(sandbox.normalizarSituacaoPiloto_('DESI'), 'CEDE');
  assert.equal(sandbox.normalizarSituacaoPiloto_('OBITO'), 'OBIT');
  assert.equal(sandbox.normalizarSituacaoPiloto_('CONCLUIDO'), 'CONC');
  assert.equal(sandbox.normalizarSituacaoPiloto_('PROMOVIDO'), 'PROM');
  assert.equal(sandbox.normalizarSituacaoPiloto_('RETIDO'), 'RETI');
  assert.equal(sandbox.normalizarSituacaoPiloto_('RECLASSIFICADO'), 'RECL');
  assert.equal(sandbox.extrairCodigoCanonicoTurmaPiloto_('AEE MANHA ANUAL', ''), 'AEE_MANHA');
  assert.equal(sandbox.extrairCodigoCanonicoTurmaPiloto_('AEE TARDE ANUAL', ''), 'AEE_TARDE');
  assert.equal(sandbox.extrairCodigoCanonicoTurmaPiloto_('AEE À TARDE', ''), 'AEE_TARDE');

  // 5) Strip defensivo de RA embutido na escrita (mesmo quando ra já está preenchido) + sem MS quando dataMovimentacao === ''
  sandbox.aplicarAtualizacoesEmUmaPlanilhaListaPiloto_({
    planilhaId: 'sheet-1',
    nomeAba: 'Aba1',
    reorganizarPorNr: false,
    mudancas: [
      {
        tipo: 'NOVO_ALUNO',
        nr: 2,
        nome: 'MARIANA\nEXEMPLO  000200000099-5 SP',
        rm: '4599',
        situacao: '',
        dataMovimentacao: '',
        dataNascimento: '01/05/2020',
        ra: '200000099-5',
        direitoImagem: 'P+UE',
        observacoes: 'TEG'
      }
    ]
  });
  assert.equal(celulasGravadas['6:3'], 'MARIANA EXEMPLO');
  assert.equal(celulasGravadas['6:7'], '200000099-5');
  assert.equal(celulasGravadas['6:5'], undefined); // Data Mov. não é tocada para ativo sem MS
  assert.equal(celulasGravadas['6:9'], 'TEG');

  // 6) mesclarRegistrosDuplicadosPiloto_ prioriza o nome mais completo quando uma duplicata estiver cortada
  const dupCortada = {
    linhaOriginal: 5,
    rm: '4501',
    nr: 1,
    nome: 'CLARA EXEMPLO SILVA',
    nomeNorm: 'CLARA EXEMPLO SILVA',
    situacao: '',
    dataMov: '',
    nascimento: '10/03/2020',
    ra: '100000001',
    raLimpo: '100000001',
    im: 'P+UE',
    observacoes: 'TEG',
    extrasCols: []
  };
  const dupCompleta = {
    linhaOriginal: 12,
    rm: '',
    nr: 15,
    nome: 'MARIA CLARA EXEMPLO SILVA',
    nomeNorm: 'MARIA CLARA EXEMPLO SILVA',
    situacao: '',
    dataMov: '',
    nascimento: '10/03/2020',
    ra: '100000001-2',
    raLimpo: '100000001',
    im: '',
    observacoes: 'TIO CARLOS',
    extrasCols: []
  };

  // Mesmo quando o registro prioritário (base, N° 1) tem o nome cortado e extra está marcado como removido
  const mescladoA = sandbox.mesclarRegistrosDuplicadosPiloto_(
    dupCortada,
    dupCompleta,
    { '100000001': 1 },
    {},
    true
  );
  assert.equal(mescladoA.nome, 'MARIA CLARA EXEMPLO SILVA');
  assert.equal(mescladoA.rm, '4501');
  assert.equal(mescladoA.im, 'P+UE');
  assert.equal(mescladoA.ra, '100000001-2');
  assert.equal(mescladoA.observacoes, 'TEG | TIO CARLOS');

  // E na ordem inversa (base completa, extra cortada) mantém o nome completo
  const mescladoB = sandbox.mesclarRegistrosDuplicadosPiloto_(
    dupCompleta,
    dupCortada,
    { '100000001': 1 },
    {},
    false
  );
  assert.equal(mescladoB.nome, 'MARIA CLARA EXEMPLO SILVA');
  assert.equal(mescladoB.rm, '4501');
  assert.equal(mescladoB.im, 'P+UE');
});
