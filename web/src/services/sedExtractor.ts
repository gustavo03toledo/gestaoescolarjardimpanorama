import type {
  AlunoListaPilotoDrive,
  AlunoRelatorioSed,
  ComparacaoTurmaPiloto,
  MudancaDetectadaPiloto,
  RegistroExtraPiloto,
  RegistroRmAnoAnterior,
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
      /\s+(?:R\.?A\.?\s*:?\s*)?0*\d[\d.]{4,14}\d(?:\s*[-–/]\s*[0-9X]|\s+[0-9X](?=\s+[A-Z]{2}\b|\s*$))?(?:\s+[A-Z]{2})?(?:\s+\d{2}\/\d{2}\/\d{4})?(?:\s+(?:ATIVO|BXTR|TRAN|TRANSF|NCOM|NC|REMA|CEDE|DESI|ABAN|OBIT|OBITO|CONC|PROM|RETI|RECL))?\s*$/i,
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

const MAPA_SITUACOES_CANONICAS: Record<string, string> = {
  ATIVO: 'ATIVO',
  ATIV: 'ATIVO',
  MATRICULADO: 'ATIVO',
  MATR: 'ATIVO',
  FREQUENTE: 'ATIVO',
  FREQ: 'ATIVO',
  CURSANDO: 'ATIVO',
  TR: 'TRAN',
  TRAN: 'TRAN',
  TRANS: 'TRAN',
  TRANSF: 'TRAN',
  TRANSFERIDO: 'TRAN',
  TRANSFERENCIA: 'TRAN',
  BXTR: 'BXTR',
  BX: 'BXTR',
  BAIXATRANSF: 'BXTR',
  BAIXATRANSFERENCIA: 'BXTR',
  BAIXAPORTRANSFERENCIA: 'BXTR',
  NCOM: 'NCOM',
  NCON: 'NCOM',
  NC: 'NCOM',
  NAOCOMP: 'NCOM',
  NAOCOMPARECIMENTO: 'NCOM',
  NAOCOMPARECEU: 'NCOM',
  REMA: 'REMA',
  REM: 'REMA',
  REMANEJADO: 'REMA',
  REMANEJAMENTO: 'REMA',
  CEDE: 'CEDE',
  DESI: 'CEDE',
  DESIST: 'CEDE',
  DESISTENTE: 'CEDE',
  DESISTENCIA: 'CEDE',
  CESSAO: 'CEDE',
  CESSAOPORDESISTENCIA: 'CEDE',
  ABAN: 'ABAN',
  ABAND: 'ABAN',
  ABANDONO: 'ABAN',
  EVAD: 'ABAN',
  EVADIDO: 'ABAN',
  EVASAO: 'ABAN',
  OBIT: 'OBIT',
  OBITO: 'OBIT',
  FALECIDO: 'OBIT',
  FALECIMENTO: 'OBIT',
  CONC: 'CONC',
  CONCL: 'CONC',
  CONCLUIDO: 'CONC',
  CONCLUINTE: 'CONC',
  CONCLUIU: 'CONC',
  PROM: 'PROM',
  PROMOVIDO: 'PROM',
  APROV: 'PROM',
  APROVADO: 'PROM',
  RETI: 'RETI',
  RETIDO: 'RETI',
  REPR: 'RETI',
  REPROVADO: 'RETI',
  RECL: 'RECL',
  RECLASSIFICADO: 'RECL',
  RECLASSIFICACAO: 'RECL'
};

export function normalizarSituacaoEscolar(sit: string): string {
  const limpo = removerAcentos(sit).toUpperCase().replace(/[^A-Z]/g, '');
  if (!limpo) return 'ATIVO';
  return MAPA_SITUACOES_CANONICAS[limpo] || limpo;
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
    case 'OBIT':
      return 'OBIT (Óbito)';
    case 'CONC':
      return 'CONC (Concluído)';
    case 'PROM':
      return 'PROM (Promovido)';
    case 'RETI':
      return 'RETI (Retido)';
    case 'RECL':
      return 'RECL (Reclassificado)';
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
  const semUf = limpo.replace(/\s+[A-Z]{2}$/, '').trim();
  const partes = semUf.split(/[-–/]/);
  const baseStr = partes.length > 1 ? partes[0] : semUf.replace(/\s+[0-9X]$/, '');
  return baseStr.replace(/\D+/g, '').replace(/^0+/, '');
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
  const preNorm = String(texto || '').replace(/(?:^|\s)[Àà]\s+(TARDE|NOITE)\b/gi, ' $1');
  const t = removerAcentos(preNorm)
    .toUpperCase()
    .replace(/[º°ª]/g, ' ');

  // 1. AEE (Atendimento Educacional Especializado) — estável com letra única ou turno (MANHA/TARDE/INTEGRAL/NOITE)
  if (/\bAEE\b/.test(t) || /\bATENDIMENTO\s+EDUCACIONAL\s+ESPECIALIZADO\b/.test(t)) {
    const turno = /\b(MANHA|MATUTINO)\b/.test(t)
      ? 'MANHA'
      : /\b(TARDE|VESPERTINO)\b/.test(t)
      ? 'TARDE'
      : /\bINTEGRAL\b/.test(t)
      ? 'INTEGRAL'
      : /\b(NOITE|NOTURNO)\b/.test(t)
      ? 'NOITE'
      : '';

    const tSemTermosAee = t.replace(
      /\b(AEE|ATENDIMENTO|EDUCACIONAL|ESPECIALIZADO|MANHA|MATUTINO|TARDE|VESPERTINO|INTEGRAL|NOITE|NOTURNO|ANUAL|SEMESTRAL|LISTA|PILOTO|ESCOLA|SALA|CLASSE|TURMA|RECURSOS|MULTIFUNCIONAIS|DE|DA|DO)\b/g,
      ' '
    );
    const mLetraAee = tSemTermosAee.match(/\b([A-H])\b/);
    if (mLetraAee) {
      return `AEE_${mLetraAee[1]}`;
    }
    if (turno) {
      return `AEE_${turno}`;
    }
    return 'AEE';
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
  if (turmaCodigo === 'AEE') {
    return 'AEE';
  }
  if (turmaCodigo.startsWith('AEE_')) {
    const rest = turmaCodigo.replace('AEE_', '');
    if (rest === 'MANHA') return 'AEE MANHÃ';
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
  if (typeof window !== 'undefined' && pdfjsLib?.GlobalWorkerOptions) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
  }
  return pdfjsLib;
}

const UFS_BR = new Set([
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
]);

const SITUACOES_SED_CONHECIDAS = new Set(Object.keys(MAPA_SITUACOES_CANONICAS));

const TOKENS_CABECALHO_CONTINUACAO_SED = new Set([
  'RA', 'DIG', 'DIGITO', 'UF', 'NASCIMENTO', 'NASC', 'MOVIMENTACAO', 'MOV',
  'ALUNO', 'NOME', 'DO', 'DA', 'DE', 'SERIE', 'NR', 'NUM', 'SITUACAO', 'DEFICIENCIA', 'DATA'
]);

export function isDebugSedExtractionEnabled(override?: boolean): boolean {
  if (typeof override === 'boolean') return override;
  try {
    if (typeof globalThis !== 'undefined' && Boolean((globalThis as any).DEBUG_SED_EXTRACTION)) {
      return true;
    }
  } catch {}
  try {
    const proc = (globalThis as any).process;
    const envVal = proc?.env?.DEBUG_SED_EXTRACTION;
    if (envVal === '1' || String(envVal).toLowerCase() === 'true') {
      return true;
    }
  } catch {}
  try {
    if (typeof localStorage !== 'undefined') {
      const ls = localStorage.getItem('DEBUG_SED_EXTRACTION');
      if (ls === '1' || String(ls).toLowerCase() === 'true') {
        return true;
      }
    }
  } catch {}
  return false;
}

function logDebugSed(
  mensagem: string,
  detalhes?: Record<string, unknown>,
  debugOverride?: boolean
): void {
  if (!isDebugSedExtractionEnabled(debugOverride)) return;
  console.debug(`[DEBUG_SED_EXTRACTION] ${mensagem}`, detalhes || {});
}

export interface PdfTextItem {
  x: number;
  y: number;
  width: number;
  right: number;
  fontSize: number;
  str: string;
  leadingSpace: boolean;
  trailingSpace: boolean;
}

export interface PdfTextLine {
  y: number;
  items: PdfTextItem[];
}

export interface LimitesColunasSed {
  xNrMin: number;
  xNrMaxRight: number;
  xNomeMin: number;
  xRaMin: number;
  xDigMin: number;
  xUfMin: number;
  xNascMin: number;
  xSitMin: number;
  xMovMin: number;
  xDefMin: number;
  headerY: number | null;
}

export interface SeparacaoNomeRaResultado {
  nome: string;
  raRaw: string;
  raLimpo: string;
  digRa: string;
  raFormatado: string;
  ufRa: string;
  dataNascimento: string;
  situacao: string;
}

const LIMITES_SED_PADRAO: LimitesColunasSed = {
  xNrMin: 35,
  xNrMaxRight: 52,
  xNomeMin: 56,
  xRaMin: 195,
  xDigMin: 262,
  xUfMin: 292,
  xNascMin: 325,
  xSitMin: 392,
  xMovMin: 440,
  xDefMin: 505,
  headerY: 735
};

/**
 * Concatena itens de texto do PDF na mesma linha respeitando o espaçamento geométrico real.
 * Evita tanto colar palavras distintas quanto quebrar palavras acentuadas divididas pelo pdf.js
 * (ex.: "JO" + "Ã" + "O" permanece "JOÃO" em vez de "JO Ã O").
 */
export function unirItensTextoPdf(items: PdfTextItem[]): string {
  if (!items || !items.length) return '';
  const sorted = [...items].sort((a, b) => a.x - b.x);
  let out = sorted[0].str;

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const gap = curr.x - prev.right;
    const avgFont = (prev.fontSize + curr.fontSize) / 2 || 9;
    const precisaEspaco =
      prev.trailingSpace ||
      curr.leadingSpace ||
      gap > Math.max(1.2, avgFont * 0.16);
    out += (precisaEspaco ? ' ' : '') + curr.str;
  }

  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Agrupa itens de texto do PDF em linhas visuais com tolerância de Y e preserva largura/fonte.
 */
export function agruparItensPorLinhaPdf(rawItems: any[], toleranciaY = 2.8): PdfTextLine[] {
  const todos: PdfTextItem[] = [];
  for (const item of rawItems || []) {
    const rawStr = String(item?.str || '');
    const str = rawStr.trim();
    if (!str) continue;
    const x = Number(item.transform?.[4] || 0);
    const y = Number(item.transform?.[5] || 0);
    const fontSizeRaw =
      Math.hypot(Number(item.transform?.[0] || 0), Number(item.transform?.[1] || 0)) ||
      Math.abs(Number(item.transform?.[3] || 0)) ||
      0;
    const fontSize = fontSizeRaw >= 4 ? fontSizeRaw : 8.5;
    const widthRaw = Number(item.width || 0);
    const width = widthRaw > 0 ? widthRaw : Math.max(2, str.length * fontSize * 0.52);

    todos.push({
      x,
      y,
      width,
      right: x + width,
      fontSize,
      str,
      leadingSpace: /^\s/.test(rawStr),
      trailingSpace: /\s$/.test(rawStr)
    });
  }

  todos.sort((a, b) => b.y - a.y || a.x - b.x);

  const grupos: PdfTextLine[] = [];
  for (const it of todos) {
    let grupoAlvo: PdfTextLine | null = null;
    let melhorDist = Infinity;
    for (let i = grupos.length - 1; i >= Math.max(0, grupos.length - 5); i--) {
      const dist = Math.abs(grupos[i].y - it.y);
      if (dist <= toleranciaY && dist < melhorDist) {
        melhorDist = dist;
        grupoAlvo = grupos[i];
      }
    }
    if (grupoAlvo) {
      grupoAlvo.items.push(it);
    } else {
      grupos.push({ y: it.y, items: [it] });
    }
  }

  for (const g of grupos) {
    g.items.sort((a, b) => a.x - b.x);
  }
  return grupos;
}

function ehTokenRaPdf(str: string): boolean {
  const limpo = String(str || '').trim();
  return (
    /^0*\d{7,14}(?:\s*[-–/]\s*[0-9X]|\s+[0-9X])?(?:\s+[A-Z]{2})?$/i.test(limpo) ||
    /^0*\d{3}\.\d{3}\.\d{1,6}(?:[-–/][0-9X])?$/i.test(limpo)
  );
}

function ehTokenDataPdf(str: string): boolean {
  return /^\d{2}\/\d{2}\/\d{4}$/.test(String(str || '').trim());
}

function ehTokenSituacaoPdf(str: string): boolean {
  const norm = removerAcentos(str).toUpperCase().replace(/[^A-Z]/g, '');
  return Boolean(norm && SITUACOES_SED_CONHECIDAS.has(norm));
}

function ehTokenSeriePdf(str: string): boolean {
  const t = removerAcentos(str).toUpperCase().trim();
  return /^(?:\d{1,2}[º°ª]?|I{1,3}|P[1-3]|M[1-3]|B[1-3]|EJA|AEE|PR[EÉ])$/.test(t);
}

function ehTokenNrPdf(str: string): boolean {
  return /^\d{1,3}$/.test(String(str || '').trim());
}

interface DataDetectadaLinha {
  x: number;
  right: number;
  text: string;
  items: PdfTextItem[];
}

/**
 * Detecta datas DD/MM/AAAA mesmo quando o pdf.js fragmenta a data em múltiplos itens
 * (ex.: "04/", "01/", "2021" — padrão real nos relatórios da SED).
 */
function detectarDatasNaLinha(items: PdfTextItem[], xMin = 150): DataDetectadaLinha[] {
  const sorted = items.filter((it) => it.x >= xMin).sort((a, b) => a.x - b.x);
  const encontradas: DataDetectadaLinha[] = [];
  const usados = new Set<PdfTextItem>();

  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    if (usados.has(cur)) continue;

    if (ehTokenDataPdf(cur.str)) {
      usados.add(cur);
      encontradas.push({
        x: cur.x,
        right: cur.right,
        text: cur.str.trim(),
        items: [cur]
      });
      continue;
    }

    // Tentar montar data fragmentada (ex.: ["04/", "01/", "2021"] ou ["04", "/", "01", "/", "2021"])
    if (/^\d{1,2}\/?$/.test(cur.str.trim())) {
      let combinado = cur.str.trim();
      const grupo: PdfTextItem[] = [cur];
      let ultimoRight = cur.right;
      for (let j = i + 1; j < Math.min(sorted.length, i + 5); j++) {
        const prox = sorted[j];
        if (usados.has(prox)) break;
        if (prox.x - ultimoRight > 5) break;
        if (!/^[\d/]+$/.test(prox.str.trim())) break;
        combinado += prox.str.trim();
        grupo.push(prox);
        ultimoRight = prox.right;
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(combinado)) {
          for (const g of grupo) usados.add(g);
          encontradas.push({
            x: cur.x,
            right: ultimoRight,
            text: combinado,
            items: grupo
          });
          break;
        }
      }
    }
  }

  return encontradas;
}

/**
 * Calcula a sobreposição horizontal entre dois intervalos [aStart, aEnd] e [bStart, bEnd].
 */
function calcularSobreposicaoIntervalo(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): number {
  const inicio = Math.max(aStart, bStart);
  const fim = Math.min(aEnd, bEnd);
  return Math.max(0, fim - inicio);
}

/**
 * Cria um item sintético preservando geometria proporcional ao fatiar itens fundidos pelo pdf.js.
 */
