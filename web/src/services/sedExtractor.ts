import type {
  AlunoListaPilotoDrive,
  AlunoRelatorioSed,
  ComparacaoTurmaPiloto,
  MudancaDetectadaPiloto,
  TurmaListaPilotoDrive,
  TurmaRelatorioSed
} from '../types/sbf';

export function removerAcentos(texto: string): string {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function removerRaEmbutidoDoNome(nome: string): string {
  return String(nome || '')
    .replace(
      /\s+(?:R\.?A\.?\s*:?\s*)?0*\d[\d.]{4,14}\d(?:\s*[-–/]\s*[0-9X]|\s+[0-9X](?=\s+[A-Z]{2}\b|\s*$))?(?:\s+[A-Z]{2})?(?:\s+\d{2}\/\d{2}\/\d{4})?(?:\s+(?:ATIVO|BXTR|TRAN|TRANSF|NCOM|REMA|CEDE|ABAN))?\s*$/i,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizarNomeAluno(nome: string): string {
  return removerAcentos(removerRaEmbutidoDoNome(nome))
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizarSituacaoEscolar(sit: string): string {
  const limpo = removerAcentos(sit).toUpperCase().replace(/[^A-Z]/g, '');
  if (!limpo || limpo === 'ATIVO' || limpo === 'MATRICULADO' || limpo === 'FREQUENTE') {
    return 'ATIVO';
  }
  if (limpo === 'TR' || limpo === 'TRAN' || limpo === 'TRANSF' || limpo === 'TRANSFERIDO') {
    return 'TRAN';
  }
  if (limpo === 'BXTR' || limpo === 'BAIXATRANSF' || limpo === 'BAIXATRANSFERENCIA') {
    return 'BXTR';
  }
  if (limpo === 'NCOM' || limpo === 'NCON' || limpo === 'NAOCOMPARECIMENTO') {
    return 'NCOM';
  }
  if (limpo === 'REMA' || limpo === 'REM' || limpo === 'REMANEJADO' || limpo === 'REMANEJAMENTO') {
    return 'REMA';
  }
  if (limpo === 'CEDE' || limpo === 'CESSAO' || limpo === 'DESISTENCIA') {
    return 'CEDE';
  }
  if (limpo === 'ABAN' || limpo === 'ABANDONO') {
    return 'ABAN';
  }
  return limpo;
}

export function obterRotuloSituacao(sigla: string): string {
  const s = normalizarSituacaoEscolar(sigla);
  switch (s) {
    case 'ATIVO':
      return 'ATIVO (Matriculado)';
    case 'BXTR':
      return 'BXTR (Baixa por Transferência)';
    case 'TRAN':
      return 'TRAN (Transferido)';
    case 'NCOM':
      return 'NCOM (Não Comparecimento)';
    case 'REMA':
      return 'REMA (Remanejado)';
    case 'CEDE':
      return 'CEDE (Cessão por Desistência)';
    case 'ABAN':
      return 'ABAN (Abandono)';
    default:
      return s;
  }
}

export function extrairDiaMesCurto(dataStr: string): string {
  const limpo = String(dataStr || '').trim();
  if (!limpo) return '';
  const m = limpo.match(/(\d{1,2})\/(\d{1,2})/);
  if (!m) return limpo;
  const dia = ('0' + m[1]).slice(-2);
  const mes = ('0' + m[2]).slice(-2);
  return `${dia}/${mes}`;
}

export function extrairRaBaseLimpo(raStr: string): string {
  const limpo = String(raStr || '').toUpperCase().trim();
  if (!limpo) return '';
  const partes = limpo.split('-');
  return partes[0].replace(/\D+/g, '').replace(/^0+/, '');
}

export function obterNomeTurmaDaPlanilha(nomeArquivoOuPlanilha: string): string {
  const bruto = String(nomeArquivoOuPlanilha || '').trim();
  if (!bruto) return '';
  const limpo = bruto
    .replace(/\.(xlsx|xls|pdf)$/i, '')
    .replace(/\s*[-–]\s*LISTA\s*PILOTO.*$/i, '')
    .replace(/^LISTA\s*PILOTO\s*[-–]?\s*/i, '')
    .trim();
  return limpo || bruto.replace(/\.(xlsx|xls|pdf)$/i, '').trim();
}

export function extrairCodigoCanonicoTurma(texto: string): string {
  const t = removerAcentos(texto)
    .toUpperCase()
    .replace(/[º°ª]/g, ' ');

  // 1. AEE (Atendimento Educacional Especializado)
  const mAee = t.match(/\bAEE\s*[-–]?\s*([A-Z])\b/);
  if (mAee) {
    return `AEE_${mAee[1]}`;
  }

  // 2. Educação Infantil / Pré-Escola / Etapa / Maternal / Berçário
  if (/\b(PRE|ETAPA|INFANTIL|FASE|MATERNAL|BERCARIO|JARDIM)\b/.test(t)) {
    let etapaNum = '';
    if (/\b(2|II|SEGUNDA)\b/.test(t)) etapaNum = '2';
    else if (/\b(1|I|PRIMEIRA)\b/.test(t)) etapaNum = '1';
    else if (/\b(3|III|TERCEIRA)\b/.test(t)) etapaNum = '3';

    const tSemTermos = t.replace(
      /\b(MANHA|TARDE|INTEGRAL|ANUAL|LISTA|PILOTO|ESCOLA|INFANTIL|EDUCACAO|ETAPA|PRE|FASE|MATERNAL|BERCARIO|JARDIM|SALA|CLASSE)\b/g,
      ' '
    );
    const mLetraPre = tSemTermos.match(/\b([A-H])\b/);
    const letraPre = mLetraPre ? mLetraPre[1] : '';
    return `PRE_${etapaNum}${letraPre}`;
  }

  // 3. Ensino Fundamental (1º ao 9º Ano)
  const mFund = t.match(/\b([1-9])\s*(?:ANO\s*)?[-–]?\s*([A-H])\b/);
  if (mFund) {
    return `FUND_${mFund[1]}${mFund[2]}`;
  }

  return t.replace(/[^A-Z0-9]/g, '').slice(0, 16);
}

export function formatarNomeCurtoTurma(turmaSed: string, turmaCodigo: string): string {
  if (turmaCodigo.startsWith('FUND_')) {
    const rest = turmaCodigo.replace('FUND_', '');
    return `${rest[0]}° ANO ${rest.slice(1)}`;
  }
  if (turmaCodigo.startsWith('AEE_')) {
    const rest = turmaCodigo.replace('AEE_', '');
    return `AEE ${rest}`;
  }
  if (turmaCodigo.startsWith('PRE_')) {
    const rest = turmaCodigo.replace('PRE_', '');
    if (rest.length === 2) {
      return `${rest[0]}ª ETAPA PRÉ ${rest[1]}`;
    }
    return `PRÉ-ESCOLA ${rest}`;
  }
  return String(turmaSed || turmaCodigo)
    .replace(/\s+(MANHA|MANHÃ|TARDE|INTEGRAL)?\s*ANUAL$/i, '')
    .trim();
}

async function carregarPdfJs() {
  const pdfjsLib: any = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
  return pdfjsLib;
}

const UFS_BRASIL = new Set([
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
]);

/**
 * Separa Nome, RA, Dígito, UF, Data de Nascimento e Situação mesmo quando o PDF.js
 * junta colunas adjacentes no mesmo item de texto ou desloca a coordenada X do RA.
 */
export function separarNomeERaEmbutido(params: {
  nomeBruto: string;
  raBruto?: string;
  digBruto?: string;
  ufBruto?: string;
  dataNascBruta?: string;
  situacaoBruta?: string;
}): {
  nome: string;
  raRaw: string;
  raLimpo: string;
  digRa: string;
  raFormatado: string;
  ufRa: string;
  dataNascimento: string;
  situacao: string;
} {
  let nome = String(params.nomeBruto || '').replace(/\s+/g, ' ').trim();
  let raRaw = String(params.raBruto || '').replace(/\s+/g, ' ').trim();
  let digRa = String(params.digBruto || '').replace(/\s+/g, '').trim().toUpperCase();
  let ufRa = String(params.ufBruto || '').replace(/\s+/g, '').trim().toUpperCase();
  let dataNascimento = String(params.dataNascBruta || '').replace(/\s+/g, '').trim();
  let situacao = String(params.situacaoBruta || '').replace(/\s+/g, '').trim().toUpperCase();

  // 1. Se o nome contém um número de RA (6 a 16 dígitos, com ou sem pontos/zeros à esquerda)
  const matchRaNoNome = nome.match(
    /^(?:(.*?)\s+(?:R\.?A\.?\s*:?\s*)?|(?:R\.?A\.?\s*:?\s*)?)(\d[\d.]{4,15}\d)(?:\s*(.*))?$/i
  );
  if (matchRaNoNome) {
    const possivelNome = String(matchRaNoNome[1] || '')
      .replace(/[-–:\s]+$/, '')
      .trim();
    const raCapturado = matchRaNoNome[2].trim();
    let sufixo = String(matchRaNoNome[3] || '').trim();

    nome = possivelNome || '';

    if (!raRaw) {
      raRaw = raCapturado;
    }

    if (sufixo) {
      // Extrair dígito do RA caso venha logo após o RA (ex: "-7", " 7", " X"), sem confundir com data DD/MM/AAAA
      const mDig = sufixo.match(/^(?:[-–/]\s*([0-9X])|([0-9X]))(?=\s|$)/i);
      if (mDig) {
        const d = (mDig[1] || mDig[2] || '').toUpperCase();
        if (!digRa && d) digRa = d;
        sufixo = sufixo.slice(mDig[0].length).trim();
      }

      // Extrair UF caso venha acoplada (ex: "SP")
      const mUf = sufixo.match(/^([A-Z]{2})(?=\s|$)/i);
      if (mUf && UFS_BRASIL.has(mUf[1].toUpperCase())) {
        if (!ufRa) ufRa = mUf[1].toUpperCase();
        sufixo = sufixo.slice(mUf[0].length).trim();
      }

      // Extrair Data de Nascimento caso tenha vindo acoplada
      const mNasc = sufixo.match(/^(\d{2}\/\d{2}\/\d{4})(?=\s|$)/);
      if (mNasc) {
        if (!dataNascimento) dataNascimento = mNasc[1];
        sufixo = sufixo.slice(mNasc[0].length).trim();
      }

      // Extrair Situação caso tenha vindo acoplada
      const mSit = sufixo.match(/^(ATIVO|BXTR|TRAN|TRANSF|NCOM|REMA|CEDE|ABAN)\b/i);
      if (mSit) {
        if (!situacao) situacao = mSit[1].toUpperCase();
      }
    }
  }

  // 2. Tratar raRaw caso contenha RA + Dígito (+ UF) no mesmo token (ex: "000121345678 9" ou "121.345.678-X SP")
  if (raRaw) {
    const mRaComp = raRaw.match(
      /^(?:R\.?A\.?\s*:?\s*)?(\d[\d.]{3,15}\d)(?:\s*[-–/\s]\s*([0-9X]))?(?:\s+([A-Z]{2}))?$/i
    );
    if (mRaComp) {
      raRaw = mRaComp[1];
      if (!digRa && mRaComp[2]) {
        digRa = mRaComp[2].toUpperCase();
      }
      if (!ufRa && mRaComp[3] && UFS_BRASIL.has(mRaComp[3].toUpperCase())) {
        ufRa = mRaComp[3].toUpperCase();
      }
    }
  }

  digRa = digRa.replace(/^[-–/\s]+/, '').slice(0, 2);
  if (digRa.length > 1 && !/^[0-9X]$/i.test(digRa)) {
    digRa = digRa.replace(/[^0-9X]/gi, '').slice(0, 1);
  }

  const apenasDigitosRa = raRaw.replace(/\D+/g, '');
  const raLimpo = apenasDigitosRa ? apenasDigitosRa.replace(/^0+/, '') || '0' : '';
  const raFormatado = raLimpo ? (digRa ? `${raLimpo}-${digRa}` : raLimpo) : '';

  return {
    nome,
    raRaw,
    raLimpo,
    digRa,
    raFormatado,
    ufRa,
    dataNascimento,
    situacao
  };
}

function itemPareceRaIsolado(str: string): boolean {
  const s = str.trim();
  return /^(?:\d[\d.]{4,15}\d)(?:\s*[-–/\s]\s*[0-9X])?(?:\s+[A-Z]{2})?$/i.test(s);
}

function agruparItensPorLinhaVisual(
  rawItems: any[],
  toleranciaY = 2.5
): Array<{ y: number; items: { x: number; str: string }[] }> {
  const extraidos: { x: number; y: number; str: string }[] = [];
  for (const item of rawItems || []) {
    const str = String(item.str || '').replace(/\s+/g, ' ').trim();
    if (!str) continue;
    const y = Number(item.transform?.[5] || 0);
    const x = Number(item.transform?.[4] || 0);
    extraidos.push({ x, y, str });
  }

  extraidos.sort((a, b) => b.y - a.y || a.x - b.x);

  const linhas: Array<{ y: number; items: { x: number; str: string }[] }> = [];
  for (const it of extraidos) {
    const existente = linhas.find((l) => Math.abs(l.y - it.y) <= toleranciaY);
    if (existente) {
      existente.items.push({ x: it.x, str: it.str });
    } else {
      linhas.push({ y: it.y, items: [{ x: it.x, str: it.str }] });
    }
  }

  for (const l of linhas) {
    l.items.sort((a, b) => a.x - b.x);
  }
  return linhas;
}

/**
 * Extrai todas as turmas e alunos do PDF "Alunos por Classe" gerado pela SED
 */
export async function extrairRelatorioSedDeArquivoPdf(file: File): Promise<{
  turmas: TurmaRelatorioSed[];
  dataGeracaoRelatorio: string;
  escolaNome: string;
  anoLetivo: string;
  totalAlunosSed: number;
}> {
  const pdfjsLib = await carregarPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  const mapaTurmas = new Map<string, TurmaRelatorioSed>();
  let dataGeracaoGlobal = '';
  let escolaGlobal = '';
  let anoLetivoGlobal = '';

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();

    const visualLines = agruparItensPorLinhaVisual(tc.items || [], 2.5);

    // Concatenar texto do cabeçalho da página (y >= 733)
    const headerLines: string[] = [];
    for (const line of visualLines) {
      if (line.y < 733) break;
      headerLines.push(line.items.map((i) => i.str).join(' '));
    }
    const headerText = headerLines.join('\n');

    const mAno = headerText.match(/Ano\s+Letivo:\s*(\d{4})/i);
    const anoLetivo = mAno ? mAno[1] : anoLetivoGlobal || String(new Date().getFullYear());
    if (mAno && !anoLetivoGlobal) anoLetivoGlobal = mAno[1];

    const mData = headerText.match(/Data:\s*(\d{2}\/\d{2}\/\d{4}(?:,\s*\d{2}:\d{2}:\d{2})?)/i);
    const dataGeracao = mData ? mData[1].replace(/\s+/g, ' ') : dataGeracaoGlobal;
    if (dataGeracao && !dataGeracaoGlobal) dataGeracaoGlobal = dataGeracao;

    const mEscola = headerText.match(/Escola:\s*(.+?)(?:\s+NR\.\s*Classe:|\n|$)/i);
    const escola = mEscola ? mEscola[1].trim() : escolaGlobal;
    if (escola && !escolaGlobal) escolaGlobal = escola;

    const mNrClasse = headerText.match(/NR\.\s*Classe:\s*(\d+)/i);
    const nrClasse = mNrClasse ? mNrClasse[1].trim() : `PAG_${p}`;

    const mTipoEnsino = headerText.match(/Tipo\s+Ensino:\s*(.+?)(?:\s+Habilita|\s+Sala:|\n|$)/i);
    const tipoEnsino = mTipoEnsino ? mTipoEnsino[1].trim() : '';

    const mSala = headerText.match(/Sala:\s*([0-9A-Za-z]+)/i);
    const sala = mSala ? mSala[1].trim() : '';

    const mTurma = headerText.match(/Turma:\s*(.+?)(?:\n|Ativos:|$)/i);
    const turmaSed = mTurma ? mTurma[1].replace(/\s+/g, ' ').trim() : `Turma Página ${p}`;
    const turmaCodigo = extrairCodigoCanonicoTurma(turmaSed);

    const mAtivos = headerText.match(/Ativos:\s*(\d+)/i);
    const mTransf = headerText.match(/Transferidos:\s*(\d+)/i);
    const mAband = headerText.match(/Abandonos:\s*(\d+)/i);
    const mNcom = headerText.match(/NCOM\.:\s*(\d+)/i);
    const mOutros = headerText.match(/Outros:\s*(\d+)/i);
    const mCad = headerText.match(/Cadastrados:\s*(\d+)/i);

    // Detectar dinamicamente o X inicial da coluna RA pelo cabeçalho da tabela, se presente
    let xRaLimite = 200;
    for (const line of visualLines) {
      if (line.y > 745 || line.y < 690) continue;
      const textoLinha = line.items.map((i) => i.str).join(' ');
      if (/\bNome\b/i.test(textoLinha) && /\bRA\b/i.test(textoLinha)) {
        const raHeader = line.items.find(
          (i) => /^R\.?A\.?$/i.test(i.str) && i.x >= 165 && i.x <= 265
        );
        if (raHeader) {
          xRaLimite = Math.max(175, Math.round(raHeader.x) - 8);
        }
        break;
      }
    }

    const bodyLines: Array<{
      y: number;
      items: { x: number; str: string }[];
      isAnchor: boolean;
      serieStr: string;
      nrNum: number;
    }> = [];

    for (const line of visualLines) {
      if (line.y > 732 || line.y < 28) continue;
      const joinedLine = line.items.map((i) => i.str).join(' ');
      if (
        /\bNome\s+do\s+Aluno\b/i.test(joinedLine) ||
        (/\bDig\.?\s*RA\b/i.test(joinedLine) && /\bSitua[cç][aã]o\b/i.test(joinedLine)) ||
        /\bP[aá]gina\s+\d+/i.test(joinedLine) ||
        /^Secretaria\s+da\s+Educa/i.test(joinedLine) ||
        /https?:\/\//i.test(joinedLine)
      ) {
        continue;
      }

      const normItems: { x: number; str: string }[] = [];
      for (const it of line.items) {
        const mNrNome =
          it.x >= 33 && it.x < 62 ? it.str.match(/^(\d{1,3})\s+([A-ZÀ-Ÿ].*)$/i) : null;
        if (mNrNome) {
          normItems.push({ x: it.x, str: mNrNome[1] });
          normItems.push({ x: Math.max(60, it.x + 18), str: mNrNome[2] });
        } else {
          normItems.push(it);
        }
      }

      const serieItem = normItems.find((i) => i.x < 35 && /^\d+$/.test(i.str));
      const nrItem = normItems.find((i) => i.x >= 35 && i.x < 58 && /^\d{1,3}$/.test(i.str));
      const temDataOuRa =
        /\b\d{2}\/\d{2}\/\d{4}\b/.test(joinedLine) || /\b0*\d{6,14}\b/.test(joinedLine);

      const isAnchor = Boolean(nrItem && (serieItem || temDataOuRa));
      bodyLines.push({
        y: line.y,
        items: normItems,
        isAnchor,
        serieStr: serieItem ? serieItem.str : '0',
        nrNum: nrItem ? Number(nrItem.str) : 0
      });
    }

    const extrairCamposDeItens = (items: { x: number; str: string }[]) => {
      const nomeParts: string[] = [];
      const raParts: string[] = [];
      const digParts: string[] = [];
      const ufParts: string[] = [];
      const nascParts: string[] = [];
      const sitParts: string[] = [];

      for (const i of items) {
        if (i.x < 58 || i.x >= 445) continue;
        if (i.x >= 395) {
          sitParts.push(i.str);
        } else if (i.x >= 330) {
          nascParts.push(i.str);
        } else if (i.x >= 300) {
          ufParts.push(i.str);
        } else if (i.x >= 273) {
          if (itemPareceRaIsolado(i.str)) {
            raParts.push(i.str);
          } else {
            digParts.push(i.str);
          }
        } else if (i.x >= xRaLimite || (i.x >= 165 && itemPareceRaIsolado(i.str))) {
          raParts.push(i.str);
        } else {
          nomeParts.push(i.str);
        }
      }

      return separarNomeERaEmbutido({
        nomeBruto: nomeParts.join(' '),
        raBruto: raParts.join(' '),
        digBruto: digParts.join(''),
        ufBruto: ufParts.join(''),
        dataNascBruta: nascParts.join(''),
        situacaoBruta: sitParts.join('')
      });
    };

    const anchorIndices = bodyLines
      .map((l, idx) => (l.isAnchor ? idx : -1))
      .filter((idx) => idx >= 0);

    const alunosPagina: AlunoRelatorioSed[] = anchorIndices.map((aIdx) => {
      const line = bodyLines[aIdx];
      const parsed = extrairCamposDeItens(line.items);
      const movRaw = line.items
        .filter((i) => i.x >= 445 && i.x < 515)
        .map((i) => i.str)
        .join('')
        .trim();
      const defRaw = line.items
        .filter((i) => i.x >= 515)
        .map((i) => i.str)
        .join(' ')
        .trim();
      const situacaoNormalizada = normalizarSituacaoEscolar(parsed.situacao);

      return {
        serie: line.serieStr,
        nr: line.nrNum,
        nome: parsed.nome,
        nomeNormalizado: normalizarNomeAluno(parsed.nome),
        ra: parsed.raRaw,
        raLimpo: parsed.raLimpo,
        digRa: parsed.digRa,
        raFormatado: parsed.raFormatado,
        ufRa: parsed.ufRa,
        dataNascimento: parsed.dataNascimento,
        situacao: parsed.situacao,
        situacaoNormalizada,
        dataMovimentacao: movRaw,
        dataMovimentacaoCurta:
          situacaoNormalizada === 'ATIVO' ? '' : extrairDiaMesCurto(movRaw),
        deficiencia: defRaw
      };
    });

    // Associar linhas quebradas (nomes de 2 linhas, deficiências longas ou células centralizadas verticalmente)
    if (alunosPagina.length > 0) {
      for (let i = 0; i < bodyLines.length; i++) {
        const line = bodyLines[i];
        if (line.isAnchor) continue;

        let prevAnchorPos = -1;
        let nextAnchorPos = -1;
        for (let k = 0; k < anchorIndices.length; k++) {
          if (anchorIndices[k] < i) prevAnchorPos = k;
          if (anchorIndices[k] > i && nextAnchorPos === -1) nextAnchorPos = k;
        }

        let targetPos = prevAnchorPos;
        let inserirAntesDoNome = false;

        if (prevAnchorPos === -1 && nextAnchorPos !== -1) {
          const distNext = bodyLines[i].y - bodyLines[anchorIndices[nextAnchorPos]].y;
          if (distNext <= 10) {
            targetPos = nextAnchorPos;
            inserirAntesDoNome = true;
          }
        } else if (prevAnchorPos !== -1 && nextAnchorPos !== -1) {
          const distPrev = bodyLines[anchorIndices[prevAnchorPos]].y - bodyLines[i].y;
          const distNext = bodyLines[i].y - bodyLines[anchorIndices[nextAnchorPos]].y;
          if (distNext < distPrev && distNext <= 6.5) {
            targetPos = nextAnchorPos;
            inserirAntesDoNome = true;
          }
        }

        if (targetPos === -1) continue;
        const alvo = alunosPagina[targetPos];
        const extra = extrairCamposDeItens(line.items);
        const movExtra = line.items
          .filter((it) => it.x >= 445 && it.x < 515)
          .map((it) => it.str)
          .join('')
          .trim();
        const defExtra = line.items
          .filter((it) => it.x >= 515)
          .map((it) => it.str)
          .join(' ')
          .trim();

        const nomeCombinado = extra.nome
          ? inserirAntesDoNome
            ? `${extra.nome} ${alvo.nome}`
            : `${alvo.nome} ${extra.nome}`
          : alvo.nome;

        const consolidado = separarNomeERaEmbutido({
          nomeBruto: nomeCombinado,
          raBruto: alvo.ra || extra.raRaw,
          digBruto: alvo.digRa || extra.digRa,
          ufBruto: alvo.ufRa || extra.ufRa,
          dataNascBruta: alvo.dataNascimento || extra.dataNascimento,
          situacaoBruta: alvo.situacao || extra.situacao
        });

        alvo.nome = consolidado.nome;
        alvo.nomeNormalizado = normalizarNomeAluno(consolidado.nome);
        alvo.ra = consolidado.raRaw;
        alvo.raLimpo = consolidado.raLimpo;
        alvo.digRa = consolidado.digRa;
        alvo.raFormatado = consolidado.raFormatado;
        alvo.ufRa = consolidado.ufRa;
        alvo.dataNascimento = consolidado.dataNascimento;
        if (consolidado.situacao) {
          alvo.situacao = consolidado.situacao;
          alvo.situacaoNormalizada = normalizarSituacaoEscolar(consolidado.situacao);
        }
        if (!alvo.dataMovimentacao && movExtra) {
          alvo.dataMovimentacao = movExtra;
        }
        alvo.dataMovimentacaoCurta =
          alvo.situacaoNormalizada === 'ATIVO' ? '' : extrairDiaMesCurto(alvo.dataMovimentacao);

        if (defExtra) {
          alvo.deficiencia = (
            inserirAntesDoNome
              ? `${defExtra} ${alvo.deficiencia}`
              : `${alvo.deficiencia} ${defExtra}`
          )
            .replace(/\s+/g, ' ')
            .trim();
        }
      }
    }

    const chaveTurma = nrClasse || turmaCodigo;
    const existente = mapaTurmas.get(chaveTurma);
    if (existente) {
      existente.alunos.push(...alunosPagina);
    } else {
      mapaTurmas.set(chaveTurma, {
        nrClasse,
        turmaSed,
        turmaCodigo,
        tipoEnsino,
        sala,
        anoLetivo,
        dataGeracao,
        escola,
        resumoTopo: {
          ativos: mAtivos ? Number(mAtivos[1]) : 0,
          transferidos: mTransf ? Number(mTransf[1]) : 0,
          abandonos: mAband ? Number(mAband[1]) : 0,
          ncom: mNcom ? Number(mNcom[1]) : 0,
          outros: mOutros ? Number(mOutros[1]) : 0,
          cadastrados: mCad ? Number(mCad[1]) : alunosPagina.length
        },
        alunos: alunosPagina
      });
    }
  }

  const turmas = Array.from(mapaTurmas.values());
  const totalAlunosSed = turmas.reduce((acc, t) => acc + t.alunos.length, 0);

  return {
    turmas,
    dataGeracaoRelatorio: dataGeracaoGlobal,
    escolaNome: escolaGlobal,
    anoLetivo: anoLetivoGlobal,
    totalAlunosSed
  };
}

/**
 * Permite também carregar um PDF exportado de uma Lista Piloto localmente (para testes rápidos sem Drive)
 */
export async function extrairListaPilotoDeArquivoPdfLocal(
  file: File
): Promise<TurmaListaPilotoDrive> {
  const pdfjsLib = await carregarPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const page = await doc.getPage(1);
  const tc = await page.getTextContent();

  const rows: Record<number, { x: number; str: string }[]> = {};
  for (const item of tc.items || []) {
    const str = String(item.str || '').trim();
    if (!str) continue;
    const y = Math.round(item.transform[5]);
    const x = Math.round(item.transform[4]);
    if (!rows[y]) rows[y] = [];
    rows[y].push({ x, str });
  }

  const ys = Object.keys(rows)
    .map(Number)
    .sort((a, b) => b - a);

  let tituloTopo = '';
  let classe = '';
  let sala = '';
  let horarios = '';
  let anoLetivo = '2026';
  let professora = '';

  const alunos: AlunoListaPilotoDrive[] = [];
  let pendingNomeOverflow = '';

  for (const y of ys) {
    const items = rows[y].sort((a, b) => a.x - b.x);
    const fullLine = items.map((i) => i.str).join(' ');

    if (y > 720) {
      if (!tituloTopo && y > 755) tituloTopo = fullLine;
      const mCl = fullLine.match(/CLASSE:\s*(.+?)(?:\s+HORARIOS:|$)/i);
      if (mCl) classe = mCl[1].trim();
      const mSl = fullLine.match(/SALA\s+(\d+)/i);
      if (mSl) sala = mSl[1].trim();
      const mHr = fullLine.match(/HORARIOS:\s*(.+?)(?:\s+ANO LETIVO:|$)/i);
      if (mHr) horarios = mHr[1].trim();
      const mPr = fullLine.match(/PROFESSORA?:\s*(.+)$/i);
      if (mPr) professora = mPr[1].trim();
      continue;
    }

    const nrItem = items.find((i) => i.x >= 45 && i.x <= 62 && /^\d+$/.test(i.str));
    const rmItem = items.find((i) => i.x < 45 && /^\d+$/.test(i.str));
    const nomeItems = items.filter((i) => i.x >= 63 && i.x < 230).map((i) => i.str);
    const sitItems = items.filter((i) => i.x >= 230 && i.x < 278).map((i) => i.str);
    const movItems = items.filter((i) => i.x >= 278 && i.x < 312).map((i) => i.str);
    const nascItems = items.filter((i) => i.x >= 312 && i.x < 365).map((i) => i.str);
    const raItems = items.filter((i) => i.x >= 365 && i.x < 445).map((i) => i.str);
    const imItems = items.filter((i) => i.x >= 445 && i.x < 480).map((i) => i.str);
    const obsItems = items.filter((i) => i.x >= 480).map((i) => i.str);

    if (!nrItem && nomeItems.length > 0 && !nascItems.length) {
      pendingNomeOverflow = nomeItems.join(' ');
      continue;
    }

    if (!nrItem && imItems.length > 0 && alunos.length > 0 && !alunos[alunos.length - 1].direitoImagem) {
      alunos[alunos.length - 1].direitoImagem = imItems.join(' ');
      continue;
    }

    if (nrItem) {
      const nomeBruto = (nomeItems.join(' ') || pendingNomeOverflow).trim();
      pendingNomeOverflow = '';
      if (!nomeBruto) continue;

      const sitVal = sitItems.join(' ').trim();
      const movVal = movItems.join(' ').trim();
      const raVal = raItems.join(' ').trim();
      const nascVal = nascItems.join(' ').trim();
      const nr = Number(nrItem.str);

      const separado = separarNomeERaEmbutido({
        nomeBruto,
        raBruto: raVal,
        dataNascBruta: nascVal,
        situacaoBruta: sitVal
      });
      const raFinal = raVal || separado.raFormatado;

      alunos.push({
        linhaPlanilha: nr + 4,
        rm: rmItem ? rmItem.str : '',
        nr,
        nome: separado.nome || nomeBruto,
        nomeNormalizado: normalizarNomeAluno(separado.nome || nomeBruto),
        situacao: sitVal || separado.situacao,
        situacaoNormalizada: normalizarSituacaoEscolar(sitVal || separado.situacao),
        dataMovimentacao: movVal,
        dataMovimentacaoCurta: extrairDiaMesCurto(movVal),
        dataNascimento: nascVal || separado.dataNascimento,
        ra: raFinal,
        raLimpo: extrairRaBaseLimpo(raFinal),
        direitoImagem: imItems.join(' ').trim(),
        observacoes: obsItems.join(' ').trim()
      });
    }
  }

  const turmaExibicao = obterNomeTurmaDaPlanilha(file.name) || classe || tituloTopo;
  const turmaCodigo = extrairCodigoCanonicoTurma(file.name || `${classe} ${tituloTopo}`);

  return {
    idUnico: `local-pdf::${file.name}`,
    planilhaId: '',
    planilhaNome: file.name,
    planilhaUrl: '',
    mimeType: 'application/pdf',
    editavelNoSheets: false,
    nomeAba: 'PDF Local',
    turmaCodigo,
    turmaExibicao,
    sala,
    professora,
    horarios,
    anoLetivo,
    linhaCabecalho: 4,
    ultimaLinhaComAluno: alunos.length + 4,
    proximaLinhaDisponivel: alunos.length + 5,
    totalAlunos: alunos.length,
    totalAtivos: alunos.filter((a) => a.situacaoNormalizada === 'ATIVO').length,
    totalMovimentados: alunos.filter((a) => a.situacaoNormalizada !== 'ATIVO').length,
    alunos
  };
}

/**
 * Compara todas as turmas do Relatório SED com as Listas Piloto carregadas do Google Drive
 */
export function compararRelatorioSedComListasPiloto(
  turmasSed: TurmaRelatorioSed[],
  turmasPilotoRaw: TurmaListaPilotoDrive[],
  dataChegadaPadrao?: string
): ComparacaoTurmaPiloto[] {
  // Garantir que o nome de exibição e o código canônico de cada Lista Piloto venham sempre do nome da planilha
  const turmasPiloto: TurmaListaPilotoDrive[] = (turmasPilotoRaw || []).map((p) => {
    const nomePelaPlanilha = obterNomeTurmaDaPlanilha(p.planilhaNome || p.turmaExibicao);
    const codigoPelaPlanilha = extrairCodigoCanonicoTurma(p.planilhaNome || nomePelaPlanilha);
    return {
      ...p,
      turmaExibicao: nomePelaPlanilha || p.planilhaNome || p.turmaExibicao,
      turmaCodigo:
        codigoPelaPlanilha && /^(FUND_|PRE_|AEE_)/.test(codigoPelaPlanilha)
          ? codigoPelaPlanilha
          : p.turmaCodigo
    };
  });

  const pilotosUsados = new Set<string>();
  const resultados: ComparacaoTurmaPiloto[] = [];

  // Data padrão de chegada sugerida para alunos novos (DD/MM)
  const hoje = new Date();
  const diaMesHoje = `${('0' + hoje.getDate()).slice(-2)}/${('0' + (hoje.getMonth() + 1)).slice(-2)}`;
  const diaMesRelatorio =
    dataChegadaPadrao ||
    (turmasSed[0]?.dataGeracao ? extrairDiaMesCurto(turmasSed[0].dataGeracao) : '') ||
    diaMesHoje;

  for (const tSed of turmasSed) {
    // 1. Tentar match exato por código canônico (ex: FUND_1A === FUND_1A)
    let matchPiloto = turmasPiloto.find(
      (p) => !pilotosUsados.has(p.idUnico) && p.turmaCodigo === tSed.turmaCodigo
    );

    // 2. Fallback para Educação Infantil quando o nome da planilha tem "PRE A" sem o número da etapa
    if (!matchPiloto && tSed.turmaCodigo.startsWith('PRE_')) {
      const letra = tSed.turmaCodigo.slice(-1);
      matchPiloto = turmasPiloto.find(
        (p) =>
          !pilotosUsados.has(p.idUnico) &&
          p.turmaCodigo.startsWith('PRE_') &&
          p.turmaCodigo.endsWith(letra)
      );
    }

    // 3. Fallback inteligente por sobreposição de RAs/Nomes dos alunos (>35% em comum)
    if (!matchPiloto && tSed.alunos.length > 0) {
      const rasSed = new Set(tSed.alunos.map((a) => a.raLimpo).filter(Boolean));
      const nomesSed = new Set(tSed.alunos.map((a) => a.nomeNormalizado).filter(Boolean));

      let melhorScore = 0;
      let melhorCandidato: TurmaListaPilotoDrive | undefined;

      for (const cand of turmasPiloto) {
        if (pilotosUsados.has(cand.idUnico) || cand.alunos.length === 0) continue;
        let matches = 0;
        for (const alP of cand.alunos) {
          if ((alP.raLimpo && rasSed.has(alP.raLimpo)) || nomesSed.has(alP.nomeNormalizado)) {
            matches++;
          }
        }
        const score = matches / Math.max(1, Math.min(tSed.alunos.length, cand.alunos.length));
        if (score > 0.35 && score > melhorScore) {
          melhorScore = score;
          melhorCandidato = cand;
        }
      }
      matchPiloto = melhorCandidato;
    }

    if (!matchPiloto) {
      resultados.push({
        idComparacao: `sed-only::${tSed.nrClasse || tSed.turmaCodigo}`,
        turmaCodigo: tSed.turmaCodigo,
        nomeExibicao: formatarNomeCurtoTurma(tSed.turmaSed, tSed.turmaCodigo),
        turmaSed: tSed,
        turmaPiloto: null,
        statusSala: 'SEM_PLANILHA_DRIVE',
        novosAlunosCount: 0,
        novasMovimentacoesCount: 0,
        divergenciasDadosCount: 0,
        mudancas: []
      });
      continue;
    }

    pilotosUsados.add(matchPiloto.idUnico);
    const mudancas = compararAlunosDaTurma(tSed, matchPiloto, diaMesRelatorio);

    const novosAlunosCount = mudancas.filter((m) => m.tipo === 'NOVO_ALUNO').length;
    const novasMovimentacoesCount = mudancas.filter(
      (m) => m.tipo === 'NOVA_MOVIMENTACAO' || m.tipo === 'ALTERACAO_SITUACAO'
    ).length;
    const divergenciasDadosCount = mudancas.filter((m) => m.tipo === 'DIVERGENCIA_DADOS').length;

    const temAlteracaoPrincipal =
      novosAlunosCount > 0 || novasMovimentacoesCount > 0 || mudancas.some((m) => m.selecionada);

    resultados.push({
      idComparacao: `${tSed.turmaCodigo}::${matchPiloto.idUnico}`,
      turmaCodigo: tSed.turmaCodigo,
      nomeExibicao:
        matchPiloto.turmaExibicao || formatarNomeCurtoTurma(tSed.turmaSed, tSed.turmaCodigo),
      turmaSed: tSed,
      turmaPiloto: matchPiloto,
      statusSala: temAlteracaoPrincipal ? 'COM_ALTERACOES' : 'OK_SEM_ALTERACAO',
      novosAlunosCount,
      novasMovimentacoesCount,
      divergenciasDadosCount,
      mudancas
    });
  }

  // Adicionar listas piloto do Drive que não estavam no PDF da SED
  for (const pRestante of turmasPiloto) {
    if (pilotosUsados.has(pRestante.idUnico)) continue;
    resultados.push({
      idComparacao: `piloto-only::${pRestante.idUnico}`,
      turmaCodigo: pRestante.turmaCodigo,
      nomeExibicao: pRestante.turmaExibicao || pRestante.planilhaNome,
      turmaSed: null,
      turmaPiloto: pRestante,
      statusSala: 'SEM_TURMA_SED',
      novosAlunosCount: 0,
      novasMovimentacoesCount: 0,
      divergenciasDadosCount: 0,
      mudancas: []
    });
  }

  return resultados;
}

const CONECTORES_NOME_IGNORAR = new Set(['DE', 'DA', 'DO', 'DOS', 'DAS', 'E', 'DI', 'DEL']);

function normalizarDataNascComparacao(dataStr?: string): string {
  const m = String(dataStr || '')
    .trim()
    .match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!m) return '';
  const dia = ('0' + m[1]).slice(-2);
  const mes = ('0' + m[2]).slice(-2);
  const ano = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${dia}/${mes}/${ano}`;
}

function extrairDigitoRa(raStr?: string): string {
  const limpo = String(raStr || '')
    .toUpperCase()
    .replace(/\bSP\b/g, '')
    .trim();
  if (!limpo) return '';
  const m = limpo.match(/(?:[-–/]|\s+)([0-9X])$/);
  return m ? m[1] : '';
}

function rasSaoEquivalentes(
  raLimpoPiloto?: string,
  raPilotoRaw?: string,
  raLimpoSed?: string,
  digSed?: string
): boolean {
  if (!raLimpoPiloto || !raLimpoSed) return false;
  if (raLimpoPiloto === raLimpoSed) return true;
  const digPiloto = extrairDigitoRa(raPilotoRaw);
  const dSed = String(digSed || '').toUpperCase().trim();
  if (!digPiloto && dSed && raLimpoPiloto === `${raLimpoSed}${dSed}`) {
    return true;
  }
  return false;
}

function rasConflitam(
  raLimpoPiloto?: string,
  raPilotoRaw?: string,
  raLimpoSed?: string,
  digSed?: string
): boolean {
  if (!raLimpoPiloto || !raLimpoSed) return false;
  return !rasSaoEquivalentes(raLimpoPiloto, raPilotoRaw, raLimpoSed, digSed);
}

function datasNascimentoConflitam(nasc1?: string, nasc2?: string): boolean {
  const d1 = normalizarDataNascComparacao(nasc1);
  const d2 = normalizarDataNascComparacao(nasc2);
  return Boolean(d1 && d2 && d1 !== d2);
}

function normalizarNomeSemRaEmbutido(nomeBruto: string): string {
  const separado = separarNomeERaEmbutido({ nomeBruto });
  return normalizarNomeAluno(separado.nome || nomeBruto);
}

function extrairTokensSignificativosNome(nomeNorm: string): string[] {
  return nomeNorm
    .split(' ')
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !CONECTORES_NOME_IGNORAR.has(t));
}

/**
 * Compara dois nomes de forma segura contra homônimos de primeiro nome.
 * NUNCA aceita apenas primeiro nome igual (ex: "MARIA CLARA SANTOS" vs "MARIA EDUARDA OLIVEIRA").
 */
function nomesCompativeisVariacaoLeve(
  nomePilotoBruto: string,
  nomeSedBruto: string,
  mesmoNr: boolean,
  mesmaDataNasc: boolean
): boolean {
  const nPiloto = normalizarNomeSemRaEmbutido(nomePilotoBruto);
  const nSed = normalizarNomeAluno(nomeSedBruto);
  if (!nPiloto || !nSed) return false;
  if (nPiloto === nSed) return true;

  const tPiloto = extrairTokensSignificativosNome(nPiloto);
  const tSed = extrairTokensSignificativosNome(nSed);
  if (tPiloto.length < 2 || tSed.length < 2) return false;

  // Primeiro nome E último sobrenome precisam coincidir
  const mesmoPrimeiro = tPiloto[0] === tSed[0];
  const mesmoUltimo = tPiloto[tPiloto.length - 1] === tSed[tSed.length - 1];
  if (!mesmoPrimeiro || !mesmoUltimo) return false;

  const setPiloto = new Set(tPiloto);
  const setSed = new Set(tSed);
  let comuns = 0;
  for (const tok of setPiloto) {
    if (setSed.has(tok)) comuns++;
  }

  const menor = Math.min(setPiloto.size, setSed.size);
  const maior = Math.max(setPiloto.size, setSed.size);
  const jaccard = comuns / maior;
  const contencao = comuns / menor;

  // Sobreposição forte de tokens (ex: um nome tem 1 preposição ou sobrenome intermediário a mais)
  if (jaccard >= 0.75) return true;

  // Nome abreviado/encurtado na planilha (todos os termos do menor aparecem no maior) + confirmação extra de Nº e nascimento
  if (contencao === 1 && mesmoNr && mesmaDataNasc) return true;

  return false;
}

export function compararAlunosDaTurma(
  turmaSed: TurmaRelatorioSed,
  turmaPiloto: TurmaListaPilotoDrive,
  diaMesChegadaPadrao: string
): MudancaDetectadaPiloto[] {
  const mudancas: MudancaDetectadaPiloto[] = [];
  const linhasPilotoUsadas = new Set<number>();
  const pareamento = new Map<number, AlunoListaPilotoDrive>();

  const escolherMelhorCandidato = (
    candidatos: AlunoListaPilotoDrive[],
    alSed: AlunoRelatorioSed
  ): AlunoListaPilotoDrive | undefined => {
    if (!candidatos.length) return undefined;
    if (candidatos.length === 1) return candidatos[0];
    const nascSed = normalizarDataNascComparacao(alSed.dataNascimento);
    return candidatos
      .slice()
      .sort((a, b) => {
        const scoreA =
          (a.nr === alSed.nr ? 4 : 0) +
          (nascSed && normalizarDataNascComparacao(a.dataNascimento) === nascSed ? 2 : 0) +
          (normalizarNomeSemRaEmbutido(a.nome) === alSed.nomeNormalizado ? 1 : 0);
        const scoreB =
          (b.nr === alSed.nr ? 4 : 0) +
          (nascSed && normalizarDataNascComparacao(b.dataNascimento) === nascSed ? 2 : 0) +
          (normalizarNomeSemRaEmbutido(b.nome) === alSed.nomeNormalizado ? 1 : 0);
        return scoreB - scoreA || a.linhaPlanilha - b.linhaPlanilha;
      })[0];
  };

  // PASSO 1: Pareamento prioritário por RA exato (não vazio, incluindo RA sem hífen), mesmo se o Nº de chamada mudou
  turmaSed.alunos.forEach((alSed, idxSed) => {
    if (!alSed.raLimpo) return;
    const digSed = alSed.digRa || extrairDigitoRa(alSed.raFormatado);
    const candidatos = turmaPiloto.alunos.filter(
      (p) =>
        !linhasPilotoUsadas.has(p.linhaPlanilha) &&
        rasSaoEquivalentes(p.raLimpo, p.ra, alSed.raLimpo, digSed)
    );
    const escolhido = escolherMelhorCandidato(candidatos, alSed);
    if (escolhido) {
      linhasPilotoUsadas.add(escolhido.linhaPlanilha);
      pareamento.set(idxSed, escolhido);
    }
  });

  // PASSO 2: Pareamento por Nome Completo exato (sem conflito de RA nem de Data de Nascimento)
  turmaSed.alunos.forEach((alSed, idxSed) => {
    if (pareamento.has(idxSed) || !alSed.nomeNormalizado) return;
    const digSed = alSed.digRa || extrairDigitoRa(alSed.raFormatado);
    const candidatos = turmaPiloto.alunos.filter((p) => {
      if (linhasPilotoUsadas.has(p.linhaPlanilha)) return false;
      if (rasConflitam(p.raLimpo, p.ra, alSed.raLimpo, digSed)) return false;
      if (datasNascimentoConflitam(p.dataNascimento, alSed.dataNascimento)) return false;
      return (
        p.nomeNormalizado === alSed.nomeNormalizado ||
        normalizarNomeSemRaEmbutido(p.nome) === alSed.nomeNormalizado
      );
    });
    const escolhido = escolherMelhorCandidato(candidatos, alSed);
    if (escolhido) {
      linhasPilotoUsadas.add(escolhido.linhaPlanilha);
      pareamento.set(idxSed, escolhido);
    }
  });

  // PASSO 3: Pareamento por variação leve de grafia (primeiro + último sobrenome iguais, sem conflito de RA/nascimento)
  turmaSed.alunos.forEach((alSed, idxSed) => {
    if (pareamento.has(idxSed) || !alSed.nomeNormalizado) return;
    const digSed = alSed.digRa || extrairDigitoRa(alSed.raFormatado);
    const nascSed = normalizarDataNascComparacao(alSed.dataNascimento);
    const candidatos = turmaPiloto.alunos.filter((p) => {
      if (linhasPilotoUsadas.has(p.linhaPlanilha)) return false;
      if (rasConflitam(p.raLimpo, p.ra, alSed.raLimpo, digSed)) return false;
      if (datasNascimentoConflitam(p.dataNascimento, alSed.dataNascimento)) return false;
      const mesmaDataNasc = Boolean(
        nascSed && normalizarDataNascComparacao(p.dataNascimento) === nascSed
      );
      return nomesCompativeisVariacaoLeve(p.nome, alSed.nome, p.nr === alSed.nr, mesmaDataNasc);
    });
    const escolhido = escolherMelhorCandidato(candidatos, alSed);
    if (escolhido) {
      linhasPilotoUsadas.add(escolhido.linhaPlanilha);
      pareamento.set(idxSed, escolhido);
    }
  });

  for (let idxSed = 0; idxSed < turmaSed.alunos.length; idxSed++) {
    const alSed = turmaSed.alunos[idxSed];
    const alPiloto = pareamento.get(idxSed);

    // Caso 1: ALUNO NOVO (Não consta na Lista Piloto por RA nem por Nome Completo)
    if (!alPiloto) {
      const ehAtivoNoSed = alSed.situacaoNormalizada === 'ATIVO';
      const dataMovSugerida = ehAtivoNoSed ? diaMesChegadaPadrao : alSed.dataMovimentacaoCurta;

      const partesObs: string[] = [];
      if (ehAtivoNoSed && dataMovSugerida) {
        partesObs.push(`MS: ${dataMovSugerida}`);
      } else if (!ehAtivoNoSed && dataMovSugerida) {
        const prefixo = alSed.situacaoNormalizada === 'TRAN' ? 'TR' : alSed.situacaoNormalizada;
        partesObs.push(`${prefixo}: ${dataMovSugerida}`);
      }
      if (alSed.deficiencia) {
        partesObs.push(alSed.deficiencia);
      }

      mudancas.push({
        id: `${turmaPiloto.idUnico}::nr-${alSed.nr}::${alSed.raLimpo || idxSed}::novo`,
        tipo: 'NOVO_ALUNO',
        selecionada: true,
        nr: alSed.nr,
        nome: alSed.nome,
        rmAtual: '',
        situacaoAtual: '',
        dataMovAtual: '',
        raAtual: '',
        imAtual: '',
        obsAtual: '',
        situacaoSed: alSed.situacaoNormalizada,
        dataMovSedCompleta: alSed.dataMovimentacao,
        dataMovSedCurta: alSed.dataMovimentacaoCurta,
        dataNascimentoSed: alSed.dataNascimento,
        raFormatadoSed: alSed.raFormatado,
        deficienciaSed: alSed.deficiencia,
        rmGravar: '',
        situacaoGravar: ehAtivoNoSed ? '' : alSed.situacaoNormalizada,
        dataMovGravar: dataMovSugerida,
        dataNascimentoGravar: alSed.dataNascimento,
        raGravar: alSed.raFormatado,
        direitoImagemGravar: '',
        observacoesGravar: partesObs.join(' | '),
        descricaoMudanca: ehAtivoNoSed
          ? `Aluno novo matriculado na turma (N° ${alSed.nr}). Informe a data de chegada e o RM.`
          : `Aluno novo no relatório já com movimentação ${alSed.situacaoNormalizada} em ${alSed.dataMovimentacaoCurta}.`
      });
      continue;
    }

    const pilotoTemRaColadoNoNome =
      /\b0*\d{6,14}\b/.test(String(alPiloto.nome || '')) &&
      !/\b0*\d{6,14}\b/.test(String(alSed.nome || ''));
    const nomeSeguroGravar = pilotoTemRaColadoNoNome ? alSed.nome : alPiloto.nome || alSed.nome;
    const nrSeguroGravar = alPiloto.nr || alSed.nr;

    const digSed = alSed.digRa || extrairDigitoRa(alSed.raFormatado);
    const digPiloto = extrairDigitoRa(alPiloto.ra);
    const pilotoRaAusente = !alPiloto.raLimpo && Boolean(alSed.raLimpo);
    const pilotoRaSemDigito = Boolean(
      alPiloto.raLimpo &&
        alSed.raLimpo &&
        alPiloto.raLimpo === alSed.raLimpo &&
        digSed &&
        !digPiloto
    );
    const pilotoDigitoRaDivergente = Boolean(
      alPiloto.raLimpo &&
        alSed.raLimpo &&
        alPiloto.raLimpo === alSed.raLimpo &&
        digSed &&
        digPiloto &&
        digPiloto !== digSed
    );
    const pilotoRaSemHifen = Boolean(
      alPiloto.raLimpo &&
        alSed.raLimpo &&
        digSed &&
        !digPiloto &&
        alPiloto.raLimpo === `${alSed.raLimpo}${digSed}`
    );
    const precisaAtualizarRa =
      pilotoRaAusente ||
      pilotoRaSemDigito ||
      pilotoDigitoRaDivergente ||
      pilotoRaSemHifen ||
      pilotoTemRaColadoNoNome;
    const raSeguroGravar =
      precisaAtualizarRa && alSed.raFormatado
        ? alSed.raFormatado
        : alPiloto.ra || alSed.raFormatado;

    const pilotoNascAusente =
      !normalizarDataNascComparacao(alPiloto.dataNascimento) &&
      Boolean(normalizarDataNascComparacao(alSed.dataNascimento));
    const pilotoDataMovAusente =
      alPiloto.situacaoNormalizada !== 'ATIVO' &&
      !alPiloto.dataMovimentacaoCurta &&
      Boolean(alSed.dataMovimentacaoCurta);

    // Caso 2: NOVA MOVIMENTAÇÃO ou ALTERAÇÃO DE SITUAÇÃO
    if (alPiloto.situacaoNormalizada !== alSed.situacaoNormalizada) {
      const eraAtivo = alPiloto.situacaoNormalizada === 'ATIVO';
      const virouAtivo = alSed.situacaoNormalizada === 'ATIVO';
      const tipoMudanca = eraAtivo ? 'NOVA_MOVIMENTACAO' : 'ALTERACAO_SITUACAO';

      // Montar sugestão de observação preservando observação existente (ex: TIO TIAGO, AUTISTA INFANTIL, MS: ...)
      let obsSugerida = alPiloto.observacoes || '';
      if (alSed.situacaoNormalizada === 'TRAN' && alSed.dataMovimentacaoCurta) {
        const tagTr = `TR: ${alSed.dataMovimentacaoCurta}`;
        if (!obsSugerida.toUpperCase().includes('TR:')) {
          obsSugerida = obsSugerida ? `${obsSugerida} | ${tagTr}` : tagTr;
        }
      }
      if (alSed.deficiencia && !obsSugerida.toUpperCase().includes(alSed.deficiencia.toUpperCase())) {
        obsSugerida = obsSugerida ? `${obsSugerida} | ${alSed.deficiencia}` : alSed.deficiencia;
      }

      mudancas.push({
        id: `${turmaPiloto.idUnico}::lin-${alPiloto.linhaPlanilha}::mov`,
        tipo: tipoMudanca,
        selecionada: true,
        linhaPlanilha: alPiloto.linhaPlanilha,
        nr: nrSeguroGravar,
        nome: nomeSeguroGravar,
        rmAtual: alPiloto.rm,
        situacaoAtual: alPiloto.situacao || 'ATIVO',
        dataMovAtual: alPiloto.dataMovimentacao,
        raAtual: alPiloto.ra,
        imAtual: alPiloto.direitoImagem,
        obsAtual: alPiloto.observacoes,
        situacaoSed: alSed.situacaoNormalizada,
        dataMovSedCompleta: alSed.dataMovimentacao,
        dataMovSedCurta: alSed.dataMovimentacaoCurta,
        dataNascimentoSed: alSed.dataNascimento,
        raFormatadoSed: alSed.raFormatado,
        deficienciaSed: alSed.deficiencia,
        rmGravar: alPiloto.rm,
        situacaoGravar: virouAtivo ? '' : alSed.situacaoNormalizada,
        dataMovGravar: virouAtivo ? alPiloto.dataMovimentacao : alSed.dataMovimentacaoCurta,
        dataNascimentoGravar: alPiloto.dataNascimento || alSed.dataNascimento,
        raGravar: raSeguroGravar,
        direitoImagemGravar: alPiloto.direitoImagem,
        observacoesGravar: obsSugerida,
        descricaoMudanca: eraAtivo
          ? `Nova movimentação no SED: passou de ATIVO para ${alSed.situacaoNormalizada} em ${alSed.dataMovimentacaoCurta}.`
          : `Situação alterada no SED: de ${alPiloto.situacaoNormalizada} para ${alSed.situacaoNormalizada} (${alSed.dataMovimentacaoCurta || 'Ativo'}).`
      });
      continue;
    }

    // Caso 3: Atualização de dados cadastrais (RA ausente, RA sem dígito, dígito divergente, RA colado no nome, nascimento ou data mov. ausente)
    if (precisaAtualizarRa || pilotoNascAusente || pilotoDataMovAusente) {
      const motivos: string[] = [];
      if (pilotoTemRaColadoNoNome) {
        motivos.push(`Nome continha RA acoplado (corrige nome e RA ${alSed.raFormatado})`);
      } else if (pilotoRaAusente) {
        motivos.push(`RA ausente (preencher ${alSed.raFormatado})`);
      } else if (pilotoRaSemDigito || pilotoRaSemHifen) {
        motivos.push(`RA sem dígito (${alPiloto.ra} → ${alSed.raFormatado})`);
      } else if (pilotoDigitoRaDivergente) {
        motivos.push(`Dígito do RA divergente (${alPiloto.ra} → ${alSed.raFormatado})`);
      }
      if (pilotoNascAusente) {
        motivos.push(`Nascimento ausente (${alSed.dataNascimento})`);
      }
      if (pilotoDataMovAusente) {
        motivos.push(`Data de movimentação ausente (${alSed.dataMovimentacaoCurta})`);
      }

      mudancas.push({
        id: `${turmaPiloto.idUnico}::lin-${alPiloto.linhaPlanilha}::dados`,
        tipo: 'DIVERGENCIA_DADOS',
        selecionada: true,
        linhaPlanilha: alPiloto.linhaPlanilha,
        nr: nrSeguroGravar,
        nome: nomeSeguroGravar,
        rmAtual: alPiloto.rm,
        situacaoAtual: alPiloto.situacao || 'ATIVO',
        dataMovAtual: alPiloto.dataMovimentacao,
        raAtual: alPiloto.ra,
        imAtual: alPiloto.direitoImagem,
        obsAtual: alPiloto.observacoes,
        situacaoSed: alSed.situacaoNormalizada,
        dataMovSedCompleta: alSed.dataMovimentacao,
        dataMovSedCurta: alSed.dataMovimentacaoCurta,
        dataNascimentoSed: alSed.dataNascimento,
        raFormatadoSed: alSed.raFormatado,
        deficienciaSed: alSed.deficiencia,
        rmGravar: alPiloto.rm,
        situacaoGravar: alPiloto.situacao,
        dataMovGravar: pilotoDataMovAusente
          ? alSed.dataMovimentacaoCurta
          : alPiloto.dataMovimentacao,
        dataNascimentoGravar: alPiloto.dataNascimento || alSed.dataNascimento,
        raGravar: raSeguroGravar,
        direitoImagemGravar: alPiloto.direitoImagem,
        observacoesGravar: alPiloto.observacoes,
        descricaoMudanca: `${motivos.join(' • ')}.`
      });
    }
  }

  return mudancas;
}
