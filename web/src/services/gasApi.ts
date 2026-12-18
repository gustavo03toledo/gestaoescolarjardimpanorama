import {
  ConfigPublica,
  PayloadMovimentacaoAluno,
  ResultadoEscanearListasPiloto,
  VinculoAluno
} from '../types/sbf';

export function getGasDirectUrl(): string {
  return (
    localStorage.getItem('SBF_GAS_WEBAPP_URL') ||
    (import.meta as any).env?.VITE_GAS_WEBAPP_URL ||
    ''
  );
}

export function setGasDirectUrl(url: string) {
  if (url && url.trim()) {
    localStorage.setItem('SBF_GAS_WEBAPP_URL', url.trim());
  } else {
    localStorage.removeItem('SBF_GAS_WEBAPP_URL');
  }
}

export interface GasActivitySnapshot {
  totalCount: number;
  blockingCount: number;
  currentLabel: string;
}

const NON_BLOCKING_ACTIONS = new Set<string>([
  'BOOTSTRAP_SISTEMA',
  'OBTER_DADOS_CICLO',
  'LISTAR_VINCULOS_ALUNOS',
  'OBTER_QUADRO_ESCOLAR',
  'OBTER_PAINEL_OPERACIONAL',
  'GET_CONFIG_PUBLICA',
  'OBTER_PROGRESSO',
  'ESCANEAR_LISTAS_PILOTO'
]);

const ACTION_LABELS: Record<string, string> = {
  ESCANEAR_PASTA_DIARIOS: 'Escaneando pasta de diários no Google Drive...',
  ATUALIZAR_INDICE_DIARIOS: 'Atualizando índice de alunos dos diários...',
  RECRIAR_INDICE_DIARIOS: 'Recriando índice completo dos diários...',
  VERIFICAR_CICLO_BOLSA: 'Verificando ciclo no banco de dados...',
  INICIAR_PROCESSAMENTO: 'Processando lista do Bolsa Família...',
  CONTINUAR_PROCESSAMENTO: 'Continuando processamento nos diários...',
  BUSCAR_REVISAO_ASSISTIDA: 'Buscando aluno nos diários da escola...',
  BUSCAR_DADOS_DECLARACAO_ALUNO: 'Consultando frequência do aluno nos diários...',
  CONFIRMAR_CORRECAO: 'Confirmando vínculo do aluno e memorizando por NIS...',
  SALVAR_AJUSTE_FREQUENCIA: 'Salvando ajuste de presenças e faltas...',
  REGISTRAR_MOVIMENTACAO_ALUNO: 'Registrando movimentação / exceção escolar...',
  SALVAR_CONFIGURACAO: 'Salvando parâmetros da conferência...',
  SELECIONAR_OU_CRIAR_ESCOLA: 'Atualizando unidade escolar no Google Drive...',
  SELECIONAR_OU_CRIAR_ANO_LETIVO: 'Abrindo banco de dados do ano letivo...',
  ZERAR_ANO_LETIVO_CICLOS: 'Zerando ciclos do ano letivo...',
  VINCULAR_IDS_BANCO_E_PASTAS: 'Validando e vinculando pastas do Google Drive...',
  APROVAR_LISTA: 'Gerando planilha de Lista Aprovada no Drive...',
  LIMPAR_BANCO: 'Limpando cache operacional do banco...',
  ORGANIZAR_ABAS: 'Organizando abas da planilha...',
  REMOVER_VINCULO_ALUNO: 'Removendo vínculo salvo por NIS...',
  ESCANEAR_LISTAS_PILOTO: 'Sincronizando Listas Piloto no Google Drive...',
  APLICAR_ATUALIZACOES_LISTA_PILOTO: 'Gravando alterações nas Listas Piloto...',
  SALVAR_QUADRO_ESCOLAR: 'Salvando capacidades do Quadro Escolar...'
};

type GasActivityListener = (snapshot: GasActivitySnapshot) => void;
const gasActivityListeners = new Set<GasActivityListener>();
const activeGasRequests: Array<{ id: number; blocking: boolean; label: string }> = [];
let nextGasReqId = 1;

function emitGasActivity() {
  let blockingCount = 0;
  let currentLabel = '';
  for (let i = activeGasRequests.length - 1; i >= 0; i--) {
    if (activeGasRequests[i].blocking) {
      blockingCount += 1;
      if (!currentLabel) currentLabel = activeGasRequests[i].label;
    }
  }
  const snapshot: GasActivitySnapshot = {
    totalCount: activeGasRequests.length,
    blockingCount,
    currentLabel
  };
  gasActivityListeners.forEach((listener) => listener(snapshot));
}

export function subscribeGasActivity(listener: GasActivityListener): () => void {
  gasActivityListeners.add(listener);
  emitGasActivity();
  return () => {
    gasActivityListeners.delete(listener);
  };
}

