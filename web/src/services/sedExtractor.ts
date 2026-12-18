import type {
  AlunoListaPilotoDrive,
  AlunoRelatorioSed,
  ComparacaoTurmaPiloto,
  MudancaDetectadaPiloto,
  RegistroExtraPiloto,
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

  // Sanitizar digRa e ufRa antes da extração (impede que UF como "SP" em digBruto bloqueie o dígito real)
  if (digRa) {
    digRa = digRa.replace(/^[-–/\s]+/, '');
    if (UFS_BRASIL.has(digRa)) {
      if (!ufRa) ufRa = digRa;
      digRa = '';
    } else if (!/^[0-9X]$/i.test(digRa)) {
      const mDigUf = digRa.match(/^([0-9X])([A-Z]{2})$/i);
      if (mDigUf && UFS_BRASIL.has(mDigUf[2].toUpperCase())) {
        digRa = mDigUf[1].toUpperCase();
        if (!ufRa) ufRa = mDigUf[2].toUpperCase();
      } else {
        const apenasDigValido = digRa.replace(/[^0-9X]/gi, '');
        digRa = apenasDigValido.length === 1 ? apenasDigValido.toUpperCase() : '';
      }
    }
  }
  if (ufRa && !UFS_BRASIL.has(ufRa)) {
    const mDigComUf = ufRa.match(/^([0-9X])([A-Z]{2})$/i);
    if (mDigComUf && UFS_BRASIL.has(mDigComUf[2].toUpperCase())) {
      if (!digRa) digRa = mDigComUf[1].toUpperCase();
      ufRa = mDigComUf[2].toUpperCase();
    } else if (/^[0-9X]$/i.test(ufRa)) {
      if (!digRa) digRa = ufRa.toUpperCase();
      ufRa = '';
    }
  }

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

    // Detectar dinamicamente as posições X de todas as colunas pelo cabeçalho da tabela desta página
    // (o PDF da SED ajusta a largura das colunas em cada turma conforme o tamanho dos nomes)
    let xSerieEnd = 35;
    let xNrEnd = 58;
    let xRaStart = 190;
    let xDigStart = 255;
    let xUfStart = 292;
    let xNascStart = 330;
    let xSitStart = 390;
    let xMovStart = 440;
    let xDefStart = 512;
    let yHeaderTabela = 0;

    for (let li = 0; li < visualLines.length; li++) {
      const line = visualLines[li];
      if (line.y > 768 || line.y < 685) continue;
      const textoLinha = line.items.map((i) => i.str).join(' ');
      if (/\bNome\b/i.test(textoLinha) && /\bRA\b/i.test(textoLinha)) {
        yHeaderTabela = line.y;
        const proxLinha = visualLines[li + 1];
        const itensCabecalho =
          proxLinha && line.y - proxLinha.y <= 15
            ? [...line.items, ...proxLinha.items]
            : line.items;

        const hNr = line.items.find((i) => /^Nr\.?$/i.test(i.str) && i.x >= 25 && i.x <= 65);
        const hRa = line.items.find((i) => /^R\.?A\.?$/i.test(i.str) && i.x >= 165 && i.x <= 270);
        const hDig = line.items.find((i) => /^Dig\.?$/i.test(i.str) && i.x >= 240 && i.x <= 320);
        const hUf = line.items.find((i) => /^UF$/i.test(i.str) && i.x >= 275 && i.x <= 350);
        const hNasc = itensCabecalho.find(
          (i) => /^Nascimento$/i.test(i.str) && i.x >= 315 && i.x <= 410
        );
        const hSit = line.items.find((i) => /^Situa/i.test(i.str) && i.x >= 375 && i.x <= 460);
        const hMov = itensCabecalho.find(
          (i) => /^Movimenta/i.test(i.str) && i.x >= 425 && i.x <= 515
        );
        const hDef = line.items.find((i) => /^Defici/i.test(i.str) && i.x >= 500);

        if (hNr) {
          xSerieEnd = Math.max(28, hNr.x - 8);
          xNrEnd = Math.min(62, hNr.x + 18);
        }
        if (hRa) {
          xRaStart = Math.max(165, Math.round(hRa.x) - 30);
        }
        if (hDig) {
          xDigStart = Math.round(hDig.x) - 10;
        }
        if (hUf && hDig) {
          xUfStart = Math.round((hDig.x + hUf.x) / 2) + 5;
        } else if (hUf) {
          xUfStart = Math.round(hUf.x) - 8;
        }
        if (hNasc && hUf) {
          xNascStart = Math.round((hUf.x + hNasc.x) / 2) + 4;
        } else if (hNasc) {
          xNascStart = Math.round(hNasc.x) - 10;
        }
        if (hSit) {
          xSitStart = Math.round(hSit.x) - 14;
        }
        if (hMov) {
          xMovStart = Math.round(hMov.x) - 14;
        }
        if (hDef) {
          xDefStart = Math.round(hDef.x) - 22;
        }
        break;
      }
    }

    const yBodyMax = yHeaderTabela > 0 ? yHeaderTabela - 12 : 732;

    const bodyLines: Array<{
      y: number;
      items: { x: number; str: string }[];
      isAnchor: boolean;
      serieStr: string;
      nrNum: number;
    }> = [];

    for (const line of visualLines) {
      if (line.y > yBodyMax || line.y < 24) continue;
      const joinedLine = line.items.map((i) => i.str).join(' ');
      if (
        /\bNome\s+do\s+Aluno\b/i.test(joinedLine) ||
        (/\bDig\.?\s*RA\b/i.test(joinedLine) && /\bSitua[cç][aã]o\b/i.test(joinedLine)) ||
        (/\bNascimento\b/i.test(joinedLine) && /\bMovimenta[cç][aã]o\b/i.test(joinedLine)) ||
        /\bP[aá]gina\s+\d+/i.test(joinedLine) ||
        /^Secretaria\s+da\s+Educa/i.test(joinedLine) ||
        /https?:\/\//i.test(joinedLine)
      ) {
        continue;
      }

      const normItems: { x: number; str: string }[] = [];
      for (const it of line.items) {
        const mNrNome =
          it.x >= xSerieEnd - 2 && it.x < xNrEnd + 4
            ? it.str.match(/^(\d{1,3})\s+([A-ZÀ-Ÿ].*)$/i)
            : null;
        if (mNrNome) {
          normItems.push({ x: it.x, str: mNrNome[1] });
          normItems.push({ x: Math.max(xNrEnd + 2, it.x + 18), str: mNrNome[2] });
        } else {
          normItems.push(it);
        }
      }

      const serieItem = normItems.find((i) => i.x < xSerieEnd && /^\d+$/.test(i.str));
      const nrItem = normItems.find(
        (i) => i.x >= xSerieEnd && i.x < xNrEnd && /^\d{1,3}$/.test(i.str)
      );
      const joinedCompact = joinedLine.replace(/\s+/g, '');
      const temDataOuRa =
        /\d{2}\/\d{2}\/\d{4}/.test(joinedCompact) || /\b0*\d{6,14}\b/.test(joinedLine);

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
        if (i.x < xNrEnd || i.x >= xMovStart) continue;
        const sTrim = i.str.trim();
        const sUp = sTrim.toUpperCase();

        if (i.x >= xSitStart) {
          sitParts.push(sTrim);
        } else if (i.x >= xNascStart) {
          nascParts.push(sTrim);
        } else if (i.x >= xUfStart) {
          // Proteção semântica: se um dígito [0-9X] cair na borda da UF, ele é Dig. RA
          if (/^[0-9X]$/i.test(sTrim) && digParts.length === 0) {
            digParts.push(sUp);
          } else {
            ufParts.push(sUp);
          }
        } else if (i.x >= xDigStart) {
          if (itemPareceRaIsolado(sTrim)) {
            raParts.push(sTrim);
          } else if (UFS_BRASIL.has(sUp)) {
            ufParts.push(sUp);
          } else {
            digParts.push(sUp);
          }
        } else if (i.x >= xRaStart || (i.x >= 155 && itemPareceRaIsolado(sTrim))) {
          raParts.push(sTrim);
        } else {
          nomeParts.push(sTrim);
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
        .filter((i) => i.x >= xMovStart && i.x < xDefStart)
        .map((i) => i.str)
        .join('')
        .trim();
      const defRaw = line.items
        .filter((i) => i.x >= xDefStart)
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
          .filter((it) => it.x >= xMovStart && it.x < xDefStart)
          .map((it) => it.str)
          .join('')
          .trim();
        const defExtra = line.items
          .filter((it) => it.x >= xDefStart)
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
        duplicadosNaPilotoCount: 0,
        naoConstamNoSedCount: 0,
        foraDeOrdemOuComEspacos: false,
        motivoOrganizacao: '',
        extrasNaPiloto: [],
        mudancas: []
      });
      continue;
    }

    pilotosUsados.add(matchPiloto.idUnico);
    const analise = analisarDiferencasTurmaPiloto(tSed, matchPiloto, diaMesRelatorio);
    const mudancas = analise.mudancas;
    const extrasNaPiloto = analise.extrasNaPiloto;

    const novosAlunosCount = mudancas.filter((m) => m.tipo === 'NOVO_ALUNO').length;
    const novasMovimentacoesCount = mudancas.filter(
      (m) => m.tipo === 'NOVA_MOVIMENTACAO' || m.tipo === 'ALTERACAO_SITUACAO'
    ).length;
    const divergenciasDadosCount = mudancas.filter((m) => m.tipo === 'DIVERGENCIA_DADOS').length;
    const duplicadosNaPilotoCount = extrasNaPiloto.filter(
      (e) => e.tipo === 'DUPLICADO_NA_PILOTO'
    ).length;
    const naoConstamNoSedCount = extrasNaPiloto.filter(
      (e) => e.tipo === 'NAO_CONSTA_NO_SED'
    ).length;

    const temAlteracaoPrincipal =
      novosAlunosCount > 0 ||
      novasMovimentacoesCount > 0 ||
      mudancas.some((m) => m.selecionada) ||
      duplicadosNaPilotoCount > 0 ||
      naoConstamNoSedCount > 0 ||
      analise.foraDeOrdemOuComEspacos;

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
      duplicadosNaPilotoCount,
      naoConstamNoSedCount,
      foraDeOrdemOuComEspacos: analise.foraDeOrdemOuComEspacos,
      motivoOrganizacao: analise.motivoOrganizacao,
      extrasNaPiloto,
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
      duplicadosNaPilotoCount: 0,
      naoConstamNoSedCount: 0,
      foraDeOrdemOuComEspacos: false,
      motivoOrganizacao: '',
      extrasNaPiloto: [],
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