function criarSubItemPdf(
  base: PdfTextItem,
  texto: string,
  inicioChar: number,
  totalChars: number,
  xForcado?: number,
  rightForcado?: number
): PdfTextItem {
  const t = texto.trim();
  const proporcaoInicio = totalChars > 0 ? inicioChar / totalChars : 0;
  const proporcaoFim = totalChars > 0 ? Math.min(1, (inicioChar + t.length) / totalChars) : 1;
  const xCalc = xForcado !== undefined ? xForcado : base.x + base.width * proporcaoInicio;
  const rightCalc =
    rightForcado !== undefined
      ? Math.max(rightForcado, xCalc + 1)
      : Math.max(xCalc + Math.max(2, t.length * base.fontSize * 0.45), base.x + base.width * proporcaoFim);
  const widthCalc = Math.max(1, rightCalc - xCalc);
  return {
    x: xCalc,
    y: base.y,
    width: widthCalc,
    right: xCalc + widthCalc,
    fontSize: base.fontSize,
    str: t,
    leadingSpace: false,
    trailingSpace: false
  };
}

/**
 * Expande itens fundidos no início da linha:
 * - "Série + Nº + Nome" (ex.: "1 1 MARIA CLARA", "1º 4 JOAO")
 * - "Nº + Nome" (ex.: "1 MARIA CLARA", com ou sem coluna Série)
 * - "Série + Nº" (ex.: "1 4")
 * Preservando o intervalo [x, right] real do texto para não perder o primeiro nome.
 */
function expandirItensFundidosLinhaSed(
  items: PdfTextItem[],
  xLimiteBuscaEsq: number,
  xNomeRef: number
): PdfTextItem[] {
  if (!items.length) return [];
  const ordenados = [...items].sort((a, b) => a.x - b.x);
  const resultado: PdfTextItem[] = [];
  let jaTemNrSeparado = false;

  for (let idx = 0; idx < ordenados.length; idx++) {
    const it = ordenados[idx];
    const s = it.str.trim();

    if (idx === 0 || (!jaTemNrSeparado && it.x < xLimiteBuscaEsq)) {
      // Caso 1: Série + Nº + Nome no mesmo item (ex.: "1 1 MARIA CLARA" ou "1º 12 YURI GABRIEL")
      const mSerieNrNome = s.match(
        /^(\d{1,2}[º°ª]?|I{1,3}|P[1-3]|M[1-3]|B[1-3]|EJA|AEE|PR[EÉ])\s+(\d{1,3})\s+([A-ZÀ-Ÿ].*)$/i
      );
      if (mSerieNrNome && it.x < xNomeRef + 18) {
        const serieTok = mSerieNrNome[1];
        const nrTok = mSerieNrNome[2];
        const nomeTok = mSerieNrNome[3].trim();
        // Evitar falso positivo em cabeçalhos como "1° ANO A" (nrTok já garante dígitos)
        if (/[A-Za-zÀ-ÿ]/.test(nomeTok) && !ehTokenDataPdf(nomeTok)) {
          const totalLen = s.length;
          const idxNr = s.indexOf(nrTok, serieTok.length);
          const idxNome = s.indexOf(nomeTok, idxNr + nrTok.length);
          const itemSerie = criarSubItemPdf(it, serieTok, 0, totalLen);
          const itemNr = criarSubItemPdf(it, nrTok, Math.max(serieTok.length + 1, idxNr), totalLen);
          const xNomeMinCalc = Math.max(itemNr.right + 1, it.x + it.width * (idxNome / totalLen));
          const itemNome = criarSubItemPdf(
            it,
            nomeTok,
            idxNome,
            totalLen,
            xNomeMinCalc,
            Math.max(it.right, xNomeMinCalc + nomeTok.length * it.fontSize * 0.48)
          );
          resultado.push(itemSerie, itemNr, itemNome);
          jaTemNrSeparado = true;
          continue;
        }
      }

      // Caso 2: Nº + Nome no mesmo item (ex.: "1 MARIA CLARA" ou "28 LARA MELO")
      // Aceita tanto quando Série é item separado à esquerda quanto quando não há Série
      const mNrNome = s.match(/^(\d{1,3})\s+([A-ZÀ-Ÿ].*)$/i);
      if (mNrNome && !jaTemNrSeparado && it.x < xNomeRef + 18) {
        const nrTok = mNrNome[1];
        const nomeTok = mNrNome[2].trim();
        // Não confundir "1 de 16" ou "99454 - JARDIM" (já limitado a 1-3 dígitos e nome começando por letra)
        const pareceRodapePagina = /^DE\s+\d+$/i.test(nomeTok);
        if (/[A-Za-zÀ-ÿ]/.test(nomeTok) && !pareceRodapePagina) {
          const totalLen = s.length;
          const idxNome = s.indexOf(nomeTok, nrTok.length);
          const estNrWidth = Math.max(4, nrTok.length * it.fontSize * 0.55);
          const itemNr = criarSubItemPdf(
            it,
            nrTok,
            0,
            totalLen,
            it.x,
            it.x + estNrWidth
          );
          const xNomeCalc = Math.max(itemNr.right + 1, Math.min(it.right - 2, it.x + it.width * (idxNome / totalLen)));
          const itemNome = criarSubItemPdf(
            it,
            nomeTok,
            idxNome,
            totalLen,
            xNomeCalc,
            Math.max(it.right, xNomeCalc + nomeTok.length * it.fontSize * 0.48)
          );
          resultado.push(itemNr, itemNome);
          jaTemNrSeparado = true;
          continue;
        }
      }

      // Caso 3: Série + Nº no mesmo item (ex.: "1 4") seguido de nome à direita
      const mSerieNr = s.match(/^(\d{1,2}[º°ª]?|I{1,3}|P[1-3]|M[1-3]|B[1-3]|EJA|AEE|PR[EÉ])\s+(\d{1,3})$/i);
      if (mSerieNr && !jaTemNrSeparado && it.x < xNomeRef) {
        const serieTok = mSerieNr[1];
        const nrTok = mSerieNr[2];
        const totalLen = s.length;
        const idxNr = s.lastIndexOf(nrTok);
        resultado.push(
          criarSubItemPdf(it, serieTok, 0, totalLen),
          criarSubItemPdf(it, nrTok, idxNr, totalLen)
        );
        jaTemNrSeparado = true;
        continue;
      }

      // Rastrear se já passamos por um token Nr separado (quando há Série antes dele, ou 2º token numérico)
      if (ehTokenNrPdf(s) && resultado.some((r) => ehTokenSeriePdf(r.str))) {
        jaTemNrSeparado = true;
      }
    }

    resultado.push(it);
  }

  return resultado.sort((a, b) => a.x - b.x);
}

function ehLinhaContinuacaoCabecalhoTabelaSed(linha: PdfTextLine): boolean {
  if (!linha.items.length) return false;
  const texto = removerAcentos(unirItensTextoPdf(linha.items)).toUpperCase().trim();
  if (!texto) return false;
  // Nunca confundir linha com RA numérico ou data com cabeçalho
  if (/\b0*\d{7,14}\b/.test(texto) || /\d{2}\/\d{2}\/\d{4}/.test(texto)) return false;

  const tokens = texto
    .split(/\s+/)
    .map((t) => t.replace(/[^A-Z]/g, ''))
    .filter(Boolean);
  if (!tokens.length) return false;

  // Nunca confundir sobrenome isolado (ex.: "NASCIMENTO") na coluna Nome com continuação de cabeçalho
  const todosNaColunaNome = linha.items.every((it) => it.x >= 52 && it.right <= 235);
  if (todosNaColunaNome && tokens.length === 1 && tokens[0] === 'NASCIMENTO') {
    return false;
  }

  const todosSaoCabecalho = tokens.every((t) => TOKENS_CABECALHO_CONTINUACAO_SED.has(t));
  const temPalavraChaveCab = tokens.some((t) =>
    ['NASCIMENTO', 'MOVIMENTACAO', 'DIG', 'DIGITO', 'DEFICIENCIA', 'SITUACAO', 'RA'].includes(t)
  );
  return todosSaoCabecalho && temPalavraChaveCab;
}

/**
 * Detecta o cabeçalho da tabela SED (incluindo cabeçalhos de 2 ou 3 linhas) e calibra os limites
 * reais das colunas diretamente pelos dados dos alunos da página — evitando cortes quando os
 * títulos ("Nome", "RA", "Deficiência") estão centralizados no PDF.
 */
export function detectarECalibrarColunasTabelaSed(
  linhas: PdfTextLine[],
  fallbackAnterior?: LimitesColunasSed
): LimitesColunasSed {
  const base = fallbackAnterior
    ? { ...fallbackAnterior, headerY: null }
    : { ...LIMITES_SED_PADRAO, headerY: null };

  let xNrHeader: number | null = null;
  let xNrHeaderRight: number | null = null;
  let xNomeHeader: number | null = null;
  let xRaHeader: number | null = null;
  let xDigHeader: number | null = null;
  let xUfHeader: number | null = null;
  let xNascHeader: number | null = null;
  let xSitHeader: number | null = null;
  let xMovHeader: number | null = null;
  let xMovHeaderRight: number | null = null;
  let xDefHeader: number | null = null;
  let headerY: number | null = null;

  for (let li = 0; li < linhas.length; li++) {
    const linha = linhas[li];
    const textoLinha = removerAcentos(unirItensTextoPdf(linha.items)).toUpperCase();
    const temNome = /\bNOME\b/.test(textoLinha);
    const temRaOuNasc = /\b(RA|R\.A\.|NASC|SITUACAO)\b/.test(textoLinha);
    if (!temNome || !temRaOuNasc) continue;

    let headerBottomY = linha.y;
    const itensCabecalho: PdfTextItem[] = [...linha.items];

    // Absorver 2ª/3ª linha do cabeçalho da tabela (ex.: "RA | RA | Nascimento | Movimentação")
    for (let next = li + 1; next < Math.min(linhas.length, li + 4); next++) {
      const prox = linhas[next];
      const dy = headerBottomY - prox.y;
      if (dy > 16) break;
      if (ehLinhaContinuacaoCabecalhoTabelaSed(prox)) {
        headerBottomY = prox.y;
        itensCabecalho.push(...prox.items);
      } else {
        break;
      }
    }

    headerY = headerBottomY;
    for (const it of itensCabecalho) {
      const t = removerAcentos(it.str).toUpperCase().trim();
      if (!t) continue;
      if (xNrHeader === null && /^(N[º°O]?|NR\.?|NUM\.?)$/.test(t) && it.x >= 18 && it.x < 100) {
        xNrHeader = it.x;
        xNrHeaderRight = it.right;
      } else if (xNomeHeader === null && /\bNOME\b/.test(t)) {
        xNomeHeader = it.x;
      } else if (xRaHeader === null && /^(R\.?A\.?)$/.test(t) && it.x >= 150 && it.x <= 258) {
        xRaHeader = it.x;
      } else if (xDigHeader === null && /^(DIG\.?|DIGITO|DIG\.?\s*RA)$/.test(t)) {
        xDigHeader = it.x;
      } else if (xUfHeader === null && /^(UF|UF\s*RA)$/.test(t)) {
        xUfHeader = it.x;
      } else if (xNascHeader === null && /(NASC|DT\.?\s*NASC|DATA\s*NASC)/.test(t)) {
        xNascHeader = it.x;
      } else if (xSitHeader === null && /SITUAC/.test(t)) {
        xSitHeader = it.x;
      } else if (/(MOVIM|DT\.?\s*MOV|DATA\s*MOV)/.test(t)) {
        if (xMovHeader === null || it.x < xMovHeader) xMovHeader = it.x;
        if (xMovHeaderRight === null || it.right > xMovHeaderRight) xMovHeaderRight = it.right;
      } else if (xDefHeader === null && /DEFIC/.test(t)) {
        xDefHeader = it.x;
      }
    }
    break;
  }

  // Calibração a partir das linhas reais de dados (imune a cabeçalhos centralizados!)
  const nrXs: number[] = [];
  const nrRights: number[] = [];
  const nomeLeftXs: number[] = [];
  const raXs: number[] = [];
  const raRights: number[] = [];
  const nascXs: number[] = [];
  const sitXs: number[] = [];
  const movXs: number[] = [];
  const movRights: number[] = [];
  const defXs: number[] = [];

  for (const linha of linhas) {
    if (headerY !== null && linha.y >= headerY - 2) continue;
    const texto = unirItensTextoPdf(linha.items);
    if (ehLinhaRodapeOuCabecalhoSed(texto)) continue;

    const itensExp = expandirItensFundidosLinhaSed(
      linha.items,
      Math.max(80, (xNrHeaderRight || base.xNrMaxRight) + 25),
      xNrHeaderRight ? xNrHeaderRight + 4 : base.xNomeMin
    );

    const raItem = itensExp.find((it) => it.x >= 110 && ehTokenRaPdf(it.str));
    const datasLinha = detectarDatasNaLinha(itensExp, 180);
    const sitItem = itensExp.find((it) => it.x >= 240 && ehTokenSituacaoPdf(it.str));

    if (!raItem && datasLinha.length === 0 && !sitItem) continue;

    if (raItem) {
      raXs.push(raItem.x);
      raRights.push(raItem.right);
    }
    if (datasLinha.length >= 1) {
      nascXs.push(datasLinha[0].x);
    }
    if (datasLinha.length >= 2) {
      movXs.push(datasLinha[1].x);
      movRights.push(datasLinha[1].right);
      const defItem = itensExp.find(
        (it) => it.x > datasLinha[1].right + 4 && /[A-Za-zÀ-ÿ]/.test(it.str)
      );
      if (defItem) defXs.push(defItem.x);
    }
    if (sitItem) {
      sitXs.push(sitItem.x);
    }

    const limiteEsq = Math.min(raItem ? raItem.x : 220, 120);
    const tokensEsq = itensExp.filter((it) => it.x < limiteEsq);
    const numsEsq = tokensEsq.filter((it) => ehTokenNrPdf(it.str) || ehTokenSeriePdf(it.str));
    let nrCand: PdfTextItem | undefined;
    if (numsEsq.length >= 2 && ehTokenNrPdf(numsEsq[1].str)) {
      nrCand = numsEsq[1];
    } else if (numsEsq.length === 1 && ehTokenNrPdf(numsEsq[0].str)) {
      nrCand = numsEsq[0];
    }
    if (nrCand) {
      nrXs.push(nrCand.x);
      nrRights.push(nrCand.right);
      const primeiroNome = itensExp.find(
        (it) =>
          it !== nrCand &&
          it.right > nrCand!.right + 1 &&
          it.x > nrCand!.x + 2 &&
          (!raItem || it.x < raItem.x - 1) &&
          /[A-Za-zÀ-ÿ]/.test(it.str)
      );
      if (primeiroNome) {
        nomeLeftXs.push(primeiroNome.x);
      }
    }
  }

  const minOrNull = (arr: number[]) => (arr.length ? Math.min(...arr) : null);
  const maxOrNull = (arr: number[]) => (arr.length ? Math.max(...arr) : null);

  const nrMinData = minOrNull(nrXs);
  const nrMaxRightData = maxOrNull(nrRights);
  const nomeMinData = minOrNull(nomeLeftXs);
  const raMinData = minOrNull(raXs);
  const raMaxRightData = maxOrNull(raRights);
  const nascMinData = minOrNull(nascXs);
  const sitMinData = minOrNull(sitXs);
  const movMinData = minOrNull(movXs);
  const movMaxRightData = maxOrNull(movRights);
  const defMinData = minOrNull(defXs);

  const xNrMin =
    nrMinData !== null
      ? Math.max(15, nrMinData - 6)
      : xNrHeader !== null
      ? Math.max(15, xNrHeader - 8)
      : base.xNrMin;

  const xNrMaxRight =
    nrMaxRightData !== null
      ? nrMaxRightData
      : xNrHeaderRight !== null
      ? xNrHeaderRight + 2
      : base.xNrMaxRight;

  // Nunca usar cegamente xNomeHeader (pois o título "Nome" costuma ficar centralizado na coluna!)
  const xNomeMin =
    nomeMinData !== null
      ? Math.max(xNrMaxRight + 1, nomeMinData - 4)
      : xNomeHeader !== null && xNomeHeader < xNrMaxRight + 20
      ? Math.max(xNrMaxRight + 1, xNomeHeader - 4)
      : Math.max(xNrMaxRight + 1.5, Math.min(base.xNomeMin, xNrMaxRight + 8));

  const xRaMin =
    raMinData !== null
      ? Math.max(xNomeMin + 30, raMinData - 4)
      : xRaHeader !== null
      ? Math.max(xNomeMin + 40, xRaHeader - 24)
      : base.xRaMin;

  const xDigMin =
    xDigHeader !== null
      ? Math.max(raMaxRightData !== null ? raMaxRightData + 1 : xRaMin + 40, xDigHeader - 8)
      : raMaxRightData !== null
      ? raMaxRightData + 2
      : xRaMin + 62;

  const xUfMin =
    xUfHeader !== null ? xUfHeader - 6 : xDigMin + 20;

  const xNascMin =
    nascMinData !== null
      ? nascMinData - 5
      : xNascHeader !== null
      ? xNascHeader - 6
      : xUfMin + 24;

  const xSitMin =
    sitMinData !== null
      ? sitMinData - 5
      : xSitHeader !== null
      ? xSitHeader - 6
      : xNascMin + 58;

  const xMovMin =
    movMinData !== null
      ? movMinData - 5
      : xMovHeader !== null
      ? xMovHeader - 6
      : xSitMin + 45;

  const movRightRef =
    movMaxRightData !== null
      ? movMaxRightData
      : xMovHeaderRight !== null
      ? xMovHeaderRight
      : xMovMin + 48;

  const xDefMin =
    defMinData !== null
      ? Math.max(movRightRef + 2, defMinData - 4)
      : xDefHeader !== null
      ? Math.max(movRightRef + 4, Math.min(xDefHeader - 14, (movRightRef + xDefHeader) / 2))
      : movRightRef + 10;

  return {
    xNrMin,
    xNrMaxRight,
    xNomeMin,
    xRaMin,
    xDigMin,
    xUfMin,
    xNascMin,
    xSitMin,
    xMovMin,
    xDefMin,
    headerY
  };
}