export async function callGasApi<T = any>(
  action: string,
  payload: Record<string, any> = {},
  options?: { blocking?: boolean }
): Promise<T> {
  const apiKey = localStorage.getItem('SBF_GAS_API_SECRET') || '';
  const reqId = nextGasReqId++;
  const blocking =
    typeof options?.blocking === 'boolean'
      ? options.blocking
      : !NON_BLOCKING_ACTIONS.has(action);
  const label = ACTION_LABELS[action] || 'Processando solicitação no servidor...';

  activeGasRequests.push({ id: reqId, blocking, label });
  emitGasActivity();

  try {
    // 1. Tenta primeiro o Proxy Serverless da Vercel (/api/gas) quando em producao
    try {
      const proxyRes = await fetch('/api/gas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, payload, apiKey })
      });

      const contentType = proxyRes.headers.get('content-type') || '';
      if (proxyRes.ok && contentType.includes('application/json')) {
        const json = await proxyRes.json();
        if (!json.ok) {
          throw new Error(json.error || `Falha na action ${action}`);
        }
        return json.data as T;
      }
    } catch (err: any) {
      if (err?.message && !err.message.includes('Failed to fetch') && !err.message.includes('Unexpected token')) {
        throw err;
      }
    }

    // 2. Fallback direto para o Google Apps Script usando text/plain (evita preflight OPTIONS de CORS)
    const directUrl = getGasDirectUrl();
    if (!directUrl) {
      throw new Error(
        'URL da API do Google Apps Script nao configurada. Defina VITE_GAS_WEBAPP_URL no .env ou informe a URL /exec na aba Configuracoes.'
      );
    }
    const directRes = await fetch(directUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, payload, apiKey }),
      redirect: 'follow'
    });

    const text = await directRes.text();
    let parsed: any;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error(
        'Nao foi possivel ler a resposta JSON do Google Apps Script. Verifique se o deploy do Web App esta com acesso "Qualquer pessoa".'
      );
    }

    if (!parsed.ok) {
      throw new Error(parsed.error || `Erro ao executar ${action}`);
    }

    return parsed.data as T;
  } finally {
    const idx = activeGasRequests.findIndex((r) => r.id === reqId);
    if (idx >= 0) {
      activeGasRequests.splice(idx, 1);
    }
    emitGasActivity();
  }
}