function similaridadeTokenLevenshtein(a: string, b: string): number {
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (!maxLen) return 1;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return 1 - dp[b.length] / maxLen;
}

/**
 * Compara dois nomes de forma segura contra homônimos de primeiro nome e gêmeos.
 * NUNCA aceita apenas primeiro nome igual (ex: "MARIA CLARA SANTOS" vs "MARIA EDUARDA OLIVEIRA")
 * e NUNCA confunde gêmeos com mesmo primeiro nome + mesmos sobrenomes (ex: "ANA CLARA CARVALHO DE JESUS" vs "ANA JULIA CARVALHO DE JESUS").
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

  // Primeiro nome E último sobrenome precisam coincidir (ou ser variação ortográfica mínima, ex: EMANUELY/EMANUELLY)
  const simPrimeiro = similaridadeTokenLevenshtein(tPiloto[0], tSed[0]);
  const simUltimo = similaridadeTokenLevenshtein(
    tPiloto[tPiloto.length - 1],
    tSed[tSed.length - 1]
  );
  if (simPrimeiro < 0.8 || simUltimo < 0.8) return false;

  // Caso A: mesma quantidade de palavras -> cada palavra deve ser igual ou variação ortográfica muito próxima (>= 0.80)
  // Isso bloqueia gêmeos como ANA CLARA CARVALHO DE JESUS vs ANA JULIA CARVALHO DE JESUS (CLARA vs JULIA = 0.20)
  if (tPiloto.length === tSed.length) {
    let diferencas = 0;
    for (let i = 0; i < tPiloto.length; i++) {
      const sim = similaridadeTokenLevenshtein(tPiloto[i], tSed[i]);
      if (sim < 0.8) return false;
      if (tPiloto[i] !== tSed[i]) diferencas++;
    }
    return diferencas <= 2;
  }

  // Caso B: um nome é versão abreviada/encurtada do outro (todos os termos do menor aparecem no maior com sim >= 0.85)
  const menor = tPiloto.length < tSed.length ? tPiloto : tSed;
  const maior = tPiloto.length < tSed.length ? tSed : tPiloto;
  const todosDoMenorNoMaior = menor.every((tokMenor) =>
    maior.some((tokMaior) => similaridadeTokenLevenshtein(tokMenor, tokMaior) >= 0.85)
  );
  if (todosDoMenorNoMaior && (mesmaDataNasc || (mesmoNr && menor.length >= 3))) {
    return true;
  }

  return false;
}

export interface AnaliseDiferencasTurmaPiloto {
  mudancas: MudancaDetectadaPiloto[];
  extrasNaPiloto: RegistroExtraPiloto[];
  foraDeOrdemOuComEspacos: boolean;
  motivoOrganizacao: string;
}

function unirObservacoesSemDuplicar(obsPrincipal: string, obsExtra: string): string {
  const partes: string[] = [];
  const vistos = new Set<string>();
  for (const raw of [obsPrincipal, obsExtra]) {
    const blocos = String(raw || '')
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const b of blocos) {
      const chave = removerAcentos(b).toUpperCase().replace(/\s+/g, ' ');
      if (!vistos.has(chave)) {
        vistos.add(chave);
        partes.push(b);
      }
    }
  }
  return partes.join(' | ');
}

export function analisarDiferencasTurmaPiloto(
  turmaSed: TurmaRelatorioSed,
  turmaPiloto: TurmaListaPilotoDrive,
  diaMesChegadaPadrao: string
): AnaliseDiferencasTurmaPiloto {
  const mudancas: MudancaDetectadaPiloto[] = [];
  const extrasNaPiloto: RegistroExtraPiloto[] = [];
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
          (normalizarNomeSemRaEmbutido(a.nome) === alSed.nomeNormalizado ? 1 : 0) +
          (a.rm ? 0.5 : 0);
        const scoreB =
          (b.nr === alSed.nr ? 4 : 0) +
          (nascSed && normalizarDataNascComparacao(b.dataNascimento) === nascSed ? 2 : 0) +
          (normalizarNomeSemRaEmbutido(b.nome) === alSed.nomeNormalizado ? 1 : 0) +
          (b.rm ? 0.5 : 0);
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

  // PASSO 4: Auditar linhas excedentes na Lista Piloto (duplicidades reais e alunos que não constam no SED)
  // Se uma linha duplicada carregar RM, IM, Nasc. ou Observações que faltam na linha principal, preservamos esses dados!
  const dadosPreservadosPorLinhaPrincipal = new Map<
    number,
    {
      rm: string;
      direitoImagem: string;
      observacoes: string;
      dataNascimento: string;
      linhaOrigem: number;
    }
  >();

  for (const alSobrou of turmaPiloto.alunos) {
    if (linhasPilotoUsadas.has(alSobrou.linhaPlanilha)) continue;

    // Verificar se é duplicata de algum aluno já pareado com o SED
    let parRelacionado: { alSed: AlunoRelatorioSed; alPrincipal: AlunoListaPilotoDrive } | null =
      null;

    for (let idxSed = 0; idxSed < turmaSed.alunos.length; idxSed++) {
      const alPrincipal = pareamento.get(idxSed);
      if (!alPrincipal) continue;
      const alSed = turmaSed.alunos[idxSed];
      const digSed = alSed.digRa || extrairDigitoRa(alSed.raFormatado);

      const mesmoRa =
        rasSaoEquivalentes(alSobrou.raLimpo, alSobrou.ra, alSed.raLimpo, digSed) ||
        (alSobrou.raLimpo && alPrincipal.raLimpo && alSobrou.raLimpo === alPrincipal.raLimpo);

      const mesmoNomeExato =
        !rasConflitam(alSobrou.raLimpo, alSobrou.ra, alSed.raLimpo, digSed) &&
        !datasNascimentoConflitam(alSobrou.dataNascimento, alSed.dataNascimento) &&
        (normalizarNomeSemRaEmbutido(alSobrou.nome) === alSed.nomeNormalizado ||
          normalizarNomeSemRaEmbutido(alSobrou.nome) ===
            normalizarNomeSemRaEmbutido(alPrincipal.nome));

      if (mesmoRa || mesmoNomeExato) {
        parRelacionado = { alSed, alPrincipal };
        break;
      }
    }

    if (parRelacionado) {
      const { alSed, alPrincipal } = parRelacionado;
      const atualMerge = dadosPreservadosPorLinhaPrincipal.get(alPrincipal.linhaPlanilha) || {
        rm: '',
        direitoImagem: '',
        observacoes: '',
        dataNascimento: '',
        linhaOrigem: alSobrou.linhaPlanilha
      };
      if (!atualMerge.rm && alSobrou.rm) atualMerge.rm = alSobrou.rm;
      if (!atualMerge.direitoImagem && alSobrou.direitoImagem) {
        atualMerge.direitoImagem = alSobrou.direitoImagem;
      }
      if (alSobrou.observacoes) {
        atualMerge.observacoes = unirObservacoesSemDuplicar(
          atualMerge.observacoes,
          alSobrou.observacoes
        );
      }
      if (!atualMerge.dataNascimento && alSobrou.dataNascimento) {
        atualMerge.dataNascimento = alSobrou.dataNascimento;
      }
      dadosPreservadosPorLinhaPrincipal.set(alPrincipal.linhaPlanilha, atualMerge);

      const detalhesPreservados: string[] = [];
      if (!alPrincipal.rm && alSobrou.rm) detalhesPreservados.push(`RM ${alSobrou.rm}`);
      if (!alPrincipal.direitoImagem && alSobrou.direitoImagem) {
        detalhesPreservados.push(`IM ${alSobrou.direitoImagem}`);
      }
      if (!alPrincipal.observacoes && alSobrou.observacoes) {
        detalhesPreservados.push('observações');
      }

      extrasNaPiloto.push({
        id: `${turmaPiloto.idUnico}::extra-dup-${alSobrou.linhaPlanilha}`,
        tipo: 'DUPLICADO_NA_PILOTO',
        selecionadaParaRemover: true,
        linhaPlanilha: alSobrou.linhaPlanilha,
        nr: alSobrou.nr,
        nome: alSobrou.nome,
        rm: alSobrou.rm,
        ra: alSobrou.ra,
        dataNascimento: alSobrou.dataNascimento,
        situacao: alSobrou.situacao || 'ATIVO',
        observacoes: alSobrou.observacoes,
        linhaPrincipalRelacionada: alPrincipal.linhaPlanilha,
        nrPrincipalRelacionado: alSed.nr || alPrincipal.nr,
        motivo: detalhesPreservados.length
          ? `Duplicado do N° ${alSed.nr || alPrincipal.nr} (linha ${alPrincipal.linhaPlanilha}) — será removido preservando ${detalhesPreservados.join(' e ')}.`
          : `Duplicado do N° ${alSed.nr || alPrincipal.nr} (linha ${alPrincipal.linhaPlanilha}) — será removido ao aplicar.`
      });
    } else {
      extrasNaPiloto.push({
        id: `${turmaPiloto.idUnico}::extra-orfao-${alSobrou.linhaPlanilha}`,
        tipo: 'NAO_CONSTA_NO_SED',
        selecionadaParaRemover: false,
        linhaPlanilha: alSobrou.linhaPlanilha,
        nr: alSobrou.nr,
        nome: alSobrou.nome,
        rm: alSobrou.rm,
        ra: alSobrou.ra,
        dataNascimento: alSobrou.dataNascimento,
        situacao: alSobrou.situacao || 'ATIVO',
        observacoes: alSobrou.observacoes,
        motivo:
          'Não consta nesta turma no relatório da SED (verifique se é aluno antigo ou remanejado antes de remover).'
      });
    }
  }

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

    const dadosMergeDup = dadosPreservadosPorLinhaPrincipal.get(alPiloto.linhaPlanilha);

    const pilotoTemRaColadoNoNome =
      /\b0*\d{6,14}\b/.test(String(alPiloto.nome || '')) &&
      !/\b0*\d{6,14}\b/.test(String(alSed.nome || ''));
    const nomeSeguroGravar = pilotoTemRaColadoNoNome ? alSed.nome : alPiloto.nome || alSed.nome;
    const nrSeguroGravar = alSed.nr > 0 ? alSed.nr : alPiloto.nr;
    const pilotoNrDivergente = Boolean(alSed.nr > 0 && alPiloto.nr > 0 && alPiloto.nr !== alSed.nr);

    const rmSeguroGravar = alPiloto.rm || dadosMergeDup?.rm || '';
    const imSeguroGravar = alPiloto.direitoImagem || dadosMergeDup?.direitoImagem || '';
    const obsMescladaSeguro = dadosMergeDup?.observacoes
      ? unirObservacoesSemDuplicar(alPiloto.observacoes || '', dadosMergeDup.observacoes)
      : alPiloto.observacoes || '';
    const rmPreservadoDeDuplicata = !alPiloto.rm && Boolean(dadosMergeDup?.rm);
    const imPreservadoDeDuplicata = !alPiloto.direitoImagem && Boolean(dadosMergeDup?.direitoImagem);
    const obsPreservadaDeDuplicata =
      Boolean(dadosMergeDup?.observacoes) &&
      obsMescladaSeguro !== String(alPiloto.observacoes || '').trim();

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

    const nascBase = alPiloto.dataNascimento || dadosMergeDup?.dataNascimento || '';
    const pilotoNascAusente =
      !normalizarDataNascComparacao(alPiloto.dataNascimento) &&
      Boolean(normalizarDataNascComparacao(alSed.dataNascimento || dadosMergeDup?.dataNascimento));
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
      let obsSugerida = obsMescladaSeguro;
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
        rmGravar: rmSeguroGravar,
        situacaoGravar: virouAtivo ? '' : alSed.situacaoNormalizada,
        dataMovGravar: virouAtivo ? alPiloto.dataMovimentacao : alSed.dataMovimentacaoCurta,
        dataNascimentoGravar: nascBase || alSed.dataNascimento,
        raGravar: raSeguroGravar,
        direitoImagemGravar: imSeguroGravar,
        observacoesGravar: obsSugerida,
        descricaoMudanca: eraAtivo
          ? `Nova movimentação no SED: passou de ATIVO para ${alSed.situacaoNormalizada} em ${alSed.dataMovimentacaoCurta}.`
          : `Situação alterada no SED: de ${alPiloto.situacaoNormalizada} para ${alSed.situacaoNormalizada} (${alSed.dataMovimentacaoCurta || 'Ativo'}).`
      });
      continue;
    }

    // Caso 3: Atualização de dados cadastrais (RA, Nº divergente, nascimento, data mov., ou RM/IM/OBS preservados de linha duplicada)
    if (
      precisaAtualizarRa ||
      pilotoNrDivergente ||
      pilotoNascAusente ||
      pilotoDataMovAusente ||
      rmPreservadoDeDuplicata ||
      imPreservadoDeDuplicata ||
      obsPreservadaDeDuplicata
    ) {
      const motivos: string[] = [];
      if (pilotoNrDivergente) {
        motivos.push(`N° de chamada divergente (${alPiloto.nr} → ${alSed.nr})`);
      }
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
        motivos.push(`Nascimento ausente (${alSed.dataNascimento || dadosMergeDup?.dataNascimento})`);
      }
      if (pilotoDataMovAusente) {
        motivos.push(`Data de movimentação ausente (${alSed.dataMovimentacaoCurta})`);
      }
      if (rmPreservadoDeDuplicata && dadosMergeDup?.rm) {
        motivos.push(`Preservar RM ${dadosMergeDup.rm} da linha duplicada`);
      }
      if (imPreservadoDeDuplicata && dadosMergeDup?.direitoImagem) {
        motivos.push(`Preservar IM ${dadosMergeDup.direitoImagem} da linha duplicada`);
      }
      if (obsPreservadaDeDuplicata) {
        motivos.push('Preservar observações da linha duplicada');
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
        rmGravar: rmSeguroGravar,
        situacaoGravar: alPiloto.situacao,
        dataMovGravar: pilotoDataMovAusente
          ? alSed.dataMovimentacaoCurta
          : alPiloto.dataMovimentacao,
        dataNascimentoGravar: nascBase || alSed.dataNascimento,
        raGravar: raSeguroGravar,
        direitoImagemGravar: imSeguroGravar,
        observacoesGravar: obsMescladaSeguro,
        descricaoMudanca: `${motivos.join(' • ')}.`
      });
    }
  }

  // PASSO 5: Verificar se a planilha tem linhas em branco intercaladas ou N° fora de ordem
  const alunosPilotoOrdenadosPorLinha = turmaPiloto.alunos
    .slice()
    .sort((a, b) => a.linhaPlanilha - b.linhaPlanilha);
  const linhaInicioEsperada = (turmaPiloto.linhaCabecalho || 4) + 1;
  let qtdLinhasEmBrancoIntercaladas = 0;
  let temNrForaDeOrdem = false;

  if (alunosPilotoOrdenadosPorLinha.length > 0) {
    const primeiraLinha = alunosPilotoOrdenadosPorLinha[0].linhaPlanilha;
    const ultimaLinha =
      alunosPilotoOrdenadosPorLinha[alunosPilotoOrdenadosPorLinha.length - 1].linhaPlanilha;
    if (primeiraLinha > linhaInicioEsperada) {
      qtdLinhasEmBrancoIntercaladas += primeiraLinha - linhaInicioEsperada;
    }
    const buracosInternos =
      ultimaLinha - primeiraLinha + 1 - alunosPilotoOrdenadosPorLinha.length;
    if (buracosInternos > 0) {
      qtdLinhasEmBrancoIntercaladas += buracosInternos;
    }
    for (let i = 1; i < alunosPilotoOrdenadosPorLinha.length; i++) {
      if (alunosPilotoOrdenadosPorLinha[i].nr < alunosPilotoOrdenadosPorLinha[i - 1].nr) {
        temNrForaDeOrdem = true;
        break;
      }
    }
  }

  const duplicadosCount = extrasNaPiloto.filter((e) => e.tipo === 'DUPLICADO_NA_PILOTO').length;
  const motivosOrg: string[] = [];
  if (qtdLinhasEmBrancoIntercaladas > 0) {
    motivosOrg.push(`${qtdLinhasEmBrancoIntercaladas} linha(s) em branco intercalada(s)`);
  }
  if (temNrForaDeOrdem) {
    motivosOrg.push('N° de chamada fora de ordem');
  }
  if (duplicadosCount > 0) {
    motivosOrg.push(`${duplicadosCount} registro(s) duplicado(s)`);
  }

  const foraDeOrdemOuComEspacos =
    qtdLinhasEmBrancoIntercaladas > 0 || temNrForaDeOrdem || duplicadosCount > 0;

  return {
    mudancas,
    extrasNaPiloto,
    foraDeOrdemOuComEspacos,
    motivoOrganizacao: motivosOrg.join(' • ')
  };
}

export function compararAlunosDaTurma(
  turmaSed: TurmaRelatorioSed,
  turmaPiloto: TurmaListaPilotoDrive,
  diaMesChegadaPadrao: string
): MudancaDetectadaPiloto[] {
  return analisarDiferencasTurmaPiloto(turmaSed, turmaPiloto, diaMesChegadaPadrao).mudancas;
}