/**
 * Separa Nome, RA, Dígito, UF, Data de Nascimento e Situação mesmo quando o pdf.js
 * junta colunas adjacentes no mesmo item de texto ou desloca a coordenada X do RA.
 */
export function separarNomeERaEmbutido(params: {
  nomeBruto: string;
  raBruto?: string;
  digBruto?: string;
  ufBruto?: string;
  dataNascBruta?: string;
  situacaoBruta?: string;
}): SeparacaoNomeRaResultado {
  let nome = String(params.nomeBruto || '').replace(/\s+/g, ' ').trim();
  let raRaw = String(params.raBruto || '').replace(/\s+/g, ' ').trim();
  let digRa = String(params.digBruto || '').replace(/\s+/g, '').trim().toUpperCase();
  let ufRa = String(params.ufBruto || '').replace(/\s+/g, '').trim().toUpperCase();
  let dataNascimento = String(params.dataNascBruta || '').replace(/\s+/g, '').trim();
  let situacao = String(params.situacaoBruta || '').replace(/\s+/g, '').trim().toUpperCase();

  // 1. Sanitizar digRa e ufRa antes da extração (impede que UF como "SP" em digBruto bloqueie o dígito real)
  if (digRa) {
    digRa = digRa.replace(/^[-–/\s]+/, '');
    if (UFS_BR.has(digRa)) {
      if (!ufRa) ufRa = digRa;
      digRa = '';
    } else if (!/^[0-9X]$/i.test(digRa)) {
      const mDigUf = digRa.match(/^([0-9X])([A-Z]{2})$/i);
      if (mDigUf && UFS_BR.has(mDigUf[2].toUpperCase())) {
        digRa = mDigUf[1].toUpperCase();
        if (!ufRa) ufRa = mDigUf[2].toUpperCase();
      } else if (/^\d{7,14}$/.test(digRa.replace(/\D+/g, '')) && !raRaw) {
        raRaw = digRa;
        digRa = '';
      } else {
        const apenasDigValido = digRa.replace(/[^0-9X]/gi, '');
        digRa = apenasDigValido.length === 1 ? apenasDigValido.toUpperCase() : '';
      }
    }
  }
  if (ufRa && !UFS_BR.has(ufRa)) {
    const mDigComUf = ufRa.match(/^([0-9X])([A-Z]{2})$/i);
    if (mDigComUf && UFS_BR.has(mDigComUf[2].toUpperCase())) {
      if (!digRa) digRa = mDigComUf[1].toUpperCase();
      ufRa = mDigComUf[2].toUpperCase();
    } else if (/^[0-9X]$/i.test(ufRa)) {
      if (!digRa) digRa = ufRa.toUpperCase();
      ufRa = '';
    }
  }

  // 2. Se raRaw contiver dígito ou UF colados (ex: "000100000001-8 SP" ou "000100000001 8")
  if (raRaw) {
    const mRaFull = raRaw.match(
      /(?:R\.?A\.?\s*:?\s*)?(0*[\d.]{7,18})(?:\s*[-–/]\s*([0-9X])|\s+([0-9X]))?(?:\s+([A-Z]{2}))?/i
    );
    if (mRaFull) {
      raRaw = mRaFull[1];
      if (!digRa && (mRaFull[2] || mRaFull[3])) {
        digRa = (mRaFull[2] || mRaFull[3]).toUpperCase();
      }
      if (!ufRa && mRaFull[4] && UFS_BR.has(mRaFull[4].toUpperCase())) {
        ufRa = mRaFull[4].toUpperCase();
      }
    }
  }

  // 3. Procurar RA dentro do texto do nome (ex: "JOAO DA SILVA 000100000001 8 SP" ou "JOAO 100000001-8")
  const regexRaNoNome =
    /(?:^|\s)(?:R\.?A\.?\s*:?\s*)?(0*\d{3}\.?\d{3}\.?\d{1,6}|0*\d{7,14})(?:\s*[-–/]\s*([0-9X])|\s+([0-9X])(?=\s|$))?(?:\s+([A-Z]{2})(?=\s|$))?/i;
  const matchNomeRa = nome.match(regexRaNoNome);
  if (matchNomeRa && matchNomeRa.index !== undefined) {
    const candRa = matchNomeRa[1];
    const candDig = (matchNomeRa[2] || matchNomeRa[3] || '').toUpperCase();
    const candUf = (matchNomeRa[4] || '').toUpperCase();

    if (!raRaw) raRaw = candRa;
    if (!digRa && candDig) digRa = candDig;
    if (!ufRa && candUf && UFS_BR.has(candUf)) ufRa = candUf;

    const antes = nome.slice(0, matchNomeRa.index).replace(/[-–:\s]+$/, '').trim();
    let depois = nome.slice(matchNomeRa.index + matchNomeRa[0].length).trim();

    if (depois) {
      const mNasc = depois.match(/^(\d{2}\/\d{2}\/\d{4})(?=\s|$)/);
      if (mNasc) {
        if (!dataNascimento) dataNascimento = mNasc[1];
        depois = depois.slice(mNasc[0].length).trim();
      }
      const mSit = depois.match(
        /^(ATIVO|BXTR|TRAN|TRANSF|NCOM|NC|REMA|CEDE|DESI|ABAN|OBIT|OBITO|CONC|PROM|RETI|RECL)\b/i
      );
      if (mSit) {
        if (!situacao) situacao = mSit[1].toUpperCase();
        depois = depois.slice(mSit[0].length).trim();
      }
    }

    const depoisNorm = removerAcentos(depois).toUpperCase().replace(/[^A-Z]/g, '');
    const depoisLimpo =
      depois &&
      !/\d{2}\/\d{2}\/\d{2,4}/.test(depois) &&
      !/^\d+$/.test(depois) &&
      !UFS_BR.has(depois.toUpperCase()) &&
      !SITUACOES_SED_CONHECIDAS.has(depoisNorm)
        ? depois
        : '';

    nome = [antes, depoisLimpo].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  }

  const apenasDigitosRa = raRaw.replace(/\D+/g, '');
  const raLimpo = apenasDigitosRa ? apenasDigitosRa.replace(/^0+/, '') : '';
  const digFinal = digRa.replace(/[^0-9X]/gi, '').slice(0, 1).toUpperCase();
  const raFormatado = raLimpo ? (digFinal ? `${raLimpo}-${digFinal}` : raLimpo) : '';

  return {
    nome,
    raRaw: apenasDigitosRa || raRaw,
    raLimpo,
    digRa: digFinal,
    ufRa: UFS_BR.has(ufRa) ? ufRa : '',
    raFormatado,
    dataNascimento,
    situacao
  };
}