export const gasApi = {
  getConfigPublica: () => callGasApi<ConfigPublica>('GET_CONFIG_PUBLICA'),
  bootstrapSistema: (anoReferencia?: number, periodoId?: string, pastaDiariosId?: string, abaCiclo = '') =>
    callGasApi<{
      ok: boolean;
      config: ConfigPublica;
      painel: any;
      dadosCiclo: any;
      vinculos: VinculoAluno[];
    }>('BOOTSTRAP_SISTEMA', {
      anoReferencia,
      periodoId,
      pastaDiariosId,
      abaCiclo,
      modoCompacto: true
    }),
  escanearPastaDiarios: (pastaDiariosId: string, anoReferencia: number) =>
    callGasApi('ESCANEAR_PASTA_DIARIOS', { pastaDiariosId, anoReferencia }),
  obterPainelOperacional: (anoReferencia: number, periodoId: string, pastaDiariosId: string) =>
    callGasApi('OBTER_PAINEL_OPERACIONAL', { anoReferencia, periodoId, pastaDiariosId }),
  prepararSistema: (anoReferencia: number, periodoId: string, pastaDiariosId: string) =>
    callGasApi('PREPARAR_SISTEMA', { anoReferencia, periodoId, pastaDiariosId }),
  atualizarIndiceDiarios: (anoReferencia: number, operacaoId: string, pastaDiariosId: string) =>
    callGasApi('ATUALIZAR_INDICE_DIARIOS', { anoReferencia, operacaoId, pastaDiariosId }),
  recriarIndiceDiarios: (anoReferencia: number, operacaoId: string, pastaDiariosId: string) =>
    callGasApi('RECRIAR_INDICE_DIARIOS', { anoReferencia, operacaoId, pastaDiariosId }),
  verificarCicloBolsa: (periodoId: string, anoReferencia: number) =>
    callGasApi('VERIFICAR_CICLO_BOLSA', { periodoId, anoReferencia }),
  iniciarProcessamento: (dadosEntrada: Record<string, any>) =>
    callGasApi('INICIAR_PROCESSAMENTO', dadosEntrada),
  continuarProcessamento: (processamentoId: string, operacaoId: string) =>
    callGasApi('CONTINUAR_PROCESSAMENTO', { processamentoId, operacaoId }),
  obterProgresso: (operacaoId: string) =>
    callGasApi('OBTER_PROGRESSO', { operacaoId }),
  obterDadosCiclo: (abaCiclo = '', modoCompacto = true) =>
    callGasApi('OBTER_DADOS_CICLO', { abaCiclo, modoCompacto }),
  buscarRevisaoAssistida: (dadosBusca: Record<string, any>) =>
    callGasApi('BUSCAR_REVISAO_ASSISTIDA', dadosBusca),
  buscarDadosDeclaracaoAluno: (dadosBusca: {
    nomeAluno?: string;
    turma?: string;
    serie?: string;
    numeroChamada?: string;
    arquivoId?: string;
    anoReferencia?: number;
  }) => callGasApi('BUSCAR_DADOS_DECLARACAO_ALUNO', dadosBusca),
  confirmarCorrecao: (dadosCorrecao: Record<string, any>) =>
    callGasApi('CONFIRMAR_CORRECAO', dadosCorrecao),
  salvarAjusteFrequencia: (dados: Record<string, any>) =>
    callGasApi('SALVAR_AJUSTE_FREQUENCIA', dados),
  registrarMovimentacaoAluno: (dados: PayloadMovimentacaoAluno) =>
    callGasApi('REGISTRAR_MOVIMENTACAO_ALUNO', dados),
  salvarConfiguracaoMvp2: (dados: {
    limiteSimilaridade?: number;
    limiteRevisao?: number;
    maxCandidatos: number;
  }) => callGasApi('SALVAR_CONFIGURACAO', dados),
  listarContextoEscolasAnos: () =>
    callGasApi('LISTAR_CONTEXTO_ESCOLAS_ANOS'),
  selecionarOuCriarEscola: (dados: {
    escolaId?: string;
    nomeEscola?: string;
    pastaDiariosId?: string;
    anoReferencia?: number;
    renomearEscolaAtual?: boolean;
  }) => callGasApi('SELECIONAR_OU_CRIAR_ESCOLA', dados),
  selecionarOuCriarAnoLetivo: (dados: {
    anoReferencia: number;
    copiarVinculosNis?: boolean;
  }) => callGasApi('SELECIONAR_OU_CRIAR_ANO_LETIVO', dados),
  zerarAnoLetivoCiclos: (dados: {
    anoReferencia?: number;
    manterVinculosNis?: boolean;
    manterDiariosIndexados?: boolean;
    arquivarBackup?: boolean;
  }) => callGasApi('ZERAR_ANO_LETIVO_CICLOS', dados),
  vincularIdsBancoEPastas: (dados: {
    bancoDadosId?: string;
    pastaAnoId?: string;
    pastaEscolaId?: string;
    pastaSaidaDadosId?: string;
    pastaDiariosId?: string;
    anoReferencia?: number;
  }) => callGasApi('VINCULAR_IDS_BANCO_E_PASTAS', dados),
  aprovarLista: (dados: Record<string, any>) =>
    callGasApi('APROVAR_LISTA', dados),
  limparBanco: (operacaoId: string) =>
    callGasApi('LIMPAR_BANCO', { operacaoId }),
  organizarAbas: () =>
    callGasApi('ORGANIZAR_ABAS'),
  listarVinculosAlunos: () =>
    callGasApi<{ ok: boolean; total: number; vinculos: VinculoAluno[] }>('LISTAR_VINCULOS_ALUNOS'),
  salvarVinculoAluno: (dados: Partial<VinculoAluno>) =>
    callGasApi('SALVAR_VINCULO_ALUNO', dados),
  removerVinculoAluno: (dados: { nis?: string; nomeBolsa?: string }) =>
    callGasApi('REMOVER_VINCULO_ALUNO', dados),
  escanearListasPiloto: (
    pastaListaPilotoId?: string,
    opcoes?: { blocking?: boolean }
  ) =>
    callGasApi<ResultadoEscanearListasPiloto>(
      'ESCANEAR_LISTAS_PILOTO',
      {
        pastaListaPilotoId: pastaListaPilotoId || ''
      },
      opcoes
    ),
  aplicarAtualizacoesListaPiloto: (dados: {
    atualizacoesPorTurma: Array<{
      planilhaId: string;
      nomeAba?: string;
      turmaExibicao?: string;
      reorganizarPorNr?: boolean;
      linhasRemover?: number[];
      mapaNrSedPorRa?: Record<string, number>;
      mapaNrSedPorNome?: Record<string, number>;
      mudancas: Array<{
        tipo?: string;
        modoEdicaoManual?: boolean;
        linhaPlanilha?: number;
        nr: number;
        nome: string;
        rm?: string;
        situacao?: string;
        dataMovimentacao?: string;
        dataNascimento?: string;
        ra?: string;
        direitoImagem?: string;
        observacoes?: string;
      }>;
    }>;
  }) => callGasApi('APLICAR_ATUALIZACOES_LISTA_PILOTO', dados),
  obterQuadroEscolar: () =>
    callGasApi<import('../types/sbf').ResultadoQuadroEscolarConfig>('OBTER_QUADRO_ESCOLAR'),
  salvarQuadroEscolar: (dados: {
    itens: import('../types/sbf').ItemCapacidadeQuadroEscolar[];
  }) => callGasApi<import('../types/sbf').ResultadoQuadroEscolarConfig>('SALVAR_QUADRO_ESCOLAR', dados)
};