function ehLinhaRodapeOuCabecalhoSed(texto: string): boolean {
  const t = removerAcentos(texto).toUpperCase().trim();
  if (!t) return true;
  if (/^(PAGINA|PAGE)\s+\d+/i.test(t)) return true;
  if (/https?:\/\//i.test(t)) return true;
  if (
    /^(GOVERNO\s+DO\s+ESTADO|SECRETARIA\s+DA\s+EDUCACAO|SISTEMA\s+ESCOLAR|IMPRESSO\s+EM|EMITIDO\s+EM|RELATORIO\s+DE|ALUNOS\s+POR\s+CLASSE)/i.test(
      t
    )
  ) {
    return true;
  }
  if (
    /^(ANO\s+LETIVO:|ESCOLA:|DIRETORIA:|MUNICIPIO:|TURMA:|TIPO\s+ENSINO:|NR\.\s*CLASSE:|HABILITACAO:|SALA:)/i.test(
      t
    )
  ) {
    return true;
  }
  if (/^(ATIVOS:|TRANSFERIDOS:|ABANDONOS:|CADASTRADOS:|NCOM\.:|OUTROS:|TOTAL\s+DE)/i.test(t)) {
    return true;
  }
  if (/^SERIE\s+N[R°ºO]?\s+NOME/i.test(t)) return true;
  if (/^NOME(\s+DO\s+ALUNO)?\s+R\.?A\.?/i.test(t)) return true;
  // 2ª linha típica do cabeçalho SED (ex.: "RA RA Nascimento Movimentação")
  if (/\bNASCIMENTO\b/.test(t) && /\bMOVIMENTACAO\b/.test(t) && !/\d{2}\/\d{2}\/\d{4}/.test(t)) {
    return true;
  }
  if (/\bDIG\.?\s*RA\b/.test(t) && /\bSITUACAO\b/.test(t)) return true;
  return false;
}

interface LinhaAncoraSed {
  kind: 'ANCHOR';
  y: number;
  aluno: AlunoRelatorioSed;
}

interface LinhaContinuacaoSed {
  kind: 'CONTINUATION';
  y: number;
  nomeExtra: string;
  defExtra: string;
  raExtra: { raRaw: string; raLimpo: string; digRa: string; ufRa: string };
  dataExtra: string;
  sitExtra: string;
}

type LinhaClassificadaSed = LinhaAncoraSed | LinhaContinuacaoSed;

type ColunaSedId = 'SERIE' | 'NR' | 'NOME' | 'RA' | 'DIG' | 'UF' | 'NASC' | 'SIT' | 'MOV' | 'DEF';

/**
 * Classifica um item do pdf.js pelo intervalo [x, right] (sobreposição com cada faixa de coluna),
 * nunca olhando apenas o X inicial.
 */
function classificarColunaPorIntervalo(
  item: PdfTextItem,
  faixas: Array<{ id: ColunaSedId; start: number; end: number }>
): ColunaSedId {
  const itemStart = item.x;
  const itemEnd = Math.max(item.right, item.x + 0.5);
  const centro = (itemStart + itemEnd) / 2;

  let melhorId: ColunaSedId = faixas[0].id;
  let melhorOverlap = -1;

  for (const f of faixas) {
    const overlap = calcularSobreposicaoIntervalo(itemStart, itemEnd, f.start, f.end);
    if (overlap > melhorOverlap) {
      melhorOverlap = overlap;
      melhorId = f.id;
    }
  }

  if (melhorOverlap > 0) {
    return melhorId;
  }

  for (const f of faixas) {
    if (centro >= f.start && centro < f.end) {
      return f.id;
    }
  }

  return centro < faixas[0].start ? faixas[0].id : faixas[faixas.length - 1].id;
}

/**
 * Analisa uma página já agrupada em linhas visuais e retorna os alunos extraídos com fidelidade.
 * Exportada para permitir testes unitários determinísticos com itens sintéticos do pdf.js.
 */
export function extrairAlunosDeLinhasPaginaSed(
  linhas: PdfTextLine[],
  col: LimitesColunasSed,
  options?: { debug?: boolean }
): AlunoRelatorioSed[] {
  const debug = options?.debug;
  const classificadas: LinhaClassificadaSed[] = [];

  for (const linha of linhas) {
    if (col.headerY !== null && linha.y >= col.headerY - 2) continue;
    const textoOriginal = unirItensTextoPdf(linha.items);
    if (ehLinhaRodapeOuCabecalhoSed(textoOriginal)) {
      continue;
    }

    // Expandir itens fundidos (Série+Nº+Nome, Nº+Nome, Série+Nº) preservando geometria [x, right]
    const items = expandirItensFundidosLinhaSed(
      linha.items,
      Math.min(col.xRaMin - 10, Math.max(col.xNomeMin + 16, col.xNrMaxRight + 20)),
      col.xNomeMin
    );
    const fullLineStr = unirItensTextoPdf(items);

    // 1) Localizar marcadores de conteúdo na linha (RA, datas completas/fragmentadas, situação)
    const raItem = items.find(
      (i) => i.right > col.xNomeMin + 20 && i.x >= Math.max(col.xNomeMin + 15, col.xRaMin - 24) && ehTokenRaPdf(i.str)
    );
    const datasLinha = detectarDatasNaLinha(items, Math.max(150, col.xRaMin));
    const itensDeData = new Set<PdfTextItem>();
    for (const d of datasLinha) {
      for (const di of d.items) itensDeData.add(di);
    }
    const sitItem = items.find(
      (i) =>
        !itensDeData.has(i) &&
        i.right > col.xNascMin &&
        i.x >= col.xNascMin - 6 &&
        i.x < col.xDefMin - 10 &&
        ehTokenSituacaoPdf(i.str)
    );

    // 2) Identificar Série e Nº no lado esquerdo pelo intervalo [x, right]
    const limiteEsqBusca = Math.min(col.xRaMin - 10, Math.max(col.xNomeMin + 14, col.xNrMaxRight + 16));
    const candidatosEsq = items.filter((i) => i.x < limiteEsqBusca);

    let serieItem: PdfTextItem | undefined;
    let nrItem: PdfTextItem | undefined;
    let serieStr = '';
    let nrStr = '';
    let usouFallbackTextual: 'NONE' | 'SERIE_NR' | 'NR_ONLY' = 'NONE';

    const candNr = candidatosEsq.filter((i) => {
      if (!ehTokenNrPdf(i.str)) return false;
      const overlapNr = calcularSobreposicaoIntervalo(
        i.x,
        i.right,
        Math.max(0, col.xNrMin - 6),
        col.xNrMaxRight + 10
      );
      return overlapNr > 0 || (i.x >= col.xNrMin - 6 && i.x <= col.xNrMaxRight + 10);
    });
    const candSerie = candidatosEsq.filter(
      (i) => i.x < col.xNrMin + 8 && ehTokenSeriePdf(i.str)
    );

    if (candSerie.length > 0 && candNr.length > 0) {
      serieItem = candSerie[0];
      nrItem =
        candNr.find((c) => c !== serieItem && c.x >= serieItem!.x) ||
        candNr[candNr.length - 1];
      if (nrItem === serieItem) {
        serieItem = undefined;
      }
    } else if (candNr.length >= 2) {
      serieItem = candNr[0];
      nrItem = candNr[1];
    } else if (candNr.length === 1 && (raItem || datasLinha.length > 0 || sitItem)) {
      // Suporta Educação Infantil / AEE / EJA onde a coluna Série pode ser vazia ou não numérica
      nrItem = candNr[0];
      const possivelSerie = candidatosEsq.find((i) => i !== nrItem && i.x < nrItem!.x);
      if (possivelSerie && ehTokenSeriePdf(possivelSerie.str)) {
        serieItem = possivelSerie;
      }
    }

    if (nrItem) {
      nrStr = nrItem.str.trim();
      serieStr = serieItem ? serieItem.str.trim() : '';
    } else {
      // Fallback textual cobrindo TANTO "Série + Nº + Nome" QUANTO "Nº + Nome" (sem Série)
      const firstLeft = items[0];
      const temMarcadorAluno = Boolean(
        raItem || datasLinha.length > 0 || sitItem || /\b0*\d{7,14}\b/.test(fullLineStr)
      );
      if (firstLeft && firstLeft.x < col.xNomeMin + 20 && temMarcadorAluno) {
        const mSerieNrNome = fullLineStr.match(/^(\d{1,2}[º°ª]?)\s+(\d{1,3})\s+([A-ZÀ-ÿ])/);
        if (mSerieNrNome) {
          serieStr = mSerieNrNome[1];
          nrStr = mSerieNrNome[2];
          usouFallbackTextual = 'SERIE_NR';
        } else {
          const mNrNome = fullLineStr.match(/^(\d{1,3})\s+([A-ZÀ-ÿ]{2,})/);
          if (mNrNome) {
            nrStr = mNrNome[1];
            usouFallbackTextual = 'NR_ONLY';
          }
        }
      }
    }

    const ehLinhaAncora = Boolean(
      nrStr && (serieStr || raItem || datasLinha.length > 0 || sitItem)
    );

    if (ehLinhaAncora) {
      const xNrDireita = nrItem ? nrItem.right : col.xNrMaxRight;
      const xFimNome = raItem
        ? raItem.x
        : datasLinha.length > 0
        ? Math.min(col.xRaMin, datasLinha[0].x)
        : col.xRaMin;

      const xMovFim = datasLinha[1]
        ? datasLinha[1].right + 2
        : col.xDefMin;
      const xDefStart = datasLinha[1]
        ? Math.min(col.xDefMin, Math.max(datasLinha[1].right + 4, (datasLinha[1].right + col.xDefMin) / 2))
        : col.xDefMin;

      const faixasAncora: Array<{ id: ColunaSedId; start: number; end: number }> = [
        { id: 'SERIE', start: 0, end: col.xNrMin },
        { id: 'NR', start: col.xNrMin, end: Math.max(xNrDireita + 1, col.xNrMin + 4) },
        { id: 'NOME', start: Math.max(xNrDireita + 1, col.xNrMin + 4), end: Math.max(xFimNome, xNrDireita + 20) },
        { id: 'RA', start: Math.max(xFimNome, xNrDireita + 20), end: col.xDigMin },
        { id: 'DIG', start: col.xDigMin, end: col.xUfMin },
        { id: 'UF', start: col.xUfMin, end: col.xNascMin },
        { id: 'NASC', start: col.xNascMin, end: col.xSitMin },
        { id: 'SIT', start: col.xSitMin, end: col.xMovMin },
        { id: 'MOV', start: col.xMovMin, end: Math.max(xDefStart, xMovFim) },
        { id: 'DEF', start: Math.max(xDefStart, xMovFim), end: Number.POSITIVE_INFINITY }
      ];

      const itemsDados = items.filter((i) => i !== serieItem && i !== nrItem);
      const nomeItems: PdfTextItem[] = [];
      const raItemsCol: PdfTextItem[] = [];
      const digItems: PdfTextItem[] = [];
      const ufItems: PdfTextItem[] = [];
      const nascItemsCol: PdfTextItem[] = [];
      const sitItemsCol: PdfTextItem[] = [];
      const movItemsCol: PdfTextItem[] = [];
      const defItems: PdfTextItem[] = [];

      for (const it of itemsDados) {
        if (it === raItem) {
          raItemsCol.push(it);
          continue;
        }
        if (itensDeData.has(it)) {
          continue;
        }
        if (it === sitItem) {
          sitItemsCol.push(it);
          continue;
        }

        const temLetras = /[A-Za-zÀ-ÿ]/.test(it.str);
        const sTrim = it.str.trim();
        const sUp = sTrim.toUpperCase();

        // Classificação geométrica por intervalo [x, right]
        const colId = classificarColunaPorIntervalo(it, faixasAncora);

        // Proteções semânticas + preservação de texto na zona do nome:
        // 1) Item à direita de nrItem e à esquerda do RA real com texto alfabético pertence ao NOME
        if (
          temLetras &&
          it.right > xNrDireita + 1 &&
          (!raItem || it.x < raItem.x - 0.5) &&
          (colId === 'NR' || colId === 'SERIE' || colId === 'NOME')
        ) {
          nomeItems.push(it);
          continue;
        }

        // 2) Nome muito longo encostando/invadindo a coluna do RA (com ou sem RA na linha)
        if (
          colId === 'RA' &&
          temLetras &&
          !ehTokenRaPdf(sTrim) &&
          !UFS_BR.has(sUp) &&
          !/^[0-9X]$/i.test(sTrim) &&
          (!raItem || it.x < raItem.x)
        ) {
          nomeItems.push(it);
          continue;
        }

        // 3) Quando não há RA na linha e texto alfabético ultrapassa xRaMin até antes de UF/Nasc
        if (
          !raItem &&
          (colId === 'DIG' || colId === 'UF') &&
          temLetras &&
          sTrim.length >= 2 &&
          !UFS_BR.has(sUp) &&
          !ehTokenSituacaoPdf(sTrim) &&
          it.x < col.xUfMin
        ) {
          nomeItems.push(it);
          continue;
        }

        switch (colId) {
          case 'NOME':
            nomeItems.push(it);
            break;
          case 'RA':
            raItemsCol.push(it);
            break;
          case 'DIG':
            if (ehTokenRaPdf(sTrim)) {
              raItemsCol.push(it);
            } else if (UFS_BR.has(sUp)) {
              ufItems.push(it);
            } else {
              digItems.push(it);
            }
            break;
          case 'UF':
            if (/^[0-9X]$/i.test(sTrim) && digItems.length === 0) {
              digItems.push(it);
            } else {
              ufItems.push(it);
            }
            break;
          case 'NASC':
            nascItemsCol.push(it);
            break;
          case 'SIT':
            sitItemsCol.push(it);
            break;
          case 'MOV':
            // Nunca deixar texto alfabético de Deficiência cair dentro de Data Movimentação
            if (temLetras && !ehTokenDataPdf(sTrim) && !ehTokenSituacaoPdf(sTrim) && it.right > xDefStart - 6) {
              defItems.push(it);
            } else {
              movItemsCol.push(it);
            }
            break;
          case 'DEF':
            defItems.push(it);
            break;
          default:
            // Nunca descartar texto alfabético da zona do nome sem log sob DEBUG_SED_EXTRACTION
            if (temLetras && it.x < col.xNascMin) {
              logDebugSed(
                'Item alfabético na zona esquerda não alocado em coluna esperada (preservado no nome se à esquerda do RA)',
                {
                  y: linha.y,
                  x: it.x,
                  right: it.right,
                  colId,
                  len: sTrim.length
                },
                debug
              );
              if (!raItem || it.x < raItem.x) {
                nomeItems.push(it);
              }
            }
            break;
        }
      }

      let nomeBrutoCol = unirItensTextoPdf(nomeItems);
      if (usouFallbackTextual === 'SERIE_NR') {
        nomeBrutoCol = nomeBrutoCol.replace(/^\d{1,2}[º°ª]?\s+\d{1,3}\s+/, '').trim();
      } else if (usouFallbackTextual === 'NR_ONLY') {
        nomeBrutoCol = nomeBrutoCol.replace(/^\d{1,3}\s+/, '').trim();
      }

      let raRaw = raItem ? raItem.str.trim() : unirItensTextoPdf(raItemsCol);
      let digRa = unirItensTextoPdf(digItems).toUpperCase();
      let ufRa = unirItensTextoPdf(ufItems).toUpperCase();

      // Proteção semântica: se o dígito verificador (0-9 ou X) cair na borda da coluna UF
      if (!digRa && ufRa) {
        const mDigNaUf = ufRa.match(/^([0-9X])\s+([A-Z]{2})$/i);
        if (mDigNaUf && UFS_BR.has(mDigNaUf[2].toUpperCase())) {
          digRa = mDigNaUf[1].toUpperCase();
          ufRa = mDigNaUf[2].toUpperCase();
        } else if (/^[0-9X]$/i.test(ufRa.trim())) {
          digRa = ufRa.trim().toUpperCase();
          ufRa = '';
        }
      }

      let dataNascimento = datasLinha[0]
        ? datasLinha[0].text
        : nascItemsCol.map((i) => i.str).join('').trim();

      let situacao = sitItem
        ? sitItem.str.trim().toUpperCase()
        : sitItemsCol.map((i) => i.str).join('').trim().toUpperCase();

      let dataMovimentacao = datasLinha[1]
        ? datasLinha[1].text
        : movItemsCol.map((i) => i.str).join('').trim();

      // Camada à prova de falhas por conteúdo (garante RA separado do Nome)
      const separado = separarNomeERaEmbutido({
        nomeBruto: nomeBrutoCol,
        raBruto: raRaw,
        digBruto: digRa,
        ufBruto: ufRa,
        dataNascBruta: dataNascimento,
        situacaoBruta: situacao
      });
      let nomeCompleto = separado.nome;
      raRaw = separado.raRaw;
      let raLimpo = separado.raLimpo;
      digRa = separado.digRa;
      ufRa = separado.ufRa;
      let raFormatado = separado.raFormatado;
      if (!dataNascimento && separado.dataNascimento) dataNascimento = separado.dataNascimento;
      if (!situacao && separado.situacao) situacao = separado.situacao;

      if (!raLimpo) {
        const semPrefixo = fullLineStr
          .replace(/^\d{1,2}[º°ª]?\s+\d{1,3}\s+/, '')
          .replace(/^\d{1,3}\s+/, '');
        const separadoLinha = separarNomeERaEmbutido({
          nomeBruto: semPrefixo,
          digBruto: digRa,
          ufBruto: ufRa
        });
        if (separadoLinha.raLimpo) {
          raRaw = separadoLinha.raRaw;
          raLimpo = separadoLinha.raLimpo;
          if (!digRa) digRa = separadoLinha.digRa;
          if (!ufRa) ufRa = separadoLinha.ufRa;
          raFormatado = digRa ? `${raLimpo}-${digRa}` : raLimpo;
          nomeCompleto =
            separarNomeERaEmbutido({
              nomeBruto: nomeCompleto,
              raBruto: raRaw,
              digBruto: digRa,
              ufBruto: ufRa
            }).nome || separadoLinha.nome;
        }
      }

      // Fallback de datas e situação pela linha completa
      const datasNaLinhaRegex = fullLineStr.match(/\b\d{2}\/\d{2}\/\d{4}\b/g) || [];
      if (!/^\d{2}\/\d{2}\/\d{4}$/.test(dataNascimento) && datasNaLinhaRegex.length >= 1) {
        dataNascimento = datasNaLinhaRegex[0];
      }
      if (!/^\d{2}\/\d{2}\/\d{4}$/.test(dataMovimentacao) && datasNaLinhaRegex.length >= 2) {
        dataMovimentacao = datasNaLinhaRegex[1];
      }
      if (!situacao || !ehTokenSituacaoPdf(situacao)) {
        const tokensUpper = removerAcentos(fullLineStr)
          .toUpperCase()
          .split(/\s+/)
          .map((t) => t.replace(/[^A-Z]/g, ''));
        const sitEncontrada = tokensUpper.find((t) => SITUACOES_SED_CONHECIDAS.has(t));
        if (sitEncontrada) situacao = sitEncontrada;
      }

      const situacaoNormalizada = normalizarSituacaoEscolar(situacao);

      classificadas.push({
        kind: 'ANCHOR',
        y: linha.y,
        aluno: {
          serie: serieStr,
          nr: Number(nrStr),
          nome: nomeCompleto,
          nomeNormalizado: normalizarNomeAluno(nomeCompleto),
          ra: raRaw,
          raLimpo,
          digRa,
          raFormatado,
          ufRa,
          dataNascimento,
          situacao,
          situacaoNormalizada,
          dataMovimentacao,
          dataMovimentacaoCurta:
            situacaoNormalizada === 'ATIVO' ? '' : extrairDiaMesCurto(dataMovimentacao),
          deficiencia: unirItensTextoPdf(defItems)
        }
      });
    } else {
      // Linha de continuação (2ª/3ª linha de nome longo, deficiência longa ou linha deslocada em Y)
      // Classifica cada item pelo intervalo [x, right] em vez de só X inicial
      const xContNomeStart = Math.max(col.xNrMaxRight + 0.5, col.xNrMin + 4);
      const xContNomeEnd = Math.max(col.xRaMin + 14, col.xDigMin - 4);
      const xContDefStart = col.xDefMin - 8;

      const nomeExtraItems: PdfTextItem[] = [];
      const defExtraItems: PdfTextItem[] = [];

      for (const it of items) {
        if (itensDeData.has(it) || it === sitItem || it === raItem) continue;
        const sTrim = it.str.trim();
        const temLetras = /[A-Za-zÀ-ÿ]/.test(sTrim);

        const ovNome = calcularSobreposicaoIntervalo(it.x, it.right, xContNomeStart, xContNomeEnd);
        const ovDef = calcularSobreposicaoIntervalo(it.x, it.right, xContDefStart, Number.POSITIVE_INFINITY);

        if (ovDef > 0 && ovDef >= ovNome) {
          defExtraItems.push(it);
        } else if (
          ovNome > 0 &&
          !ehTokenDataPdf(sTrim) &&
          !ehTokenSituacaoPdf(sTrim) &&
          !/^\d+$/.test(sTrim) &&
          !(UFS_BR.has(sTrim.toUpperCase()) && it.x >= col.xUfMin - 4)
        ) {
          nomeExtraItems.push(it);
        } else if (temLetras && it.x < col.xNascMin) {
          logDebugSed(
            'Texto alfabético ignorado em linha de continuação (fora da faixa do nome)',
            {
              y: linha.y,
              x: it.x,
              right: it.right,
              xContNomeStart,
              xContNomeEnd,
              len: sTrim.length
            },
            debug
          );
        }
      }

      const nomeExtraBruto = unirItensTextoPdf(nomeExtraItems);
      const defExtra = unirItensTextoPdf(defExtraItems);

      const checkCont = separarNomeERaEmbutido({
        nomeBruto: nomeExtraBruto,
        raBruto: raItem ? raItem.str : ''
      });
      const nomeLimpo =
        checkCont.nome &&
        !/\d{2}\/\d{2}\/\d{4}/.test(checkCont.nome) &&
        !/^\d+$/.test(checkCont.nome) &&
        !UFS_BR.has(checkCont.nome.toUpperCase()) &&
        !ehTokenSituacaoPdf(checkCont.nome)
          ? checkCont.nome
          : '';

      if (nomeExtraBruto && !nomeLimpo) {
        logDebugSed(
          'Texto alfabético descartado na sanitização de linha de continuação',
          { y: linha.y, len: nomeExtraBruto.length },
          debug
        );
      }

      if (nomeLimpo || defExtra || checkCont.raLimpo || datasLinha.length > 0 || sitItem) {
        classificadas.push({
          kind: 'CONTINUATION',
          y: linha.y,
          nomeExtra: nomeLimpo,
          defExtra,
          raExtra: {
            raRaw: checkCont.raRaw,
            raLimpo: checkCont.raLimpo,
            digRa: checkCont.digRa,
            ufRa: checkCont.ufRa
          },
          dataExtra: datasLinha[0] ? datasLinha[0].text : '',
          sitExtra: sitItem ? sitItem.str.trim().toUpperCase() : ''
        });
      }
    }
  }

  // 2ª passagem: vincular cada linha de continuação ao aluno correto sem roubar o início do próximo
  // nem perder texto. Acumula PREPENDs em ordem visual (topo -> base) antes de aplicar.
  const alunosPagina: AlunoRelatorioSed[] = [];
  const prependsPorAncora = new Map<LinhaAncoraSed, LinhaContinuacaoSed[]>();

  const anexarContinuacao = (
    alvo: AlunoRelatorioSed,
    cont: LinhaContinuacaoSed,
    posicao: 'PREPEND' | 'APPEND'
  ) => {
    if (cont.raExtra.raLimpo && !alvo.raLimpo) {
      alvo.ra = cont.raExtra.raRaw;
      alvo.raLimpo = cont.raExtra.raLimpo;
      if (!alvo.digRa) alvo.digRa = cont.raExtra.digRa;
      if (!alvo.ufRa) alvo.ufRa = cont.raExtra.ufRa;
      alvo.raFormatado = alvo.digRa ? `${alvo.raLimpo}-${alvo.digRa}` : alvo.raLimpo;
    }
    if (cont.dataExtra && !alvo.dataNascimento) {
      alvo.dataNascimento = cont.dataExtra;
    }
    if (cont.sitExtra && !alvo.situacao) {
      alvo.situacao = cont.sitExtra;
      alvo.situacaoNormalizada = normalizarSituacaoEscolar(cont.sitExtra);
    }
    if (cont.nomeExtra) {
      alvo.nome =
        posicao === 'PREPEND'
          ? `${cont.nomeExtra} ${alvo.nome}`.replace(/\s+/g, ' ').trim()
          : `${alvo.nome} ${cont.nomeExtra}`.replace(/\s+/g, ' ').trim();
      alvo.nomeNormalizado = normalizarNomeAluno(alvo.nome);
    }
    if (cont.defExtra) {
      alvo.deficiencia =
        posicao === 'PREPEND'
          ? `${cont.defExtra} ${alvo.deficiencia}`.replace(/\s+/g, ' ').trim()
          : `${alvo.deficiencia} ${cont.defExtra}`.replace(/\s+/g, ' ').trim();
    }
  };

  const agendarPrepend = (ancora: LinhaAncoraSed, cont: LinhaContinuacaoSed) => {
    const lista = prependsPorAncora.get(ancora) || [];
    lista.push(cont);
    prependsPorAncora.set(ancora, lista);
  };

  let ultimoYAnexadoAoAnterior = Infinity;

  for (let i = 0; i < classificadas.length; i++) {
    const entry = classificadas[i];
    if (entry.kind === 'ANCHOR') {
      // Aplicar eventuais PREPENDs acumulados em ordem visual (de baixo para cima no PREPEND = ordem original)
      const prepends = prependsPorAncora.get(entry);
      if (prepends && prepends.length) {
        for (let k = prepends.length - 1; k >= 0; k--) {
          anexarContinuacao(entry.aluno, prepends[k], 'PREPEND');
        }
      }
      alunosPagina.push(entry.aluno);
      ultimoYAnexadoAoAnterior = entry.y;
      continue;
    }

    let prevAnchor: LinhaAncoraSed | null = null;
    for (let p = i - 1; p >= 0; p--) {
      if (classificadas[p].kind === 'ANCHOR') {
        prevAnchor = classificadas[p] as LinhaAncoraSed;
        break;
      }
    }
    let nextAnchor: LinhaAncoraSed | null = null;
    for (let n = i + 1; n < classificadas.length; n++) {
      if (classificadas[n].kind === 'ANCHOR') {
        nextAnchor = classificadas[n] as LinhaAncoraSed;
        break;
      }
    }

    const refPrevY = prevAnchor ? Math.min(prevAnchor.y, ultimoYAnexadoAoAnterior) : Infinity;
    const dyPrev = prevAnchor ? refPrevY - entry.y : Infinity;
    const dyNext = nextAnchor ? entry.y - nextAnchor.y : Infinity;

    if (!prevAnchor && nextAnchor) {
      if (dyNext <= 26) {
        agendarPrepend(nextAnchor, entry);
      } else if (entry.nomeExtra) {
        logDebugSed(
          'Linha de continuação acima da 1ª âncora distante demais para anexar',
          { y: entry.y, dyNext },
          debug
        );
      }
    } else if (prevAnchor && nextAnchor) {
      const prevTokens = prevAnchor.aluno.nome.trim().split(/\s+/).filter(Boolean);
      const nextTokens = nextAnchor.aluno.nome.trim().split(/\s+/).filter(Boolean);
      const prevJaTemNome = prevTokens.length > 0;
      const nextSemNome = nextTokens.length === 0 && Boolean(entry.nomeExtra);
      const nextSoUmToken = nextTokens.length === 1 && Boolean(entry.nomeExtra);

      // Nunca anexar ao anterior quando a continuação puder ser o início do nome do próximo aluno:
      // 1) Próximo aluno veio sem nome na linha âncora e continuação está próxima
      // 2) Continuação está geometricamente mais próxima da próxima âncora
      // 3) Zona quase equidistante mas o próximo aluno só tem 1 palavra (ex.: sobrenome isolado) enquanto o anterior já tem nome completo
      const proximoVazioPerto = nextSemNome && dyNext <= 24 && dyNext <= dyPrev + 2.5;
      const maisPertoDoProximo = dyNext < dyPrev - 0.8 && dyNext <= 16;
      const equidistanteProximoIncompleto =
        Math.abs(dyNext - dyPrev) <= 2.0 &&
        dyNext <= 14 &&
        (nextSemNome || nextSoUmToken) &&
        prevJaTemNome;

      if (proximoVazioPerto || maisPertoDoProximo || equidistanteProximoIncompleto) {
        agendarPrepend(nextAnchor, entry);
      } else if (dyPrev <= 30) {
        anexarContinuacao(prevAnchor.aluno, entry, 'APPEND');
        ultimoYAnexadoAoAnterior = entry.y;
      } else if (dyNext <= 26) {
        // Em dúvida de distância, não perder texto
        agendarPrepend(nextAnchor, entry);
      } else if (entry.nomeExtra) {
        logDebugSed(
          'Linha de continuação fora da tolerância vertical entre duas âncoras',
          { y: entry.y, dyPrev, dyNext },
          debug
        );
      }
    } else if (prevAnchor) {
      if (dyPrev <= 30) {
        anexarContinuacao(prevAnchor.aluno, entry, 'APPEND');
        ultimoYAnexadoAoAnterior = entry.y;
      } else if (entry.nomeExtra) {
        logDebugSed(
          'Linha de continuação abaixo da última âncora distante demais para anexar',
          { y: entry.y, dyPrev },
          debug
        );
      }
    }
  }

  return alunosPagina;
}

/**
 * Extrai turmas e alunos diretamente a partir dos arrays de itens brutos do pdf.js por página.
 * Permite testes unitários e validação offline idênticos ao fluxo do navegador.
 */
export function extrairRelatorioSedDePaginasItens(
  paginas: Array<{ pageNumber?: number; items: any[] }>,
  options?: { debug?: boolean }
): {
  turmas: TurmaRelatorioSed[];
  dataGeracaoRelatorio: string;
  escolaNome: string;
  anoLetivo: string;
  totalAlunosSed: number;
} {
  const mapaTurmas = new Map<string, TurmaRelatorioSed>();
  let dataGeracaoGlobal = '';
  let escolaGlobal = '';
  let anoLetivoGlobal = '';
  let ultimaChaveTurma = '';
  let ultimaColunaDetectada: LimitesColunasSed | undefined;

  for (let idx = 0; idx < paginas.length; idx++) {
    const p = paginas[idx].pageNumber || idx + 1;
    const rawItems = paginas[idx].items || [];

    const linhas = agruparItensPorLinhaPdf(rawItems, 2.8);
    const col = detectarECalibrarColunasTabelaSed(linhas, ultimaColunaDetectada);
    ultimaColunaDetectada = col;

    // Concatenar texto do cabeçalho da página (acima da linha de cabeçalho da tabela, ou topo da página)
    const headerLines: string[] = [];
    for (const linha of linhas) {
      if (col.headerY !== null && linha.y < col.headerY - 2) break;
      if (col.headerY === null && headerLines.length >= 12) break;
      headerLines.push(unirItensTextoPdf(linha.items));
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
    const mTurma = headerText.match(/Turma:\s*(.+?)(?:\n|Ativos:|$)/i);

    const nrClasse = mNrClasse ? mNrClasse[1].trim() : '';
    const turmaSed = mTurma ? mTurma[1].replace(/\s+/g, ' ').trim() : '';
    const turmaCodigo = turmaSed ? extrairCodigoCanonicoTurma(turmaSed) : '';

    const mTipoEnsino = headerText.match(/Tipo\s+Ensino:\s*(.+?)(?:\s+Habilita|\s+Sala:|\n|$)/i);
    const tipoEnsino = mTipoEnsino ? mTipoEnsino[1].trim() : '';

    const mSala = headerText.match(/Sala:\s*([0-9A-Za-z]+)/i);
    const sala = mSala ? mSala[1].trim() : '';

    const mAtivos = headerText.match(/Ativos:\s*(\d+)/i);
    const mTransf = headerText.match(/Transferidos:\s*(\d+)/i);
    const mAband = headerText.match(/Abandonos:\s*(\d+)/i);
    const mNcom = headerText.match(/NCOM\.:\s*(\d+)/i);
    const mOutros = headerText.match(/Outros:\s*(\d+)/i);
    const mCad = headerText.match(/Cadastrados:\s*(\d+)/i);

    const alunosPagina = extrairAlunosDeLinhasPaginaSed(linhas, col, options);
    if (!alunosPagina.length && !nrClasse && !turmaSed) continue;

    // Se a página for continuação da turma anterior sem repetir cabeçalho, agrupa na turma anterior
    const chaveTurma = nrClasse || turmaCodigo || ultimaChaveTurma || `PAG_${p}`;
    ultimaChaveTurma = chaveTurma;

    const existente = mapaTurmas.get(chaveTurma);
    if (existente) {
      existente.alunos.push(...alunosPagina);
    } else {
      mapaTurmas.set(chaveTurma, {
        nrClasse: nrClasse || `PAG_${p}`,
        turmaSed: turmaSed || `Turma Página ${p}`,
        turmaCodigo: turmaCodigo || extrairCodigoCanonicoTurma(`Turma Página ${p}`),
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
 * Extrai todas as turmas e alunos do PDF "Alunos por Classe" gerado pela SED
 */
export async function extrairRelatorioSedDeArquivoPdf(
  file: File,
  options?: { debug?: boolean }
): Promise<{
  turmas: TurmaRelatorioSed[];
  dataGeracaoRelatorio: string;
  escolaNome: string;
  anoLetivo: string;
  totalAlunosSed: number;
}> {
  const pdfjsLib = await carregarPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  const paginas: Array<{ pageNumber: number; items: any[] }> = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    paginas.push({ pageNumber: p, items: tc.items || [] });
  }

  return extrairRelatorioSedDePaginasItens(paginas, options);
}

/**
 * Permite também carregar um PDF exportado de uma Lista Piloto localmente (suporta múltiplas páginas,
 * colunas dinâmicas calibradas por cabeçalho/dados e nomes quebrados em 2+ linhas sem cortes).
 */
export async function extrairListaPilotoDeArquivoPdfLocal(
  file: File
): Promise<TurmaListaPilotoDrive> {
  const pdfjsLib = await carregarPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  let tituloTopo = '';
  let classe = '';
  let sala = '';
  let horarios = '';
  let anoLetivo = String(new Date().getFullYear());
  let professora = '';

  const alunos: AlunoListaPilotoDrive[] = [];

  let xNrMin = 42;
  let xNrMaxRight = 62;
  let xNomeMin = 63;
  let xSitMin = 230;
  let xMovMin = 278;
  let xNascMin = 312;
  let xRaMin = 365;
  let xImMin = 445;
  let xObsMin = 480;

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const linhas = agruparItensPorLinhaPdf(tc.items || [], 2.8);

    let headerY: number | null = null;
    for (const linha of linhas) {
      const fullLine = unirItensTextoPdf(linha.items);
      const upper = removerAcentos(fullLine).toUpperCase();

      if (/\bNOME\b/.test(upper) && /\b(RA|R\.A\.|NASC|SIT|RM)\b/.test(upper)) {
        headerY = linha.y;
        let hNr: PdfTextItem | undefined;
        let hSit: PdfTextItem | undefined;
        let hMov: PdfTextItem | undefined;
        let hNasc: PdfTextItem | undefined;
        let hRa: PdfTextItem | undefined;
        let hIm: PdfTextItem | undefined;
        let hObs: PdfTextItem | undefined;

        for (const it of linha.items) {
          const t = removerAcentos(it.str).toUpperCase().trim();
          if (!hNr && /^(N[º°O]?|NR\.?|NUM\.?)$/.test(t) && it.x >= 25 && it.x < 95) hNr = it;
          else if (!hSit && /^SIT/.test(t)) hSit = it;
          else if (!hMov && /(MOV|DATA\s*MOV)/.test(t)) hMov = it;
          else if (!hNasc && /NASC/.test(t)) hNasc = it;
          else if (!hRa && /^R\.?A\.?$/.test(t)) hRa = it;
          else if (!hIm && /^(IM|IMAGEM)$/.test(t)) hIm = it;
          else if (!hObs && /^OBS/.test(t)) hObs = it;
        }
        if (hNr) {
          xNrMin = Math.max(20, hNr.x - 6);
          xNrMaxRight = hNr.right + 4;
          xNomeMin = hNr.right + 2;
        }
        if (hSit) xSitMin = hSit.x - 6;
        if (hMov) xMovMin = hMov.x - 6;
        if (hNasc) xNascMin = hNasc.x - 6;
        if (hRa) xRaMin = hRa.x - 8;
        if (hIm) xImMin = hIm.x - 6;
        if (hObs) xObsMin = hObs.x - 6;
        break;
      }

      if (p === 1) {
        if (!tituloTopo && linha.y > 750) tituloTopo = fullLine;
        const mCl = fullLine.match(/CLASSE:\s*(.+?)(?:\s+HOR[AÁ]RIOS:|$)/i);
        if (mCl) classe = mCl[1].trim();
        const mSl = fullLine.match(/SALA\s+([0-9A-Za-z]+)/i);
        if (mSl) sala = mSl[1].trim();
        const mHr = fullLine.match(/HOR[AÁ]RIOS:\s*(.+?)(?:\s+ANO\s+LETIVO:|$)/i);
        if (mHr) horarios = mHr[1].trim();
        const mAno = fullLine.match(/ANO\s+LETIVO:\s*(\d{4})/i);
        if (mAno) anoLetivo = mAno[1].trim();
        const mPr = fullLine.match(/PROFESSORA?:\s*(.+)$/i);
        if (mPr) professora = mPr[1].trim();
      }
    }

    const nascXs: number[] = [];
    const sitXs: number[] = [];
    const nrRights: number[] = [];
    for (const linha of linhas) {
      if (headerY !== null && linha.y >= headerY - 2) continue;
      const datasL = detectarDatasNaLinha(linha.items, 220);
      if (datasL.length) nascXs.push(datasL[0].x);
      const sitIt = linha.items.find((i) => i.x >= 180 && i.x < 330 && ehTokenSituacaoPdf(i.str));
      if (sitIt) sitXs.push(sitIt.x);
      const nrIt = linha.items.find(
        (i) => i.x >= xNrMin - 4 && i.x <= xNrMaxRight + 6 && /^\d{1,3}$/.test(i.str)
      );
      if (nrIt && datasL.length) nrRights.push(nrIt.right);
    }
    if (nrRights.length) {
      xNrMaxRight = Math.max(...nrRights);
      xNomeMin = xNrMaxRight + 1.5;
    }
    if (sitXs.length) xSitMin = Math.min(xSitMin, Math.min(...sitXs) - 4);
    if (nascXs.length) xNascMin = Math.min(...nascXs) - 5;

    interface LocalRowEntry {
      kind: 'STUDENT' | 'CONT';
      y: number;
      aluno?: AlunoListaPilotoDrive;
      nomeExtra?: string;
      imExtra?: string;
      obsExtra?: string;
    }
    const entries: LocalRowEntry[] = [];

    for (const linha of linhas) {
      if (headerY !== null && linha.y >= headerY - 2) continue;
      if (headerY === null && p === 1 && linha.y > 720) continue;

      const items = linha.items;
      const fullLine = unirItensTextoPdf(items);
      if (ehLinhaRodapeOuCabecalhoSed(fullLine)) continue;

      const nrItem = items.find(
        (i) => i.x >= xNrMin - 4 && i.x <= xNrMaxRight + 6 && /^\d{1,3}$/.test(i.str)
      );
      const rmItem = items.find((i) => i.x < xNrMin && i !== nrItem && /^\d+$/.test(i.str));
      const xInicioNome = nrItem ? nrItem.right + 0.5 : xNomeMin - 6;

      const nomeItems = items.filter(
        (i) =>
          i !== nrItem &&
          i !== rmItem &&
          calcularSobreposicaoIntervalo(i.x, i.right, xInicioNome, xSitMin) > 0
      );
      const sitItems = items.filter(
        (i) => calcularSobreposicaoIntervalo(i.x, i.right, xSitMin, xMovMin) > 0
      );
      const movItems = items.filter(
        (i) => calcularSobreposicaoIntervalo(i.x, i.right, xMovMin, xNascMin) > 0
      );
      const nascItems = items.filter(
        (i) => calcularSobreposicaoIntervalo(i.x, i.right, xNascMin, xRaMin) > 0
      );
      const raItems = items.filter(
        (i) => calcularSobreposicaoIntervalo(i.x, i.right, xRaMin, xImMin) > 0
      );
      const imItems = items.filter(
        (i) => calcularSobreposicaoIntervalo(i.x, i.right, xImMin, xObsMin) > 0
      );
      const obsItems = items.filter((i) => i.right > xObsMin && i.x >= xObsMin - 4);

      if (nrItem) {
        const nomeBruto = unirItensTextoPdf(nomeItems);
        const sitVal = unirItensTextoPdf(sitItems);
        const movVal = unirItensTextoPdf(movItems);
        const raColVal = unirItensTextoPdf(raItems);
        const nascColVal = unirItensTextoPdf(nascItems);
        const separadoLocal = separarNomeERaEmbutido({
          nomeBruto,
          raBruto: raColVal,
          dataNascBruta: nascColVal,
          situacaoBruta: sitVal
        });
        const nomeFinal = separadoLocal.nome || nomeBruto;
        const raVal = raColVal || separadoLocal.raFormatado;
        const nr = Number(nrItem.str);

        entries.push({
          kind: 'STUDENT',
          y: linha.y,
          aluno: {
            linhaPlanilha: nr + 4,
            rm: rmItem ? rmItem.str : '',
            nr,
            nome: nomeFinal,
            nomeNormalizado: normalizarNomeAluno(nomeFinal),
            situacao: sitVal || separadoLocal.situacao,
            situacaoNormalizada: normalizarSituacaoEscolar(sitVal || separadoLocal.situacao),
            dataMovimentacao: movVal,
            dataMovimentacaoCurta: extrairDiaMesCurto(movVal),
            dataNascimento: nascColVal || separadoLocal.dataNascimento,
            ra: raVal,
            raLimpo: extrairRaBaseLimpo(raVal),
            direitoImagem: unirItensTextoPdf(imItems),
            observacoes: unirItensTextoPdf(obsItems)
          }
        });
      } else {
        const nomeExtra = unirItensTextoPdf(
          items.filter(
            (i) =>
              calcularSobreposicaoIntervalo(i.x, i.right, xNomeMin - 10, xSitMin) > 0 &&
              !ehTokenDataPdf(i.str)
          )
        );
        const imExtra = unirItensTextoPdf(imItems);
        const obsExtra = unirItensTextoPdf(obsItems);
        if (nomeExtra || imExtra || obsExtra) {
          entries.push({ kind: 'CONT', y: linha.y, nomeExtra, imExtra, obsExtra });
        }
      }
    }

    const anexarLocal = (
      alvo: AlunoListaPilotoDrive,
      cont: LocalRowEntry,
      pos: 'PREPEND' | 'APPEND'
    ) => {
      if (cont.nomeExtra) {
        alvo.nome =
          pos === 'PREPEND'
            ? `${cont.nomeExtra} ${alvo.nome}`.replace(/\s+/g, ' ').trim()
            : `${alvo.nome} ${cont.nomeExtra}`.replace(/\s+/g, ' ').trim();
        alvo.nomeNormalizado = normalizarNomeAluno(alvo.nome);
      }
      if (cont.imExtra && !alvo.direitoImagem) {
        alvo.direitoImagem = cont.imExtra;
      }
      if (cont.obsExtra) {
        alvo.observacoes = `${alvo.observacoes} ${cont.obsExtra}`.replace(/\s+/g, ' ').trim();
      }
    };

    const prependsLocal = new Map<LocalRowEntry, LocalRowEntry[]>();
    let ultimoYLocal = Infinity;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (e.kind === 'STUDENT' && e.aluno) {
        const pre = prependsLocal.get(e);
        if (pre && pre.length) {
          for (let k = pre.length - 1; k >= 0; k--) {
            anexarLocal(e.aluno, pre[k], 'PREPEND');
          }
        }
        alunos.push(e.aluno);
        ultimoYLocal = e.y;
        continue;
      }
      let prevS: LocalRowEntry | null = null;
      for (let k = i - 1; k >= 0; k--) {
        if (entries[k].kind === 'STUDENT') {
          prevS = entries[k];
          break;
        }
      }
      let nextS: LocalRowEntry | null = null;
      for (let k = i + 1; k < entries.length; k++) {
        if (entries[k].kind === 'STUDENT') {
          nextS = entries[k];
          break;
        }
      }
      const refPrevY = prevS ? Math.min(prevS.y, ultimoYLocal) : Infinity;
      const dyPrev = prevS ? refPrevY - e.y : Infinity;
      const dyNext = nextS ? e.y - nextS.y : Infinity;

      const agendarPreLocal = (alvo: LocalRowEntry) => {
        const arr = prependsLocal.get(alvo) || [];
        arr.push(e);
        prependsLocal.set(alvo, arr);
      };

      if (!prevS && nextS?.aluno && dyNext <= 26) {
        agendarPreLocal(nextS);
      } else if (prevS?.aluno && nextS?.aluno) {
        const nextSemNome =
          !nextS.aluno.nome && Boolean(e.nomeExtra) && dyNext <= 24 && dyNext <= dyPrev + 2;
        const maisPerto = dyNext < dyPrev - 0.8 && dyNext <= 16;
        if (nextSemNome || maisPerto) {
          agendarPreLocal(nextS);
        } else if (dyPrev <= 30) {
          anexarLocal(prevS.aluno, e, 'APPEND');
          ultimoYLocal = e.y;
        } else if (dyNext <= 26) {
          agendarPreLocal(nextS);
        }
      } else if (prevS?.aluno && dyPrev <= 30) {
        anexarLocal(prevS.aluno, e, 'APPEND');
        ultimoYLocal = e.y;
      }
    }
  }

  const alunosValidos = alunos.filter((a) => Boolean(a.nome));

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
    ultimaLinhaComAluno: alunosValidos.length + 4,
    proximaLinhaDisponivel: alunosValidos.length + 5,
    totalAlunos: alunosValidos.length,
    totalAtivos: alunosValidos.filter((a) => a.situacaoNormalizada === 'ATIVO').length,
    totalMovimentados: alunosValidos.filter((a) => a.situacaoNormalizada !== 'ATIVO').length,
    alunos: alunosValidos
  };
}

export interface IndiceRmAnoAnterior {
  porRa: Map<string, RegistroRmAnoAnterior>;
  porNome: Map<string, RegistroRmAnoAnterior>;
  totalComRm: number;
}

/**
 * Indexa todos os alunos com RM preenchido das Listas Piloto do ano anterior,
 * priorizando o cruzamento exato pelo RA (sem zeros à esquerda e sem dígito).
 */
export function construirIndiceRmAnoAnterior(
  turmasAnoAnterior: TurmaListaPilotoDrive[]
): IndiceRmAnoAnterior {
  const porRa = new Map<string, RegistroRmAnoAnterior>();
  const porNome = new Map<string, RegistroRmAnoAnterior>();
  const nomesDuplicados = new Set<string>();
  let totalComRm = 0;

  for (const turma of turmasAnoAnterior || []) {
    const turmaAnterior = obterNomeTurmaDaPlanilha(turma.planilhaNome || turma.turmaExibicao);
    for (const al of turma.alunos || []) {
      const rm = String(al.rm || '').trim();
      if (!rm) continue;

      const raLimpo = al.raLimpo || extrairRaBaseLimpo(al.ra || '');
      const nomeNorm = al.nomeNormalizado || normalizarNomeAluno(al.nome || '');
      const reg: RegistroRmAnoAnterior = {
        rm,
        raLimpo,
        raOriginal: al.ra || '',
        nome: al.nome || '',
        nomeNormalizado: nomeNorm,
        dataNascimento: al.dataNascimento || '',
        turmaAnterior
      };

      totalComRm++;
      if (raLimpo) {
        const atual = porRa.get(raLimpo);
        if (!atual || al.situacaoNormalizada === 'ATIVO') {
          porRa.set(raLimpo, reg);
        }
      }
      if (nomeNorm) {
        if (porNome.has(nomeNorm) && porNome.get(nomeNorm)?.rm !== rm) {
          nomesDuplicados.add(nomeNorm);
        } else {
          porNome.set(nomeNorm, reg);
        }
      }
    }
  }

  for (const dup of nomesDuplicados) {
    porNome.delete(dup);
  }

  return { porRa, porNome, totalComRm };
}

export function buscarRmNoAnoAnterior(
  indice: IndiceRmAnoAnterior | null | undefined,
  raLimpo: string,
  nomeNormalizado?: string,
  dataNascimento?: string
): RegistroRmAnoAnterior | null {
  if (!indice || indice.totalComRm === 0) return null;

  const raBase = extrairRaBaseLimpo(raLimpo || '');
  if (raBase && indice.porRa.has(raBase)) {
    return indice.porRa.get(raBase) || null;
  }

  const nomeNorm = nomeNormalizado ? normalizarNomeAluno(nomeNormalizado) : '';
  if (nomeNorm && indice.porNome.has(nomeNorm)) {
    const cand = indice.porNome.get(nomeNorm)!;
    if (
      !dataNascimento ||
      !cand.dataNascimento ||
      dataNascimento.trim() === cand.dataNascimento.trim()
    ) {
      return cand;
    }
  }

  return null;
}

/**
 * Permite cruzar e preencher RMs do ano anterior diretamente nas Listas Piloto atuais
 * pelo RA, mesmo antes de subir um PDF da SED.
 */
export function gerarComparacaoApenasRmAnoAnterior(
  turmasPilotoRaw: TurmaListaPilotoDrive[],
  indiceRmAnoAnterior: IndiceRmAnoAnterior
): ComparacaoTurmaPiloto[] {
  const turmasPiloto: TurmaListaPilotoDrive[] = (turmasPilotoRaw || []).map((p) => {
    const nomePelaPlanilha = obterNomeTurmaDaPlanilha(p.planilhaNome || p.turmaExibicao);
    const codigoPelaPlanilha = extrairCodigoCanonicoTurma(p.planilhaNome || nomePelaPlanilha);
    return {
      ...p,
      turmaExibicao: nomePelaPlanilha || p.planilhaNome || p.turmaExibicao,
      turmaCodigo:
        codigoPelaPlanilha && /^(FUND_|PRE_|AEE(?:_|$))/.test(codigoPelaPlanilha)
          ? codigoPelaPlanilha
          : p.turmaCodigo
    };
  });

  const resultados: ComparacaoTurmaPiloto[] = [];

  for (const turma of turmasPiloto) {
    const mudancas: MudancaDetectadaPiloto[] = [];
    for (const al of turma.alunos || []) {
      if (String(al.rm || '').trim()) continue;
      const matchRm = buscarRmNoAnoAnterior(
        indiceRmAnoAnterior,
        al.raLimpo || al.ra,
        al.nomeNormalizado || al.nome,
        al.dataNascimento
      );
      if (!matchRm) continue;

      mudancas.push({
        id: `${turma.idUnico}::nr-${al.nr}::rm-anterior`,
        tipo: 'COMPLEMENTO_RM',
        selecionada: true,
        linhaPlanilha: al.linhaPlanilha,
        nr: al.nr,
        nome: al.nome,
        nrAtual: al.nr,
        nomeAtual: al.nome,
        rmAtual: '',
        situacaoAtual: al.situacao || 'ATIVO',
        dataMovAtual: al.dataMovimentacao,
        raAtual: al.ra,
        imAtual: al.direitoImagem,
        obsAtual: al.observacoes,
        situacaoSed: al.situacaoNormalizada || 'ATIVO',
        dataMovSedCompleta: al.dataMovimentacao,
        dataMovSedCurta: al.dataMovimentacaoCurta,
        dataNascimentoSed: al.dataNascimento,
        raFormatadoSed: al.ra || matchRm.raOriginal,
        deficienciaSed: '',
        rmGravar: matchRm.rm,
        situacaoGravar: al.situacao,
        dataMovGravar: al.dataMovimentacao,
        dataNascimentoGravar: al.dataNascimento,
        raGravar: al.ra || matchRm.raOriginal,
        direitoImagemGravar: al.direitoImagem,
        observacoesGravar: al.observacoes,
        rmOrigemAnoAnterior: matchRm.turmaAnterior,
        descricaoMudanca: `RM ${matchRm.rm} recuperado do ano anterior (${matchRm.turmaAnterior}) pelo RA.`
      });
    }

    resultados.push({
      idComparacao: `rm-sync::${turma.idUnico}`,
      turmaCodigo: turma.turmaCodigo,
      nomeExibicao: turma.turmaExibicao || turma.planilhaNome,
      turmaSed: null,
      turmaPiloto: turma,
      statusSala: mudancas.length > 0 ? 'COM_ALTERACOES' : 'OK_SEM_ALTERACAO',
      novosAlunosCount: 0,
      novasMovimentacoesCount: 0,
      complementoRmCount: mudancas.length,
      divergenciasDadosCount: 0,
      duplicadosNaPilotoCount: 0,
      naoConstamNoSedCount: 0,
      foraDeOrdemOuComEspacos: false,
      motivoOrganizacao: '',
      extrasNaPiloto: [],
      mudancas
    });
  }

  return resultados;
}

/**
 * Compara todas as turmas do Relatório SED com as Listas Piloto carregadas do Google Drive
 */
export function compararRelatorioSedComListasPiloto(
  turmasSed: TurmaRelatorioSed[],
  turmasPilotoRaw: TurmaListaPilotoDrive[],
  dataChegadaPadrao?: string,
  indiceRmAnoAnterior?: IndiceRmAnoAnterior | null
): ComparacaoTurmaPiloto[] {
  const turmasPiloto: TurmaListaPilotoDrive[] = (turmasPilotoRaw || []).map((p) => {
    const nomePelaPlanilha = obterNomeTurmaDaPlanilha(p.planilhaNome || p.turmaExibicao);
    const codigoPelaPlanilha = extrairCodigoCanonicoTurma(p.planilhaNome || nomePelaPlanilha);
    return {
      ...p,
      turmaExibicao: nomePelaPlanilha || p.planilhaNome || p.turmaExibicao,
      turmaCodigo:
        codigoPelaPlanilha && /^(FUND_|PRE_|AEE(?:_|$))/.test(codigoPelaPlanilha)
          ? codigoPelaPlanilha
          : p.turmaCodigo
    };
  });

  const pilotosUsados = new Set<string>();
  const resultados: ComparacaoTurmaPiloto[] = [];

  const hoje = new Date();
  const diaMesHoje = `${('0' + hoje.getDate()).slice(-2)}/${('0' + (hoje.getMonth() + 1)).slice(-2)}`;
  const diaMesRelatorio =
    dataChegadaPadrao ||
    (turmasSed[0]?.dataGeracao ? extrairDiaMesCurto(turmasSed[0].dataGeracao) : '') ||
    diaMesHoje;

  for (const tSed of turmasSed) {
    // 1. Match exato por código canônico (ex: FUND_1A === FUND_1A)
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
        complementoRmCount: 0,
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
    const analise = analisarDiferencasTurmaPiloto(
      tSed,
      matchPiloto,
      diaMesRelatorio,
      indiceRmAnoAnterior
    );
    const mudancas = analise.mudancas;
    const extrasNaPiloto = analise.extrasNaPiloto;

    const novosAlunosCount = mudancas.filter((m) => m.tipo === 'NOVO_ALUNO').length;
    const novasMovimentacoesCount = mudancas.filter(
      (m) => m.tipo === 'NOVA_MOVIMENTACAO' || m.tipo === 'ALTERACAO_SITUACAO'
    ).length;
    const complementoRmCount = mudancas.filter((m) => m.tipo === 'COMPLEMENTO_RM').length;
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
      complementoRmCount > 0 ||
      divergenciasDadosCount > 0 ||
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
      complementoRmCount,
      divergenciasDadosCount,
      duplicadosNaPilotoCount,
      naoConstamNoSedCount,
      foraDeOrdemOuComEspacos: analise.foraDeOrdemOuComEspacos,
      motivoOrganizacao: analise.motivoOrganizacao,
      extrasNaPiloto,
      mudancas
    });
  }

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
      complementoRmCount: 0,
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
    .replace(/\s+[A-Z]{2}$/, '')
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
  const rPiloto = raLimpoPiloto || extrairRaBaseLimpo(raPilotoRaw || '');
  const rSed = raLimpoSed || '';
  if (!rPiloto || !rSed) return false;
  if (rPiloto === rSed) return true;
  const digPiloto = extrairDigitoRa(raPilotoRaw);
  const dSed = String(digSed || '').toUpperCase().trim();
  if (!digPiloto && dSed && rPiloto === `${rSed}${dSed}`) {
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
  const rPiloto = raLimpoPiloto || extrairRaBaseLimpo(raPilotoRaw || '');
  const rSed = raLimpoSed || '';
  if (!rPiloto || !rSed) return false;
  return !rasSaoEquivalentes(rPiloto, raPilotoRaw, rSed, digSed);
}

function datasNascimentoConflitam(nasc1?: string, nasc2?: string): boolean {
  const d1 = normalizarDataNascComparacao(nasc1);
  const d2 = normalizarDataNascComparacao(nasc2);
  return Boolean(d1 && d2 && d1 !== d2);
}

function normalizarNomeSemRaEmbutido(nomeBruto: string): string {
  const separado = separarNomeERaEmbutido({ nomeBruto: nomeBruto || '' });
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
 * Verifica se o nome da Lista Piloto é um sufixo válido do nome completo do SED
 * (caso clássico de perda do primeiro nome em importação anterior, ex.: "EXEMPLO" de "ALUNO EXEMPLO"
 * ou "SOUZA DE OLIVEIRA TESTE" de "MARIA SOUZA DE OLIVEIRA TESTE").
 */
function nomePilotoEhSufixoDoSed(nomePilotoBruto: string, nomeSedBruto: string): boolean {
  const nPiloto = normalizarNomeSemRaEmbutido(nomePilotoBruto);
  const nSed = normalizarNomeAluno(nomeSedBruto);
  if (!nPiloto || !nSed) return false;
  if (nPiloto === nSed) return true;

  if (nSed.endsWith(` ${nPiloto}`)) {
    // Exige ao menos 1 token significativo (evita casar apenas conector como "DA")
    const sig = extrairTokensSignificativosNome(nPiloto);
    return sig.length >= 1;
  }

  // Tolerar variação ortográfica leve nos tokens finais quando houver >= 2 tokens significativos
  const tPiloto = extrairTokensSignificativosNome(nPiloto);
  const tSed = extrairTokensSignificativosNome(nSed);
  if (tPiloto.length >= 2 && tPiloto.length < tSed.length) {
    const caudaSed = tSed.slice(tSed.length - tPiloto.length);
    return tPiloto.every((tok, idx) => similaridadeTokenLevenshtein(tok, caudaSed[idx]) >= 0.85);
  }

  return false;
}

/**
 * Compara dois nomes de forma segura contra homônimos de primeiro nome e gêmeos.
 * NUNCA aceita apenas primeiro nome igual e NUNCA confunde gêmeos (ex: ANA CLARA vs ANA JULIA).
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

  const simPrimeiro = similaridadeTokenLevenshtein(tPiloto[0], tSed[0]);
  const simUltimo = similaridadeTokenLevenshtein(
    tPiloto[tPiloto.length - 1],
    tSed[tSed.length - 1]
  );

  // Caso A: mesma quantidade de palavras -> primeiro + último >= 0.80 e cada palavra >= 0.80 (máx 2 diferenças)
  if (tPiloto.length === tSed.length) {
    if (simPrimeiro < 0.8 || simUltimo < 0.8) return false;
    let diferencas = 0;
    for (let i = 0; i < tPiloto.length; i++) {
      const sim = similaridadeTokenLevenshtein(tPiloto[i], tSed[i]);
      if (sim < 0.8) return false;
      if (tPiloto[i] !== tSed[i]) diferencas++;
    }
    return diferencas <= 2;
  }

  // Caso B: um nome é versão abreviada/cortada do outro (todos os tokens do menor aparecem no maior)
  const menor = tPiloto.length < tSed.length ? tPiloto : tSed;
  const maior = tPiloto.length < tSed.length ? tSed : tPiloto;
  const todosDoMenorNoMaior = menor.every((tokMenor) =>
    maior.some((tokMaior) => similaridadeTokenLevenshtein(tokMenor, tokMaior) >= 0.85)
  );
  if (todosDoMenorNoMaior && menor.length >= 2) {
    if (mesmoNr) return true;
    // Se o Nº difere, exigir também primeiro + último compatíveis e mesma data de nascimento
    if (mesmaDataNasc && simPrimeiro >= 0.8 && simUltimo >= 0.8) return true;
  }

  return false;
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

export interface OpcoesAplicacaoPiloto {
  incluirMatriculaSuplementar: boolean;
  dataMatriculaSuplementar?: string;
  /**
   * Quando false (padrão em lotes "aplicar todos"), a matrícula suplementar (MS + data)
   * é gravada apenas para alunos NOVO_ALUNO ativos, sem sobrescrever Data Mov. / MS
   * de alunos que já existiam na planilha. Quando true (ex.: aplicação individual de
   * um aluno específico escolhido pelo operador), aplica também ao aluno ativo selecionado.
   */
  aplicarEmExistentesAtivos?: boolean;
}

export interface MudancaParaGravacaoPiloto {
  tipo: MudancaDetectadaPiloto['tipo'];
  linhaPlanilha?: number;
  nr: number;
  nome: string;
  rm: string;
  situacao: string;
  dataMovimentacao: string;
  dataNascimento: string;
  ra: string;
  direitoImagem: string;
  observacoes: string;
}

export function obterDataHojeCurta(refDate: Date = new Date()): string {
  const dia = ('0' + refDate.getDate()).slice(-2);
  const mes = ('0' + (refDate.getMonth() + 1)).slice(-2);
  return `${dia}/${mes}`;
}

export function removerTagMatriculaSuplementarDeObservacao(obs: string): string {
  return String(obs || '')
    .split('|')
    .map((s) => s.trim())
    .filter((s) => s && !/^MS\s*:\s*.*$/i.test(s))
    .join(' | ');
}

export function aplicarTagMatriculaSuplementarEmObservacao(obs: string, dataMs: string): string {
  const dataCurta = extrairDiaMesCurto(dataMs);
  const semMs = removerTagMatriculaSuplementarDeObservacao(obs);
  if (!dataCurta) return semMs;
  const tagMs = `MS: ${dataCurta}`;
  return semMs ? `${tagMs} | ${semMs}` : tagMs;
}

/**
 * Prepara um lote de mudanças (todas da sala ou um aluno específico) para gravação no Sheets,
 * aplicando a escolha do operador sobre Matrícula Suplementar (MS) e preservando sempre
 * RM, Direito de Imagem (IM) e Observações.
 */
export function prepararMudancasParaGravacaoPiloto(
  mudancas: MudancaDetectadaPiloto[],
  opcoes: OpcoesAplicacaoPiloto
): MudancaParaGravacaoPiloto[] {
  const incluirMs = Boolean(opcoes?.incluirMatriculaSuplementar);
  const aplicarEmExistentesAtivos = Boolean(opcoes?.aplicarEmExistentesAtivos);
  const dataMs = incluirMs
    ? extrairDiaMesCurto(opcoes?.dataMatriculaSuplementar || obterDataHojeCurta())
    : '';

  return (mudancas || []).map((m) => {
    const limpo = separarNomeERaEmbutido({
      nomeBruto: m.nome,
      raBruto: m.raGravar
    });
    const sitNorm = normalizarSituacaoEscolar(m.situacaoGravar || '');
    const ehAtivoGravar = !m.situacaoGravar || sitNorm === 'ATIVO';
    const elegivelMs =
      ehAtivoGravar && (m.tipo === 'NOVO_ALUNO' || aplicarEmExistentesAtivos);

    let dataMovFinal = String(m.dataMovGravar || '').trim();
    let obsFinal = String(m.observacoesGravar || '').trim();

    if (incluirMs) {
      if (elegivelMs && dataMs) {
        dataMovFinal = dataMs;
        obsFinal = aplicarTagMatriculaSuplementarEmObservacao(obsFinal, dataMs);
      }
    } else if (m.tipo === 'NOVO_ALUNO' && ehAtivoGravar) {
      dataMovFinal = '';
      obsFinal = removerTagMatriculaSuplementarDeObservacao(obsFinal);
    }

    return {
      tipo: m.tipo,
      linhaPlanilha: m.linhaPlanilha,
      nr: m.nr,
      nome: limpo.nome || m.nome,
      rm: m.rmGravar,
      situacao: m.situacaoGravar,
      dataMovimentacao: dataMovFinal,
      dataNascimento: m.dataNascimentoGravar || limpo.dataNascimento,
      ra: m.raGravar || limpo.raFormatado,
      direitoImagem: m.direitoImagemGravar,
      observacoes: obsFinal
    };
  });
}

export interface AnaliseDiferencasTurmaPiloto {
  mudancas: MudancaDetectadaPiloto[];
  extrasNaPiloto: RegistroExtraPiloto[];
  foraDeOrdemOuComEspacos: boolean;
  motivoOrganizacao: string;
}

/**
 * Pareia cada índice de aluno do relatório SED com o respectivo registro na Lista Piloto,
 * seguindo rigorosamente a ordem:
 * (1) RA equivalente;
 * (2) Nº de chamada igual + sufixo do nome SED ou variação leve (sem conflito de RA/nascimento);
 * (3) Nome completo exato (sem conflito de RA/nascimento);
 * (4) Fallback seguro por variação leve com Nº divergente (bloqueando gêmeos/homônimos).
 * Exportada para ser reutilizada na tabela "Ver Todos os Alunos".
 */
export function mapearPareamentoTurmaPiloto(
  turmaSed: TurmaRelatorioSed | null | undefined,
  turmaPiloto: TurmaListaPilotoDrive | null | undefined
): Map<number, AlunoListaPilotoDrive> {
  const pareamento = new Map<number, AlunoListaPilotoDrive>();
  if (!turmaSed?.alunos?.length || !turmaPiloto?.alunos?.length) {
    return pareamento;
  }

  const linhasPilotoUsadas = new Set<number>();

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

  // PASSO 1: Pareamento prioritário por RA equivalente (mesmo se o Nº, nome ou nascimento divergem)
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

  // PASSO 2: Nº de chamada igual + nome da planilha sendo sufixo do nome do SED ou variação leve,
  // sem conflito de RA nem de data de nascimento
  turmaSed.alunos.forEach((alSed, idxSed) => {
    if (pareamento.has(idxSed) || !alSed.nomeNormalizado || alSed.nr <= 0) return;
    const digSed = alSed.digRa || extrairDigitoRa(alSed.raFormatado);
    const nascSed = normalizarDataNascComparacao(alSed.dataNascimento);
    const candidatos = turmaPiloto.alunos.filter((p) => {
      if (linhasPilotoUsadas.has(p.linhaPlanilha)) return false;
      if (p.nr !== alSed.nr) return false;
      if (rasConflitam(p.raLimpo, p.ra, alSed.raLimpo, digSed)) return false;
      if (datasNascimentoConflitam(p.dataNascimento, alSed.dataNascimento)) return false;
      const mesmaDataNasc = Boolean(
        nascSed && normalizarDataNascComparacao(p.dataNascimento) === nascSed
      );
      return (
        nomePilotoEhSufixoDoSed(p.nome, alSed.nome) ||
        nomesCompativeisVariacaoLeve(p.nome, alSed.nome, true, mesmaDataNasc)
      );
    });
    const escolhido = escolherMelhorCandidato(candidatos, alSed);
    if (escolhido) {
      linhasPilotoUsadas.add(escolhido.linhaPlanilha);
      pareamento.set(idxSed, escolhido);
    }
  });

  // PASSO 3: Nome completo exato (sem conflito de RA nem de data de nascimento, mesmo se Nº mudou)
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

  // PASSO 4 (fallback seguro): Variação leve de grafia com Nº diferente (bloqueando gêmeos/homônimos)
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
      return nomesCompativeisVariacaoLeve(p.nome, alSed.nome, false, mesmaDataNasc);
    });
    const escolhido = escolherMelhorCandidato(candidatos, alSed);
    if (escolhido) {
      linhasPilotoUsadas.add(escolhido.linhaPlanilha);
      pareamento.set(idxSed, escolhido);
    }
  });

  return pareamento;
}

export function analisarDiferencasTurmaPiloto(
  turmaSed: TurmaRelatorioSed,
  turmaPiloto: TurmaListaPilotoDrive,
  _diaMesChegadaPadrao: string,
  indiceRmAnoAnterior?: IndiceRmAnoAnterior | null
): AnaliseDiferencasTurmaPiloto {
  const mudancas: MudancaDetectadaPiloto[] = [];
  const extrasNaPiloto: RegistroExtraPiloto[] = [];
  const pareamento = mapearPareamentoTurmaPiloto(turmaSed, turmaPiloto);
  const linhasPilotoUsadas = new Set<number>(
    Array.from(pareamento.values()).map((al) => al.linhaPlanilha)
  );

  // PASSO 5: Auditar linhas excedentes na Lista Piloto (duplicados reais + alunos não encontrados no SED)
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

    // Caso 1: ALUNO NOVO (Não consta na Lista Piloto por RA, Nº+sufixo nem Nome)
    if (!alPiloto) {
      const sitSedNormNovo = normalizarSituacaoEscolar(alSed.situacao || alSed.situacaoNormalizada);
      const ehAtivoNoSed = sitSedNormNovo === 'ATIVO';
      // Não insere matrícula suplementar (MS) nem data automática: a inclusão de MS é escolha do operador ao aplicar
      const dataMovSugerida = ehAtivoNoSed
        ? ''
        : alSed.dataMovimentacaoCurta || extrairDiaMesCurto(alSed.dataMovimentacao);
      const matchRmAnterior = buscarRmNoAnoAnterior(
        indiceRmAnoAnterior,
        alSed.raLimpo,
        alSed.nomeNormalizado,
        alSed.dataNascimento
      );

      const partesObs: string[] = [];
      if (!ehAtivoNoSed && dataMovSugerida) {
        const prefixo = sitSedNormNovo === 'TRAN' ? 'TR' : sitSedNormNovo;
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
        situacaoSed: sitSedNormNovo,
        dataMovSedCompleta: alSed.dataMovimentacao,
        dataMovSedCurta: ehAtivoNoSed ? '' : dataMovSugerida,
        dataNascimentoSed: alSed.dataNascimento,
        raFormatadoSed: alSed.raFormatado,
        deficienciaSed: alSed.deficiencia,
        rmGravar: matchRmAnterior ? matchRmAnterior.rm : '',
        situacaoGravar: ehAtivoNoSed ? '' : sitSedNormNovo,
        dataMovGravar: dataMovSugerida,
        dataNascimentoGravar: alSed.dataNascimento,
        raGravar: alSed.raFormatado,
        direitoImagemGravar: '',
        observacoesGravar: partesObs.join(' | '),
        rmOrigemAnoAnterior: matchRmAnterior ? matchRmAnterior.turmaAnterior : undefined,
        descricaoMudanca: matchRmAnterior
          ? `Aluno novo na turma (N° ${alSed.nr}). RM ${matchRmAnterior.rm} recuperado do ano anterior (${matchRmAnterior.turmaAnterior}) pelo RA.`
          : ehAtivoNoSed
          ? `Aluno novo matriculado na turma (N° ${alSed.nr}). Ao aplicar, escolha se deseja incluir matrícula suplementar (MS).`
          : `Aluno novo no relatório já com movimentação ${sitSedNormNovo} em ${dataMovSugerida}.`
      });
      continue;
    }

    const dadosMergeDup = dadosPreservadosPorLinhaPrincipal.get(alPiloto.linhaPlanilha);

    const rmBaseSemAnterior = alPiloto.rm || dadosMergeDup?.rm || '';
    const matchRmExistente = !String(rmBaseSemAnterior).trim()
      ? buscarRmNoAnoAnterior(
          indiceRmAnoAnterior,
          alPiloto.raLimpo || alSed.raLimpo,
          alPiloto.nomeNormalizado || alSed.nomeNormalizado,
          alPiloto.dataNascimento || alSed.dataNascimento
        )
      : null;

    const nomePilotoNormFinal = normalizarNomeSemRaEmbutido(alPiloto.nome);
    const nomeSedNormFinal = alSed.nomeNormalizado || normalizarNomeAluno(alSed.nome);
    const pilotoTemRaColadoNoNome =
      /\b0*\d{6,14}\b/.test(String(alPiloto.nome || '')) &&
      !/\b0*\d{6,14}\b/.test(String(alSed.nome || ''));
    const nomePilotoCortado =
      Boolean(nomePilotoNormFinal && nomeSedNormFinal) &&
      nomePilotoNormFinal !== nomeSedNormFinal &&
      (nomePilotoEhSufixoDoSed(alPiloto.nome, alSed.nome) ||
        nomeSedNormFinal.startsWith(`${nomePilotoNormFinal} `) ||
        (nomeSedNormFinal.length > nomePilotoNormFinal.length + 3 &&
          nomeSedNormFinal.includes(nomePilotoNormFinal)));
    const pilotoNomeDivergente =
      Boolean(nomePilotoNormFinal && nomeSedNormFinal) &&
      nomePilotoNormFinal !== nomeSedNormFinal;

    const nomeSeguroGravar =
      pilotoTemRaColadoNoNome || pilotoNomeDivergente ? alSed.nome : alPiloto.nome || alSed.nome;

    const nrSeguroGravar = alSed.nr > 0 ? alSed.nr : alPiloto.nr;
    const pilotoNrDivergente = Boolean(alSed.nr > 0 && alPiloto.nr > 0 && alPiloto.nr !== alSed.nr);

    // Preservar SEMPRE os campos da escola: RM, Direito de Imagem (IM) e Observações
    const rmSeguroGravar =
      rmBaseSemAnterior || (matchRmExistente ? matchRmExistente.rm : '');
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
    const pilotoRaLimpoEfetivo = alPiloto.raLimpo || extrairRaBaseLimpo(alPiloto.ra);
    const pilotoRaAusente = !pilotoRaLimpoEfetivo && Boolean(alSed.raLimpo);
    const pilotoRaSemDigito = Boolean(
      pilotoRaLimpoEfetivo &&
        alSed.raLimpo &&
        pilotoRaLimpoEfetivo === alSed.raLimpo &&
        digSed &&
        !digPiloto
    );
    const pilotoDigitoRaDivergente = Boolean(
      pilotoRaLimpoEfetivo &&
        alSed.raLimpo &&
        pilotoRaLimpoEfetivo === alSed.raLimpo &&
        digSed &&
        digPiloto &&
        digPiloto !== digSed
    );
    const pilotoRaSemHifen = Boolean(
      pilotoRaLimpoEfetivo &&
        alSed.raLimpo &&
        digSed &&
        !digPiloto &&
        pilotoRaLimpoEfetivo === `${alSed.raLimpo}${digSed}`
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

    const sitPilotoNorm = normalizarSituacaoEscolar(
      alPiloto.situacao || alPiloto.situacaoNormalizada
    );
    const sitSedNorm = normalizarSituacaoEscolar(alSed.situacao || alSed.situacaoNormalizada);
    const dataMovPilotoCurta = extrairDiaMesCurto(
      alPiloto.dataMovimentacao || alPiloto.dataMovimentacaoCurta || ''
    );
    const dataMovSedCurtaEfetiva =
      sitSedNorm === 'ATIVO'
        ? ''
        : alSed.dataMovimentacaoCurta || extrairDiaMesCurto(alSed.dataMovimentacao);

    const nascBase = alPiloto.dataNascimento || dadosMergeDup?.dataNascimento || '';
    const nascPilotoNorm = normalizarDataNascComparacao(alPiloto.dataNascimento);
    const nascSedNorm = normalizarDataNascComparacao(alSed.dataNascimento);
    const pilotoNascAusente =
      !nascPilotoNorm &&
      Boolean(normalizarDataNascComparacao(alSed.dataNascimento || dadosMergeDup?.dataNascimento));
    const pilotoNascDivergente = Boolean(
      nascPilotoNorm && nascSedNorm && nascPilotoNorm !== nascSedNorm
    );
    const dataNascimentoSeguroGravar =
      pilotoNascDivergente && alSed.dataNascimento
        ? alSed.dataNascimento
        : nascBase || alSed.dataNascimento;

    const pilotoDataMovAusente =
      sitPilotoNorm !== 'ATIVO' && !dataMovPilotoCurta && Boolean(dataMovSedCurtaEfetiva);
    const pilotoDataMovDivergente =
      sitPilotoNorm !== 'ATIVO' &&
      sitSedNorm !== 'ATIVO' &&
      Boolean(dataMovPilotoCurta) &&
      Boolean(dataMovSedCurtaEfetiva) &&
      dataMovPilotoCurta !== dataMovSedCurtaEfetiva;
    const dataMovSeguroGravar =
      pilotoDataMovAusente || pilotoDataMovDivergente
        ? dataMovSedCurtaEfetiva
        : alPiloto.dataMovimentacao;

    // Montar motivos cadastrais (Nº, nome incompleto/divergente, RA, nascimento, data mov., dados de duplicata)
    const motivosDados: string[] = [];
    if (pilotoNrDivergente) {
      motivosDados.push(`N° de chamada divergente (${alPiloto.nr} → ${alSed.nr})`);
    }
    if (pilotoTemRaColadoNoNome) {
      motivosDados.push(`Nome continha RA acoplado ("${alPiloto.nome}" → "${alSed.nome}")`);
    } else if (nomePilotoCortado) {
      motivosDados.push(`Nome incompleto ("${alPiloto.nome}" → "${alSed.nome}")`);
    } else if (pilotoNomeDivergente) {
      motivosDados.push(`Nome divergente ("${alPiloto.nome}" → "${alSed.nome}")`);
    }
    if (pilotoRaAusente) {
      motivosDados.push(`RA ausente (preencher ${alSed.raFormatado})`);
    } else if (pilotoRaSemDigito || pilotoRaSemHifen) {
      motivosDados.push(`RA sem dígito (${alPiloto.ra} → ${alSed.raFormatado})`);
    } else if (pilotoDigitoRaDivergente) {
      motivosDados.push(`Dígito do RA divergente (${alPiloto.ra} → ${alSed.raFormatado})`);
    }
    if (pilotoNascAusente) {
      motivosDados.push(
        `Nascimento ausente (${alSed.dataNascimento || dadosMergeDup?.dataNascimento})`
      );
    } else if (pilotoNascDivergente) {
      motivosDados.push(
        `Data de nascimento divergente (${alPiloto.dataNascimento} → ${alSed.dataNascimento})`
      );
    }
    if (pilotoDataMovAusente) {
      motivosDados.push(`Data de movimentação ausente (${dataMovSedCurtaEfetiva})`);
    } else if (pilotoDataMovDivergente) {
      motivosDados.push(
        `Data de movimentação divergente (${dataMovPilotoCurta} → ${dataMovSedCurtaEfetiva})`
      );
    }
    if (rmPreservadoDeDuplicata && dadosMergeDup?.rm) {
      motivosDados.push(`Preservar RM ${dadosMergeDup.rm} da linha duplicada`);
    }
    if (imPreservadoDeDuplicata && dadosMergeDup?.direitoImagem) {
      motivosDados.push(`Preservar IM ${dadosMergeDup.direitoImagem} da linha duplicada`);
    }
    if (obsPreservadaDeDuplicata) {
      motivosDados.push('Preservar observações da linha duplicada');
    }

    // Caso 2: NOVA MOVIMENTAÇÃO ou ALTERAÇÃO DE SITUAÇÃO
    if (sitPilotoNorm !== sitSedNorm) {
      const eraAtivo = sitPilotoNorm === 'ATIVO';
      const virouAtivo = sitSedNorm === 'ATIVO';
      const tipoMudanca = eraAtivo ? 'NOVA_MOVIMENTACAO' : 'ALTERACAO_SITUACAO';

      let obsSugerida = obsMescladaSeguro;
      if (sitSedNorm === 'TRAN' && dataMovSedCurtaEfetiva) {
        const tagTr = `TR: ${dataMovSedCurtaEfetiva}`;
        if (!obsSugerida.toUpperCase().includes('TR:')) {
          obsSugerida = obsSugerida ? `${obsSugerida} | ${tagTr}` : tagTr;
        }
      }
      if (alSed.deficiencia && !obsSugerida.toUpperCase().includes(alSed.deficiencia.toUpperCase())) {
        obsSugerida = obsSugerida ? `${obsSugerida} | ${alSed.deficiencia}` : alSed.deficiencia;
      }

      const descMovBase = eraAtivo
        ? `Nova movimentação no SED: passou de ATIVO para ${sitSedNorm} em ${dataMovSedCurtaEfetiva}.`
        : `Situação alterada no SED: de ${sitPilotoNorm} para ${sitSedNorm} (${dataMovSedCurtaEfetiva || 'Ativo'}).`;

      mudancas.push({
        id: `${turmaPiloto.idUnico}::lin-${alPiloto.linhaPlanilha}::mov`,
        tipo: tipoMudanca,
        selecionada: true,
        linhaPlanilha: alPiloto.linhaPlanilha,
        nr: nrSeguroGravar,
        nome: nomeSeguroGravar,
        nrAtual: alPiloto.nr,
        nomeAtual: alPiloto.nome,
        dataNascimentoAtual: alPiloto.dataNascimento,
        rmAtual: alPiloto.rm,
        situacaoAtual: alPiloto.situacao || 'ATIVO',
        dataMovAtual: alPiloto.dataMovimentacao,
        raAtual: alPiloto.ra,
        imAtual: alPiloto.direitoImagem,
        obsAtual: alPiloto.observacoes,
        situacaoSed: sitSedNorm,
        dataMovSedCompleta: alSed.dataMovimentacao,
        dataMovSedCurta: dataMovSedCurtaEfetiva,
        dataNascimentoSed: alSed.dataNascimento,
        raFormatadoSed: alSed.raFormatado,
        deficienciaSed: alSed.deficiencia,
        rmGravar: rmSeguroGravar,
        situacaoGravar: virouAtivo ? '' : sitSedNorm,
        dataMovGravar: virouAtivo ? alPiloto.dataMovimentacao : dataMovSedCurtaEfetiva,
        dataNascimentoGravar: dataNascimentoSeguroGravar,
        raGravar: raSeguroGravar,
        direitoImagemGravar: imSeguroGravar,
        observacoesGravar: obsSugerida,
        rmOrigemAnoAnterior: matchRmExistente ? matchRmExistente.turmaAnterior : undefined,
        descricaoMudanca: motivosDados.length
          ? `${descMovBase} • ${motivosDados.join(' • ')}.`
          : descMovBase
      });
      continue;
    }

    // Caso 3: Aluno sem RM encontrado na Lista Piloto do ano anterior pelo RA (também aplica ajustes de nome/RA/Nº/datas)
    if (matchRmExistente) {
      const descRm = `RM ${matchRmExistente.rm} recuperado do ano anterior (${matchRmExistente.turmaAnterior}) pelo RA.`;
      mudancas.push({
        id: `${turmaPiloto.idUnico}::lin-${alPiloto.linhaPlanilha}::rm-anterior`,
        tipo: 'COMPLEMENTO_RM',
        selecionada: true,
        linhaPlanilha: alPiloto.linhaPlanilha,
        nr: nrSeguroGravar,
        nome: nomeSeguroGravar,
        nrAtual: alPiloto.nr,
        nomeAtual: alPiloto.nome,
        dataNascimentoAtual: alPiloto.dataNascimento,
        rmAtual: '',
        situacaoAtual: alPiloto.situacao || 'ATIVO',
        dataMovAtual: alPiloto.dataMovimentacao,
        raAtual: alPiloto.ra,
        imAtual: alPiloto.direitoImagem,
        obsAtual: alPiloto.observacoes,
        situacaoSed: sitSedNorm,
        dataMovSedCompleta: alSed.dataMovimentacao,
        dataMovSedCurta: dataMovSedCurtaEfetiva,
        dataNascimentoSed: alSed.dataNascimento,
        raFormatadoSed: alSed.raFormatado,
        deficienciaSed: alSed.deficiencia,
        rmGravar: matchRmExistente.rm,
        situacaoGravar: alPiloto.situacao,
        dataMovGravar: dataMovSeguroGravar,
        dataNascimentoGravar: dataNascimentoSeguroGravar,
        raGravar: raSeguroGravar,
        direitoImagemGravar: imSeguroGravar,
        observacoesGravar: obsMescladaSeguro,
        rmOrigemAnoAnterior: matchRmExistente.turmaAnterior,
        descricaoMudanca: motivosDados.length
          ? `${descRm} • ${motivosDados.join(' • ')}.`
          : descRm
      });
      continue;
    }

    // Caso 4: Atualização de dados cadastrais (nome, Nº, RA, nascimento, data mov., dados de duplicata)
    if (motivosDados.length > 0) {
      mudancas.push({
        id: `${turmaPiloto.idUnico}::lin-${alPiloto.linhaPlanilha}::dados`,
        tipo: 'DIVERGENCIA_DADOS',
        selecionada: true,
        linhaPlanilha: alPiloto.linhaPlanilha,
        nr: nrSeguroGravar,
        nome: nomeSeguroGravar,
        nrAtual: alPiloto.nr,
        nomeAtual: alPiloto.nome,
        dataNascimentoAtual: alPiloto.dataNascimento,
        rmAtual: alPiloto.rm,
        situacaoAtual: alPiloto.situacao || 'ATIVO',
        dataMovAtual: alPiloto.dataMovimentacao,
        raAtual: alPiloto.ra,
        imAtual: alPiloto.direitoImagem,
        obsAtual: alPiloto.observacoes,
        situacaoSed: sitSedNorm,
        dataMovSedCompleta: alSed.dataMovimentacao,
        dataMovSedCurta: dataMovSedCurtaEfetiva,
        dataNascimentoSed: alSed.dataNascimento,
        raFormatadoSed: alSed.raFormatado,
        deficienciaSed: alSed.deficiencia,
        rmGravar: rmSeguroGravar,
        situacaoGravar: alPiloto.situacao,
        dataMovGravar: dataMovSeguroGravar,
        dataNascimentoGravar: dataNascimentoSeguroGravar,
        raGravar: raSeguroGravar,
        direitoImagemGravar: imSeguroGravar,
        observacoesGravar: obsMescladaSeguro,
        descricaoMudanca: `${motivosDados.join(' • ')}.`
      });
    }
  }

  // PASSO 6: Verificar linhas em branco intercaladas, N° fora de ordem ou duplicados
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
  diaMesChegadaPadrao: string,
  indiceRmAnoAnterior?: IndiceRmAnoAnterior | null
): MudancaDetectadaPiloto[] {
  return analisarDiferencasTurmaPiloto(
    turmaSed,
    turmaPiloto,
    diaMesChegadaPadrao,
    indiceRmAnoAnterior
  ).mudancas;
}
