import React, { useState, useEffect, useMemo } from 'react';
import {
  LayoutDashboard,
  FolderSearch,
  FileUp,
  ClipboardCheck,
  Settings,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Search,
  Printer,
  Copy,
  Check,
  ChevronDown,
  FolderOpen,
  FileSpreadsheet,
  Sparkles,
  Trash2,
  Link2,
  Edit3,
  School,
  Calendar,
  Plus,
  RotateCcw,
  Zap,
  FileText,
  Grid,
  UserCheck,
  ArrowLeft,
  ArrowRight,
  X
} from 'lucide-react';
import {
  gasApi,
  GasActivitySnapshot,
  getGasDirectUrl,
  setGasDirectUrl,
  subscribeGasActivity
} from './services/gasApi';
import DeclaracaoFaltasView from './components/DeclaracaoFaltasView';
import { DeclaracoesEscolaresView } from './components/DeclaracoesEscolaresView';
import { AjudaConfigFlutuante } from './components/AjudaConfigFlutuante';
import { GlobalLoadingOverlay } from './components/GlobalLoadingOverlay';
import {
  ListaPilotoHeaderState,
  ListaPilotoSedView,
  SubTabListaPilotoId
} from './components/ListaPilotoSedView';
import {
  extrairAlunosDeArquivoPdfNoCliente,
  extrairAlunosDeTextoBolsa,
  extrairIdPastaDrive
} from './services/pdfExtractor';
import {
  AlunoExtraidoPdf,
  ConfigPublica,
  TipoMovimentacaoAluno,
  TurmaListaPilotoDrive,
  VinculoAluno
} from './types/sbf';

type ModuleId = 'bolsaFamilia' | 'declaracoes' | 'listaPiloto';

type ScreenId =
  | 'painel'
  | 'diarios'
  | 'processamento'
  | 'conferencia'
  | 'declaracao'
  | 'declaracaoMatricula'
  | 'declaracaoTransferencia'
  | 'declaracaoConclusao'
  | 'listaPiloto'
  | 'configuracoes';
type TabCicloId =
  | 'pendencias'
  | 'abaixoLimite'
  | 'movimentacoes'
  | 'conferidos'
  | 'vinculos'
  | 'historico';

const PASTA_SAIDA_UNICA_URL =
  (import.meta as any).env?.VITE_PASTA_SAIDA_DADOS_URL ||
  'https://drive.google.com/drive/my-drive';

const STALE_TIME_MS = 5 * 60 * 1000; // 5 minutos (Stale-While-Revalidate)

function classificarEtapaDiarioCliente(
  diario: any,
  nomeEscolaAtiva = ''
): 'INFANTIL' | 'FUNDAMENTAL' | 'ESPECIAL' {
  if (diario?.Etapa === 'INFANTIL' || diario?.Etapa === 'FUNDAMENTAL' || diario?.Etapa === 'ESPECIAL') {
    return diario.Etapa;
  }
  const nomeEscolaNorm = String(nomeEscolaAtiva || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/^(EM|E\.M\.|ESCOLA\s+MUNICIPAL)\s+/g, '')
    .trim();

  let nome = String(diario?.Nome || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();

  if (nomeEscolaNorm) {
    nome = nome.split(nomeEscolaNorm).join(' ').trim();
  }

  if (/\bAEE\b|\bEDUCACAO\s+FISICA\b/.test(nome)) {
    return 'ESPECIAL';
  }
  if (/\b[1-9]\s*(O|º|°)?\s*(ANO|SERIE)\b/.test(nome)) {
    return 'FUNDAMENTAL';
  }
  if (
    /\b(JARDIM|JD|MATERNAL|BERCARIO|CRECHE)\b/.test(nome) ||
    /\bPRE\s*[-–]?\s*(I|II|1|2|ESCOLA)\b/.test(nome) ||
    /\b(EDUCACAO|ED\.?)\s+INFANTIL\b/.test(nome)
  ) {
    return 'INFANTIL';
  }
  return 'FUNDAMENTAL';
}

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('bolsaFamilia');
  const [activeScreen, setActiveScreen] = useState<ScreenId>('painel');
  const [subTabListaPiloto, setSubTabListaPiloto] = useState<SubTabListaPilotoId>('conferencia');
  const [listaPilotoHeaderState, setListaPilotoHeaderState] =
    useState<ListaPilotoHeaderState | null>(null);
  const [turmasPilotoGlobal, setTurmasPilotoGlobal] = useState<TurmaListaPilotoDrive[]>(() => {
    try {
      const cached = sessionStorage.getItem('SBF_CACHE_TURMAS_PILOTO_V1');
      if (cached) return JSON.parse(cached);
    } catch {}
    return [];
  });
  const [alunoDeclaracaoEscolarInicial, setAlunoDeclaracaoEscolarInicial] = useState<{
    nome: string;
    ra?: string;
    dataNascimento?: string;
    turma?: string;
  } | null>(null);

  useEffect(() => {
    if (turmasPilotoGlobal.length === 0) {
      gasApi
        .escanearListasPiloto(undefined, { blocking: false })
        .then((resp) => {
          if (resp?.configurado && resp.turmas?.length) {
            setTurmasPilotoGlobal(resp.turmas);
            try {
              sessionStorage.setItem(
                'SBF_CACHE_TURMAS_PILOTO_V1',
                JSON.stringify(resp.turmas)
              );
              sessionStorage.setItem(
                'SBF_CACHE_TURMAS_PILOTO_META_V1',
                JSON.stringify({
                  savedAt: Date.now(),
                  pastaNome: resp.pastaNome || 'Pasta de Listas Piloto',
                  pastaUrl: resp.pastaUrl || '',
                  pastaListaPilotoId: resp.pastaListaPilotoId || ''
                })
              );
            } catch {}
          }
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (
      activeScreen === 'declaracao' ||
      activeScreen === 'declaracaoMatricula' ||
      activeScreen === 'declaracaoTransferencia' ||
      activeScreen === 'declaracaoConclusao'
    ) {
      setActiveModule('declaracoes');
    } else if (activeScreen === 'listaPiloto') {
      setActiveModule('listaPiloto');
    } else if (
      activeScreen === 'painel' ||
      activeScreen === 'processamento' ||
      activeScreen === 'conferencia' ||
      activeScreen === 'configuracoes'
    ) {
      setActiveModule('bolsaFamilia');
    }
  }, [activeScreen]);

  function selecionarModuloPrincipal(mod: ModuleId) {
    setActiveModule(mod);
    if (mod === 'bolsaFamilia') {
      if (
        activeScreen === 'declaracao' ||
        activeScreen === 'declaracaoMatricula' ||
        activeScreen === 'declaracaoTransferencia' ||
        activeScreen === 'declaracaoConclusao' ||
        activeScreen === 'listaPiloto'
      ) {
        setActiveScreen('painel');
      }
    } else if (mod === 'declaracoes') {
      if (
        activeScreen !== 'declaracao' &&
        activeScreen !== 'declaracaoMatricula' &&
        activeScreen !== 'declaracaoTransferencia' &&
        activeScreen !== 'declaracaoConclusao'
      ) {
        setActiveScreen('declaracaoMatricula');
      }
    } else if (mod === 'listaPiloto') {
      setActiveScreen('listaPiloto');
    }
  }
  const [config, setConfig] = useState<ConfigPublica | null>(null);
  const [pastaDiariosInput, setPastaDiariosInput] = useState<string>('');
  const [periodoId, setPeriodoId] = useState<string>('ABR_MAI');
  const [anoReferencia, setAnoReferencia] = useState<number>(new Date().getFullYear());

  const [painelOp, setPainelOp] = useState<any>(null);
  const [dadosCiclo, setDadosCiclo] = useState<any>(null);
  const [abaCicloSelecionada, setAbaCicloSelecionada] = useState<string>('');
  const [vinculos, setVinculos] = useState<VinculoAluno[]>([]);

  const [busyMessage, setBusyMessage] = useState<string>('');
  const [gasActivity, setGasActivity] = useState<GasActivitySnapshot>({
    totalCount: 0,
    blockingCount: 0,
    currentLabel: ''
  });
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successBanner, setSuccessBanner] = useState<string>('');

  // Menus no Header
  const [menuCiclosOpen, setMenuCiclosOpen] = useState(false);
  const [menuAprovadasOpen, setMenuAprovadasOpen] = useState(false);

  // Estado Diarios e Base
  const [statusScanDiarios, setStatusScanDiarios] = useState<any>(null);
  const [progressoIndice, setProgressoIndice] = useState<any>(null);

  // Estado Novo Processamento (PDF)
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfBase64, setPdfBase64] = useState<string>('');
  const [pdfInputKey, setPdfInputKey] = useState<number>(0);
  const [textoManual, setTextoManual] = useState<string>('');
  const [alunosPreview, setAlunosPreview] = useState<AlunoExtraidoPdf[]>([]);
  const [etapaProcessamento, setEtapaProcessamento] = useState<any>(null);
  const [filtroBuscaDiarios, setFiltroBuscaDiarios] = useState<string>('');
  const [ajudaConfigAberta, setAjudaConfigAberta] = useState<string | null>(null);

  function toggleAjudaConfig(id: string) {
    setAjudaConfigAberta((atual) => (atual === id ? null : id));
  }

  // Estado Mesa de Conferencia & Split-View Revisao
  const [activeTabCiclo, setActiveTabCiclo] = useState<TabCicloId>('pendencias');
  const [filtroBuscaTabela, setFiltroBuscaTabela] = useState<string>('');
  const [filtroTipoPendencia, setFiltroTipoPendencia] = useState<
    'TODAS' | 'NAO_ENCONTRADO' | 'REVISAR'
  >('TODAS');
  const [filtroLancadosAbaixo, setFiltroLancadosAbaixo] = useState<
    'TODOS' | 'PENDENTES' | 'LANCADOS'
  >('TODOS');
  const [filtroLancadosMov, setFiltroLancadosMov] = useState<
    'TODOS' | 'PENDENTES' | 'LANCADOS'
  >('TODOS');
  const [filtroStatusConferidos, setFiltroStatusConferidos] = useState<
    'TODOS' | 'OK' | 'ABAIXO'
  >('TODOS');
  const [filtroBuscaVinculos, setFiltroBuscaVinculos] = useState<string>('');
  const [lancadosMap, setLancadosMap] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('SBF_LANCADOS_MAP') || '{}');
    } catch {
      return {};
    }
  });
  const [copiedNis, setCopiedNis] = useState<string>('');

  // Edicao inline Frequencia (Abaixo do Limite / Conferidos)
  const [editandoLinhaKey, setEditandoLinhaKey] = useState<string>('');
  const [formAjuste, setFormAjuste] = useState({
    presencasMes1: 0,
    faltasMes1: 0,
    presencasMes2: 0,
    faltasMes2: 0,
    observacao: ''
  });

  // Split-View Revisao Assistida
  const [alunoRevisaoSel, setAlunoRevisaoSel] = useState<any>(null);
  const [alunoRevinculacaoOrigem, setAlunoRevinculacaoOrigem] = useState<{
    origemTab: TabCicloId;
    labelOrigem: string;
  } | null>(null);
  const [buscaRevNome, setBuscaRevNome] = useState<string>('');
  const [buscaRevSerie, setBuscaRevSerie] = useState<string>('');
  const [buscaRevTurma, setBuscaRevTurma] = useState<string>('');
  const [buscaRevChamada, setBuscaRevChamada] = useState<string>('');
  const [buscaRevObs, setBuscaRevObs] = useState<string>('');
  const [candidatosRevisao, setCandidatosRevisao] = useState<any[]>([]);
  const [candidatoSelIndex, setCandidatoSelIndex] = useState<number>(0);
  const [buscandoRevisao, setBuscandoRevisao] = useState<boolean>(false);
  const [buscaRevRealizada, setBuscaRevRealizada] = useState<boolean>(false);
  const [ajusteDiretoPendenciaAberto, setAjusteDiretoPendenciaAberto] = useState<boolean>(false);
  const [formAjustePendencia, setFormAjustePendencia] = useState({
    turma: '',
    presencasMes1: 0,
    faltasMes1: 0,
    presencasMes2: 0,
    faltasMes2: 0,
    observacao: ''
  });

  // Modal de Excecao / Movimentacao / Aluno Transferido
  const [modalMovAluno, setModalMovAluno] = useState<any>(null);
  const [formMov, setFormMov] = useState<{
    tipoMovimentacao: TipoMovimentacaoAluno;
    dataMovimentacao: string;
    escolaDestino: string;
    turma: string;
    presencasMes1: number;
    faltasMes1: number;
    presencasMes2: number;
    faltasMes2: number;
    observacao: string;
    memorizarVinculoNis: boolean;
  }>({
    tipoMovimentacao: 'TRANSFERIDO_ESCOLA',
    dataMovimentacao: '',
    escolaDestino: '',
    turma: '',
    presencasMes1: 0,
    faltasMes1: 0,
    presencasMes2: 0,
    faltasMes2: 0,
    observacao: '',
    memorizarVinculoNis: true
  });

  // Configuracoes + Gestao Multi-Escola e Multi-Ano
  const [limiteSimilaridade, setLimiteSimilaridade] = useState<number>(0.82);
  const [maxCandidatos, setMaxCandidatos] = useState<number>(5);
  const [gasUrlInput, setGasUrlInput] = useState<string>(getGasDirectUrl());
  const [menuEscolasOpen, setMenuEscolasOpen] = useState(false);
  const [menuAnosOpen, setMenuAnosOpen] = useState(false);
  const [novaEscolaNome, setNovaEscolaNome] = useState<string>('');
  const [novaEscolaPastaDiarios, setNovaEscolaPastaDiarios] = useState<string>('');
  const [renomearEscolaInput, setRenomearEscolaInput] = useState<string>('');
  const [novoAnoInput, setNovoAnoInput] = useState<number>(new Date().getFullYear() + 1);
  const [copiarVinculosNovoAno, setCopiarVinculosNovoAno] = useState<boolean>(true);
  const [manterVinculosZerar, setManterVinculosZerar] = useState<boolean>(true);
  const [manterDiariosZerar, setManterDiariosZerar] = useState<boolean>(false);
  const [arquivarBackupZerar, setArquivarBackupZerar] = useState<boolean>(true);
  const [manualBancoIdInput, setManualBancoIdInput] = useState<string>('');
  const [manualPastaAnoIdInput, setManualPastaAnoIdInput] = useState<string>('');
  const [manualPastaEscolaIdInput, setManualPastaEscolaIdInput] = useState<string>('');
  const [manualPastaSaidaIdInput, setManualPastaSaidaIdInput] = useState<string>('');
  const [alunoDeclaracaoInicial, setAlunoDeclaracaoInicial] = useState<{
    nome: string;
    turma: string;
    ra?: string;
  } | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeGasActivity(setGasActivity);
    carregarInicial();
    return unsubscribe;
  }, []);

  function aplicarDadosBootstrap(boot: any) {
    if (!boot) return;
    const cfg = boot.config;
    if (cfg) {
      setConfig(cfg);
      setPastaDiariosInput(cfg.pastaDiariosId || '');
      setManualBancoIdInput(cfg.infoAnoAtivo?.bancoDadosId || '');
      setManualPastaAnoIdInput(cfg.infoAnoAtivo?.pastaAnoId || '');
      setManualPastaEscolaIdInput(cfg.escolaAtiva?.pastaEscolaId || '');
      setManualPastaSaidaIdInput(cfg.pastaSaidaDadosId || '');
      if (cfg.anoAtivo || cfg.anoAtual) {
        setAnoReferencia(Number(cfg.anoAtivo || cfg.anoAtual));
      }
      if (cfg.escolaAtiva?.nome) {
        setRenomearEscolaInput(cfg.escolaAtiva.nome);
      }
      if (cfg.periodosBolsaFamilia?.length) {
        setPeriodoId(cfg.periodosBolsaFamilia[1]?.id || cfg.periodosBolsaFamilia[0].id);
      }
    }
    if (boot.painel) setPainelOp(boot.painel);
    if (boot.vinculos) setVinculos(boot.vinculos);
    if (boot.dadosCiclo) {
      setDadosCiclo(boot.dadosCiclo);
      const nomeAba = boot.dadosCiclo?.cicloAtivo?.nomeAba || '';
      setAbaCicloSelecionada(nomeAba);
      if (nomeAba) {
        try {
          sessionStorage.setItem(
            `SBF_CICLO_CACHE_V1_${nomeAba}`,
            JSON.stringify({ savedAt: Date.now(), data: boot.dadosCiclo })
          );
        } catch {
          // ignore quota
        }
      }
      if (boot.dadosCiclo?.configuracao) {
        const simCfg = boot.dadosCiclo.configuracao.similaridade || boot.dadosCiclo.configuracao;
        setLimiteSimilaridade(
          Number(simCfg.limiteRevisao || simCfg.limiteSimilaridade || 0.82)
        );
        setMaxCandidatos(Number(simCfg.maxCandidatos || 5));
      }
    }
  }

  async function carregarInicial(forcarRede = false) {
    setErrorMessage('');
    let temCacheLocal = false;
    let cacheFresco = false;

    if (!forcarRede) {
      try {
        const cachedRaw = sessionStorage.getItem('SBF_BOOTSTRAP_CACHE_V1');
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          const payload = parsed?.data || parsed;
          const savedAt = Number(parsed?.savedAt || 0);
          aplicarDadosBootstrap(payload);
          temCacheLocal = true;
          cacheFresco = savedAt > 0 && Date.now() - savedAt < STALE_TIME_MS;
        }
      } catch {
        // ignore cache parse error
      }
    }

    if (!temCacheLocal) {
      setBusyMessage('Carregando sistema SBF Panorama (Bootstrap Unificado)...');
    }

    try {
      const boot = await gasApi.bootstrapSistema(anoReferencia, periodoId, '', '');
      aplicarDadosBootstrap(boot);
      try {
        sessionStorage.setItem(
          'SBF_BOOTSTRAP_CACHE_V1',
          JSON.stringify({ savedAt: Date.now(), data: boot })
        );
      } catch {
        // ignore quota
      }
    } catch (err: any) {
      if (!temCacheLocal && !cacheFresco) {
        setErrorMessage(err?.message || 'Erro ao inicializar comunicação com o Apps Script.');
      }
    } finally {
      setBusyMessage('');
    }
  }

  async function recarregarDadosCiclo(
    abaAlvo?: string,
    usarCacheInstantaneo = false,
    silencioso = false
  ) {
    const aba = typeof abaAlvo === 'string' ? abaAlvo : abaCicloSelecionada;
    if (!silencioso) {
      setErrorMessage('');
    }

    let exibiuCache = false;
    if (usarCacheInstantaneo && aba) {
      try {
        const cachedCiclo = sessionStorage.getItem(`SBF_CICLO_CACHE_V1_${aba}`);
        if (cachedCiclo) {
          const parsed = JSON.parse(cachedCiclo);
          const dataCiclo = parsed?.data || parsed;
          setDadosCiclo(dataCiclo);
          setAbaCicloSelecionada(aba);
          exibiuCache = true;
        }
      } catch {
        // ignore
      }
    }

    if (!exibiuCache && !silencioso) {
      setBusyMessage('Atualizando dados do ciclo...');
    }

    try {
      const dados = await gasApi.obterDadosCiclo(aba, true);
      setDadosCiclo(dados);
      const nomeAbaReal = dados?.cicloAtivo?.nomeAba || aba;
      setAbaCicloSelecionada(nomeAbaReal || '');
      if (nomeAbaReal) {
        try {
          sessionStorage.setItem(
            `SBF_CICLO_CACHE_V1_${nomeAbaReal}`,
            JSON.stringify({ savedAt: Date.now(), data: dados })
          );
        } catch {
          // ignore quota
        }
      }
    } catch (err: any) {
      if (!silencioso) {
        setErrorMessage(err?.message || 'Falha ao carregar dados do ciclo.');
      }
    } finally {
      if (!silencioso) {
        setBusyMessage('');
      }
    }
  }

  async function handleAlternarEscola(escolaId: string, nomeEscola?: string, pastaDiarios?: string, renomear = false) {
    setMenuEscolasOpen(false);
    setBusyMessage(
      renomear
        ? `Renomeando escola ativa e atualizando pasta no Google Drive...`
        : `Alternando para a escola "${nomeEscola || escolaId}" e organizando pasta exclusiva...`
    );
    setErrorMessage('');
    setSuccessBanner('');
    try {
      const res = await gasApi.selecionarOuCriarEscola({
        escolaId,
        nomeEscola,
        pastaDiariosId: pastaDiarios,
        anoReferencia,
        renomearEscolaAtual: renomear
      });
      sessionStorage.removeItem('SBF_BOOTSTRAP_CACHE_V1');
      if (res?.config) {
        setConfig(res.config);
      }
      setSuccessBanner(res?.mensagem || 'Escola atualizada com sucesso!');
      setNovaEscolaNome('');
      setNovaEscolaPastaDiarios('');
      await carregarInicial(true);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao alternar/configurar escola.');
    } finally {
      setBusyMessage('');
    }
  }

  async function handleAlternarAnoLetivo(anoAlvo: number, copiarVinculos = true) {
    setMenuAnosOpen(false);
    setBusyMessage(`Abrindo Banco de Dados e Pasta do Ano Letivo ${anoAlvo}...`);
    setErrorMessage('');
    setSuccessBanner('');
    try {
      const res = await gasApi.selecionarOuCriarAnoLetivo({
        anoReferencia: anoAlvo,
        copiarVinculosNis: copiarVinculos
      });
      setAnoReferencia(anoAlvo);
      sessionStorage.removeItem('SBF_BOOTSTRAP_CACHE_V1');
      if (res?.config) {
        setConfig(res.config);
      }
      setSuccessBanner(res?.mensagem || `Ano letivo ${anoAlvo} selecionado!`);
      await carregarInicial(true);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao alternar ano letivo.');
    } finally {
      setBusyMessage('');
    }
  }

  async function handleVincularIdsManuais() {
    if (
      !manualBancoIdInput.trim() &&
      !manualPastaAnoIdInput.trim() &&
      !manualPastaEscolaIdInput.trim() &&
      !manualPastaSaidaIdInput.trim()
    ) {
      setErrorMessage(
        'Informe ao menos um ID ou link (Banco de Dados, Pasta do Ano ou Pasta da Escola).'
      );
      return;
    }

    setBusyMessage('Validando acesso e vinculando IDs de Banco de Dados e Pastas...');
    setErrorMessage('');
    setSuccessBanner('');
    try {
      const res = await gasApi.vincularIdsBancoEPastas({
        bancoDadosId: manualBancoIdInput.trim(),
        pastaAnoId: manualPastaAnoIdInput.trim(),
        pastaEscolaId: manualPastaEscolaIdInput.trim(),
        pastaSaidaDadosId: manualPastaSaidaIdInput.trim(),
        anoReferencia
      });
      sessionStorage.clear();
      if (res?.config) {
        setConfig(res.config);
      }
      setSuccessBanner(res?.mensagem || 'IDs vinculados com sucesso! Recarregando dados...');
      await carregarInicial(true);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao vincular IDs de banco de dados e pastas.');
    } finally {
      setBusyMessage('');
    }
  }

  async function handleZerarAnoLetivo() {
    const nomeEscola = config?.escolaAtiva?.nome || 'Escola Ativa';
    const confirma = window.confirm(
      `ATENÇÃO: Deseja zerar todos os ciclos bimestrais do ano ${anoReferencia} da escola "${nomeEscola}" para iniciar novos ciclos do zero?\n\n` +
        (arquivarBackupZerar
          ? '• Uma cópia completa de backup será salva na subpasta Historico_Arquivado.\n'
          : '') +
        (manterVinculosZerar
          ? '• A memória permanente de Vínculos por NIS será preservada.\n'
          : '• A tabela de Vínculos por NIS também será limpa.\n')
    );
    if (!confirma) return;

    setBusyMessage(`Zerando ciclos do ano ${anoReferencia} e preparando novo ciclo limpo...`);
    setErrorMessage('');
    setSuccessBanner('');
    try {
      const res = await gasApi.zerarAnoLetivoCiclos({
        anoReferencia,
        manterVinculosNis: manterVinculosZerar,
        manterDiariosIndexados: manterDiariosZerar,
        arquivarBackup: arquivarBackupZerar
      });
      sessionStorage.clear();
      setSuccessBanner(res?.mensagem || `Ano ${anoReferencia} zerado com sucesso!`);
      await carregarInicial(true);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao zerar informações do ano letivo.');
    } finally {
      setBusyMessage('');
    }
  }

  async function carregarVinculos() {
    try {
      const res = await gasApi.listarVinculosAlunos();
      setVinculos(res?.vinculos || []);
    } catch {
      // silencioso
    }
  }

  // ============================================================================
  // Acao: Escanear Pasta de Diarios pelo Link/ID
  // ============================================================================
  async function handleEscanearPastaDiarios() {
    if (!pastaDiariosInput.trim()) {
      setErrorMessage('Cole o link ou ID da pasta do Google Drive onde estão os diários.');
      return;
    }
    setBusyMessage('Escaneando pasta de diários no Google Drive...');
    setErrorMessage('');
    setSuccessBanner('');
    try {
      const status = await gasApi.escanearPastaDiarios(pastaDiariosInput.trim(), anoReferencia);
      setStatusScanDiarios(status);
      if (status?.pastaDiariosId) {
        setPastaDiariosInput(status.pastaDiariosId);
      }
      if (status?.painel) {
        setPainelOp(status.painel);
      }
      const total = status?.confirmacaoLeituraDiarios?.totalDiariosNaPasta ?? 0;
      setSuccessBanner(
        `Pasta escaneada com sucesso${status?.pastaDiariosNome ? ` (${status.pastaDiariosNome})` : ''}: ${total} diário(s) suportado(s) encontrado(s).`
      );
      invalidarCacheBootstrapLocal();
      await recarregarDadosCiclo();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao escanear a pasta dos diários.');
    } finally {
      setBusyMessage('');
    }
  }

  // ============================================================================
  // Acao: Atualizar ou Recriar Indice em Lotes
  // ============================================================================
  async function handleAtualizarIndiceLotes(reiniciar: boolean) {
    setBusyMessage(
      reiniciar
        ? 'Recriando índice leve dos diários em lotes...'
        : 'Atualizando índice leve dos diários em lotes...'
    );
    setErrorMessage('');
    let continuarLoop = true;
    let primeiraRodada = reiniciar;

    try {
      while (continuarLoop) {
        const opId = `IND_${Date.now()}`;
        const res = primeiraRodada
          ? await gasApi.recriarIndiceDiarios(anoReferencia, opId, pastaDiariosInput)
          : await gasApi.atualizarIndiceDiarios(anoReferencia, opId, pastaDiariosInput);

        primeiraRodada = false;
        setProgressoIndice(res);

        const pendentesReais =
          typeof res.arquivosPendentesRestantesEstimados !== 'undefined'
            ? Number(res.arquivosPendentesRestantesEstimados || 0)
            : Number(res.arquivosRestantesEstimados || 0);

        if (!res.concluido && (res.arquivosRestantesEstimados || 0) > 0 && (pendentesReais > 0 || res.interrompido)) {
          setBusyMessage(`Indexando diários... Restantes estimados: ${pendentesReais}`);
          await new Promise((r) => setTimeout(r, 1200));
        } else {
          continuarLoop = false;
        }
      }
      setSuccessBanner('Índice de diários atualizado!');
      invalidarCacheBootstrapLocal();
      const painel = await gasApi.obterPainelOperacional(anoReferencia, periodoId, pastaDiariosInput);
      setPainelOp(painel);
      await recarregarDadosCiclo();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Erro durante atualização do índice.');
    } finally {
      setBusyMessage('');
    }
  }

  // ============================================================================
  // Acao: Upload de PDF e Pre-visualizacao Instantanea no Navegador
  // ============================================================================
  async function handleSelecionarPdf(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfFile(file);
    setBusyMessage('Lendo PDF instantaneamente no navegador...');
    setErrorMessage('');
    try {
      const resultado = await extrairAlunosDeArquivoPdfNoCliente(file);
      setPdfBase64(resultado.base64);
      setAlunosPreview(resultado.alunos);
      if (resultado.alunos.length > 0) {
        setSuccessBanner(`${resultado.alunos.length} aluno(s) extraído(s) instantaneamente do PDF! Confira a prévia abaixo antes de iniciar.`);
      } else {
        setSuccessBanner('PDF carregado. A extração será feita via conversão OCR/Docs no servidor durante o processamento.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Erro ao ler o PDF.');
    } finally {
      setBusyMessage('');
    }
  }

  function handleTextoManualChange(valor: string) {
    setTextoManual(valor);
    if (!pdfFile) {
      setAlunosPreview(extrairAlunosDeTextoBolsa(valor));
    }
  }

  // ============================================================================
  // Acao: Iniciar e Continuar Processamento em Lotes
  // ============================================================================
  async function handleIniciarConferencia() {
    if (!pdfBase64 && !textoManual.trim() && alunosPreview.length === 0) {
      setErrorMessage('Selecione um arquivo PDF do Bolsa Família ou cole os nomes manualmente.');
      return;
    }

    setBusyMessage('Verificando ciclo no banco de dados...');
    setErrorMessage('');
    setSuccessBanner('');

    try {
      const check = await gasApi.verificarCicloBolsa(periodoId, anoReferencia);
      let substituirCicloExistente = false;

      if (check?.existe) {
        const confirma = window.confirm(
          `Já existe a aba oficial "${check.nomeAba}" com ${check.totalRegistros || 0} registro(s).\n\nDeseja substituir os dados deste ciclo pelo novo processamento?`
        );
        if (!confirma) {
          setBusyMessage('');
          return;
        }
        substituirCicloExistente = true;
      }

      const operacaoId = `PROC_${Date.now()}`;
      setBusyMessage('Etapa 1/6 — Iniciando leitura da lista e preparando varredura...');

      const entradaPayload: Record<string, any> = {
        operacaoId,
        periodoId,
        anoReferencia,
        pastaDiariosId: pastaDiariosInput.trim(),
        substituirCicloExistente,
        textoManual: textoManual.trim()
      };

      if (alunosPreview.length > 0) {
        entradaPayload.alunos = alunosPreview;
        entradaPayload.fonteEntrada = pdfFile ? `PDF (${pdfFile.name})` : 'Texto manual';
      }
      if (pdfFile && pdfBase64) {
        entradaPayload.pdf = {
          nome: pdfFile.name,
          mimeType: pdfFile.type || 'application/pdf',
          conteudoBase64: pdfBase64
        };
      }

      let estado = await gasApi.iniciarProcessamento(entradaPayload);
      setEtapaProcessamento(estado);

      while (estado && estado.parcial && estado.continuar) {
        const pendentes = estado?.estatisticasEtapas?.frequenciasPendentes ?? '?';
        const calculadas = estado?.estatisticasEtapas?.frequenciasCache ?? 0;
        setBusyMessage(
          `Varrendo diários da escola em lotes... (${calculadas} candidato(s) calculado(s) | ${pendentes} diário(s) restante(s))`
        );
        await new Promise((r) => setTimeout(r, 700));
        estado = await gasApi.continuarProcessamento(estado.processamentoId, operacaoId);
        setEtapaProcessamento(estado);
      }

      setSuccessBanner(
        `Conferência concluída com sucesso! Aba oficial gerada: ${estado?.abaCiclo || ''}`
      );
      invalidarCacheBootstrapLocal();
      await recarregarDadosCiclo(estado?.abaCiclo || '');
      trocarAbaCiclo('pendencias');
      setActiveScreen('conferencia');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha durante o processamento da lista.');
    } finally {
      setBusyMessage('');
    }
  }

  // ============================================================================
  // Dados derivados para as telas
  // ============================================================================
  const diariosRows: any[] = useMemo(() => {
    return dadosCiclo?.visoes?.diarios?.rows || [];
  }, [dadosCiclo]);

  const turmasConhecidas: string[] = useMemo(() => {
    const setTurmas = new Set<string>();
    diariosRows.forEach((d) => {
      const nome = String(d.Nome || '')
        .replace(/\.xlsx?$/i, '')
        .replace(/^DIARIO\s+(DE\s+CLASSE\s*)?[-–]?\s*/i, '')
        .trim();
      if (nome) setTurmas.add(nome);
    });
    return Array.from(setTurmas).sort();
  }, [diariosRows]);

  function invalidarCacheBootstrapLocal() {
    try {
      sessionStorage.removeItem('SBF_BOOTSTRAP_CACHE_V1');
    } catch {
      // ignore storage error
    }
  }

  function obterChaveAlunoCiclo(item: any): string {
    if (!item) return '';
    const ordem = String(item['Ordem original'] ?? '').trim();
    const nis = String(item['NIS Bolsa Familia'] ?? '')
      .replace(/\D/g, '')
      .trim();
    const nome = String(item['Nome no Bolsa Familia'] ?? '')
      .trim()
      .toUpperCase();
    const nasc = String(item['Dt. Nasc. Bolsa Familia'] ?? '').trim();
    return [ordem, nis, nome, nasc].join('|');
  }

  function obterChaveLancado(tipo: 'MOV' | 'ABAIXO', row: any): string {
    return `${abaCicloSelecionada || 'CICLO'}|${tipo}|${obterChaveAlunoCiclo(row)}`;
  }

  function obterChaveLancadoLegada(tipo: 'MOV' | 'ABAIXO', row: any, idx: number): string {
    const base = row['NIS Bolsa Familia'] || row['Nome no Bolsa Familia'] || '';
    return tipo === 'MOV' ? `MOV_${base}_${idx}` : `${base}_${idx}`;
  }

  function estaMarcadoLancado(tipo: 'MOV' | 'ABAIXO', row: any, idx: number): boolean {
    const chaveNova = obterChaveLancado(tipo, row);
    if (Object.prototype.hasOwnProperty.call(lancadosMap, chaveNova)) {
      return !!lancadosMap[chaveNova];
    }
    const chaveLegada = obterChaveLancadoLegada(tipo, row, idx);
    return !!lancadosMap[chaveLegada];
  }

  function alternarLancado(tipo: 'MOV' | 'ABAIXO', row: any, idx: number) {
    const chaveNova = obterChaveLancado(tipo, row);
    const chaveLegada = obterChaveLancadoLegada(tipo, row, idx);
    const atual = estaMarcadoLancado(tipo, row, idx);
    const novo = { ...lancadosMap, [chaveNova]: !atual };
    if (Object.prototype.hasOwnProperty.call(novo, chaveLegada)) {
      delete novo[chaveLegada];
    }
    setLancadosMap(novo);
    try {
      localStorage.setItem('SBF_LANCADOS_MAP', JSON.stringify(novo));
    } catch {
      // ignore storage quota
    }
  }

  function inferirTipoMovimentacaoExistente(aluno: any): TipoMovimentacaoAluno {
    const texto = [
      aluno?.['Situacao do aluno'],
      aluno?.['Status do percentual'],
      aluno?.['Situacao do processamento'],
      aluno?.['Observacao'],
      aluno?.['Observacoes']
    ]
      .filter(Boolean)
      .join(' ')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();

    if (/PARCIAL/.test(texto)) return 'TRANSFERIDO_PARCIAL';
    if (/REMANEJAD/.test(texto)) return 'REMANEJADO_INTERNO';
    if (/NAO\s+PERTENCE|OUTRA\s+UE|VINCULO\s+DE\s+OUTRA/.test(texto)) {
      return 'NAO_PERTENCE_UE';
    }
    if (/ABANDON|EVAS|DESIST|\bNCOM\b/.test(texto)) return 'ABANDONO_EVASAO';
    if (/ATESTAD|MEDIC|AFASTAMENT|JUSTIFICAD/.test(texto)) return 'ATESTADO_JUSTIFICADO';

    const temFrequenciaRegistrada =
      Number(aluno?.['Presencas Mes 1'] || 0) > 0 ||
      Number(aluno?.['Faltas Mes 1'] || 0) > 0 ||
      Number(aluno?.['Presencas Mes 2'] || 0) > 0 ||
      Number(aluno?.['Faltas Mes 2'] || 0) > 0;

    if (/TRANSFERID/.test(texto) && temFrequenciaRegistrada) {
      return 'TRANSFERIDO_PARCIAL';
    }
    return 'TRANSFERIDO_ESCOLA';
  }

  function limparTagsMovimentacaoObservacao(texto: string): string {
    return String(texto || '')
      .replace(/\[MOVIMENTA[ÇC][AÃ]O:[^\]]*\]\s*/gi, '')
      .replace(/^(?:\s*[|;\-–]+\s*)+/, '')
      .trim();
  }

  function ehCasoDadosIncompletos(aluno: any): boolean {
    if (!aluno) return false;
    const texto = [
      aluno['Situacao do processamento'],
      aluno._tipoPendencia,
      aluno['Observacoes'],
      aluno['Observacao']
    ]
      .filter(Boolean)
      .join(' ')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();
    return /DADOS\s+INCOMPLET|SEM\s+FREQUENCIA|FREQUENCIA\s+INCOMPLET/.test(texto);
  }

  function extrairDadosMovExistente(aluno: any) {
    const obsBruta = String(aluno?.['Observacao'] || aluno?.['Observacoes'] || '').trim();
    const dataDireta = String(
      aluno?.['Data movimentacao'] ||
        aluno?.['Data da movimentacao'] ||
        aluno?.['Data Movimentacao'] ||
        ''
    ).trim();
    const matchData =
      obsBruta.match(
        /\bdata(?:\s+da\s+movimenta[çc][aã]o)?:\s*([0-9]{2}\/[0-9]{2}(?:\/[0-9]{2,4})?)/i
      ) || obsBruta.match(/\bem\s+([0-9]{2}\/[0-9]{2}\/[0-9]{2,4})/i);

    const destinoDireto = String(
      aluno?.['Escola destino'] || aluno?.['Escola Destino'] || ''
    ).trim();
    const matchDestino = obsBruta.match(
      /(?:escola\s*(?:de\s*)?destino|destino|escola\s*origem):\s*([^|;\n\]]+)/i
    );

    return {
      dataMovimentacao: dataDireta || (matchData ? matchData[1].trim() : ''),
      escolaDestino: destinoDireto || (matchDestino ? matchDestino[1].trim() : ''),
      observacao: limparTagsMovimentacaoObservacao(obsBruta)
    };
  }

  function trocarAbaCiclo(novaAba: TabCicloId) {
    setActiveTabCiclo(novaAba);
    setEditandoLinhaKey('');
    setFiltroBuscaTabela('');
    if (novaAba !== 'pendencias') {
      setAlunoRevinculacaoOrigem(null);
    }
    if (novaAba === 'vinculos') {
      carregarVinculos();
    }
  }

  function iniciarRevinculacaoEmDiario(
    aluno: any,
    origemTab: TabCicloId,
    labelOrigem: string
  ) {
    if (!aluno) return;
    setEditandoLinhaKey('');
    setFiltroBuscaTabela('');
    setAlunoRevinculacaoOrigem({ origemTab, labelOrigem });
    setActiveTabCiclo('pendencias');
    selecionarAlunoParaRevisao(aluno, true);
  }

  const linhasPendencias: any[] = useMemo(() => {
    const naoEnc = (dadosCiclo?.visoes?.naoEncontrados?.rows || []).map((r: any) => ({
      ...r,
      _categoriaPendencia: 'NAO_ENCONTRADO' as const,
      _tipoPendencia: 'Não encontrado'
    }));
    const rev = (dadosCiclo?.visoes?.revisar?.rows || []).map((r: any) => ({
      ...r,
      _categoriaPendencia: 'REVISAR' as const,
      _tipoPendencia: r['Situacao do processamento'] || 'Para revisar'
    }));
    return [...naoEnc, ...rev];
  }, [dadosCiclo]);

  const contagemPendencias = useMemo(() => {
    let naoEncontrados = 0;
    let revisar = 0;
    linhasPendencias.forEach((r) => {
      if (r._categoriaPendencia === 'NAO_ENCONTRADO') naoEncontrados += 1;
      else revisar += 1;
    });
    return { total: linhasPendencias.length, naoEncontrados, revisar };
  }, [linhasPendencias]);

  const linhasPendenciasFiltradas: any[] = useMemo(() => {
    const termo = filtroBuscaTabela.trim().toLowerCase();
    return linhasPendencias.filter((r) => {
      if (
        filtroTipoPendencia !== 'TODAS' &&
        r._categoriaPendencia !== filtroTipoPendencia
      ) {
        return false;
      }
      if (!termo) return true;
      return `${r['Nome no Bolsa Familia'] || ''} ${r['NIS Bolsa Familia'] || ''} ${r['Turma'] || ''} ${r['Observacoes'] || ''} ${r['Melhor match no diario'] || ''}`
        .toLowerCase()
        .includes(termo);
    });
  }, [linhasPendencias, filtroTipoPendencia, filtroBuscaTabela]);

  // Mantem a selecao da fila de pendencias sempre sincronizada (sem interromper modo revinculacao)
  useEffect(() => {
    if (activeTabCiclo !== 'pendencias') return;
    if (alunoRevinculacaoOrigem) return;

    if (linhasPendenciasFiltradas.length === 0) {
      if (alunoRevisaoSel) setAlunoRevisaoSel(null);
      return;
    }

    const chaveAtual = obterChaveAlunoCiclo(alunoRevisaoSel);
    const aindaNaFila =
      !!chaveAtual &&
      linhasPendenciasFiltradas.some((item) => obterChaveAlunoCiclo(item) === chaveAtual);

    if (!aindaNaFila) {
      selecionarAlunoParaRevisao(linhasPendenciasFiltradas[0]);
    }
  }, [activeTabCiclo, linhasPendenciasFiltradas, alunoRevisaoSel, alunoRevinculacaoOrigem]);

  // Atalho de teclado ↑ / ↓ para navegar na Fila de Pendencias sem cliques repetitivos
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (activeScreen !== 'conferencia' || activeTabCiclo !== 'pendencias') return;
      if (modalMovAluno) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (linhasPendenciasFiltradas.length === 0) return;

      const chaveAtual = obterChaveAlunoCiclo(alunoRevisaoSel);
      const idxAtual = linhasPendenciasFiltradas.findIndex(
        (item) => chaveAtual && obterChaveAlunoCiclo(item) === chaveAtual
      );

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const prox = Math.min(linhasPendenciasFiltradas.length - 1, Math.max(0, idxAtual + 1));
        selecionarAlunoParaRevisao(linhasPendenciasFiltradas[prox]);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const ant = Math.max(0, (idxAtual >= 0 ? idxAtual : 0) - 1);
        selecionarAlunoParaRevisao(linhasPendenciasFiltradas[ant]);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeScreen, activeTabCiclo, linhasPendenciasFiltradas, alunoRevisaoSel, modalMovAluno]);

  function obterProximoAlunoDaFila(alunoAtual: any) {
    if (!alunoAtual || linhasPendenciasFiltradas.length <= 1) return null;
    const chaveAtual = obterChaveAlunoCiclo(alunoAtual);
    const idx = linhasPendenciasFiltradas.findIndex(
      (item) => obterChaveAlunoCiclo(item) === chaveAtual
    );
    if (idx >= 0 && idx + 1 < linhasPendenciasFiltradas.length) {
      return linhasPendenciasFiltradas[idx + 1];
    }
    return obterChaveAlunoCiclo(linhasPendenciasFiltradas[0]) !== chaveAtual
      ? linhasPendenciasFiltradas[0]
      : null;
  }

  function selecionarAlunoParaRevisao(aluno: any, preservarOrigem = false) {
    if (!preservarOrigem) {
      setAlunoRevinculacaoOrigem(null);
    }
    setAlunoRevisaoSel(aluno);
    setBuscaRevNome(aluno?.['Nome no Bolsa Familia'] || '');
    setBuscaRevSerie('');
    const turmaSugerida = String(aluno?.['Turma'] || '').trim();
    setBuscaRevTurma(
      turmaSugerida && !/^(-|nao\s+informad|sem\s+turma)/i.test(turmaSugerida)
        ? turmaSugerida
        : ''
    );
    setBuscaRevChamada('');
    setBuscaRevObs(String(aluno?.['Observacao'] || aluno?.['Observacoes'] || ''));
    setCandidatosRevisao([]);
    setCandidatoSelIndex(0);
    setBuscaRevRealizada(false);
    setAjusteDiretoPendenciaAberto(false);
  }

  function abrirAjusteDiretoPendencia(aluno: any) {
    if (!aluno) return;
    setFormAjustePendencia({
      turma: String(buscaRevTurma || aluno['Turma'] || '').trim(),
      presencasMes1: Number(aluno['Presencas Mes 1'] || 0),
      faltasMes1: Number(aluno['Faltas Mes 1'] || 0),
      presencasMes2: Number(aluno['Presencas Mes 2'] || 0),
      faltasMes2: Number(aluno['Faltas Mes 2'] || 0),
      observacao: String(aluno['Observacao'] || aluno['Observacoes'] || '').trim()
    });
    setAjusteDiretoPendenciaAberto(true);
  }

  function removerPendenciaLocalOtimista(alunoAlvo: any) {
    if (!alunoAlvo) return;
    const chaveAlvo = obterChaveAlunoCiclo(alunoAlvo);
    setDadosCiclo((prev: any) => {
      if (!prev?.visoes) return prev;
      const naoEncOrig: any[] = prev.visoes?.naoEncontrados?.rows || [];
      const revOrig: any[] = prev.visoes?.revisar?.rows || [];
      const naoEncNovo = naoEncOrig.filter((r) => obterChaveAlunoCiclo(r) !== chaveAlvo);
      const revNovo = revOrig.filter((r) => obterChaveAlunoCiclo(r) !== chaveAlvo);
      return {
        ...prev,
        resumo: {
          ...(prev.resumo || {}),
          naoEncontrados: naoEncNovo.length,
          revisar: revNovo.length,
          pendencias: naoEncNovo.length + revNovo.length
        },
        visoes: {
          ...prev.visoes,
          naoEncontrados: {
            ...(prev.visoes.naoEncontrados || {}),
            rows: naoEncNovo,
            total: naoEncNovo.length
          },
          revisar: {
            ...(prev.visoes.revisar || {}),
            rows: revNovo,
            total: revNovo.length
          }
        }
      };
    });
  }

  async function handleSalvarAjusteDiretoPendencia() {
    if (!alunoRevisaoSel) return;
    const alunoAlvo = alunoRevisaoSel;
    const origemAtiva = alunoRevinculacaoOrigem;
    const proximo = origemAtiva ? null : obterProximoAlunoDaFila(alunoAlvo);
    setBusyMessage('Salvando ajuste direto de frequência na aba oficial do ciclo...');
    setErrorMessage('');
    try {
      await gasApi.salvarAjusteFrequencia({
        abaCiclo: abaCicloSelecionada,
        nomeBolsa: alunoAlvo['Nome no Bolsa Familia'],
        nisBolsa: alunoAlvo['NIS Bolsa Familia'] || '',
        ordemOriginal: alunoAlvo['Ordem original'] || '',
        turma: formAjustePendencia.turma || alunoAlvo['Turma'] || '',
        presencasMes1: formAjustePendencia.presencasMes1,
        faltasMes1: formAjustePendencia.faltasMes1,
        presencasMes2: formAjustePendencia.presencasMes2,
        faltasMes2: formAjustePendencia.faltasMes2,
        observacao: formAjustePendencia.observacao
      });
      setAjusteDiretoPendenciaAberto(false);
      removerPendenciaLocalOtimista(alunoAlvo);
      setSuccessBanner(
        `Frequência atualizada diretamente para ${alunoAlvo['Nome no Bolsa Familia']}.`
      );
      invalidarCacheBootstrapLocal();
      if (origemAtiva) {
        setAlunoRevinculacaoOrigem(null);
        setAlunoRevisaoSel(null);
        setActiveTabCiclo(origemAtiva.origemTab);
      } else if (proximo) {
        selecionarAlunoParaRevisao(proximo);
      } else {
        setAlunoRevisaoSel(null);
      }
      void recarregarDadosCiclo(abaCicloSelecionada, false, true);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Erro ao salvar ajuste direto de frequência.');
    } finally {
      setBusyMessage('');
    }
  }

  async function handleBuscarCandidatosRevisao(opcoes?: { limparTurma?: boolean }) {
    if (!alunoRevisaoSel) return;
    const turmaFiltro = opcoes?.limparTurma ? '' : buscaRevTurma.trim();
    if (opcoes?.limparTurma) {
      setBuscaRevTurma('');
    }
    setBuscandoRevisao(true);
    setBuscaRevRealizada(false);
    setErrorMessage('');
    try {
      const res = await gasApi.buscarRevisaoAssistida({
        abaCiclo: abaCicloSelecionada,
        nomeBolsa: alunoRevisaoSel['Nome no Bolsa Familia'] || '',
        nomeBusca: buscaRevNome.trim() || alunoRevisaoSel['Nome no Bolsa Familia'] || '',
        serie: buscaRevSerie.trim(),
        turma: turmaFiltro,
        numeroChamada: buscaRevChamada.trim()
      });
      setCandidatosRevisao(res?.candidatos || []);
      setCandidatoSelIndex(0);
      setBuscaRevRealizada(true);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Erro na busca assistida.');
    } finally {
      setBuscandoRevisao(false);
    }
  }

  async function handleConfirmarRevisao() {
    const cand = candidatosRevisao[candidatoSelIndex];
    if (!alunoRevisaoSel || !cand) return;
    const alunoAlvo = alunoRevisaoSel;
    const origemAtiva = alunoRevinculacaoOrigem;
    const proximo = origemAtiva ? null : obterProximoAlunoDaFila(alunoAlvo);
    setBusyMessage('Confirmando vínculo no diário e memorizando por NIS...');
    setErrorMessage('');
    try {
      await gasApi.confirmarCorrecao({
        abaCiclo: abaCicloSelecionada,
        aluno: alunoAlvo,
        candidato: cand,
        nomeBolsa: alunoAlvo['Nome no Bolsa Familia'],
        nisBolsa: alunoAlvo['NIS Bolsa Familia'],
        serie: buscaRevSerie,
        turma: buscaRevTurma || cand.turma,
        numeroChamada: buscaRevChamada || cand.numeroChamada,
        observacao: buscaRevObs
      });
      removerPendenciaLocalOtimista(alunoAlvo);
      setSuccessBanner(
        `Aluno "${alunoAlvo['Nome no Bolsa Familia']}" vinculado à turma ${cand.turma} e memorizado por NIS.`
      );
      setCandidatosRevisao([]);
      setBuscaRevRealizada(false);
      invalidarCacheBootstrapLocal();
      if (origemAtiva) {
        setAlunoRevinculacaoOrigem(null);
        setAlunoRevisaoSel(null);
        setActiveTabCiclo(origemAtiva.origemTab);
      } else if (proximo) {
        selecionarAlunoParaRevisao(proximo);
      } else {
        setAlunoRevisaoSel(null);
      }
      // Sincroniza o ciclo completo e vínculos em segundo plano sem travar o próximo aluno
      void recarregarDadosCiclo(abaCicloSelecionada, false, true);
      void carregarVinculos();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Erro ao confirmar revisão.');
    } finally {
      setBusyMessage('');
    }
  }

  function iniciarEdicaoFrequencia(row: any, prefixo = 'ABAIXO') {
    const key = `${prefixo}|${obterChaveAlunoCiclo(row)}`;
    setEditandoLinhaKey(key);
    setFormAjuste({
      presencasMes1: Number(row['Presencas Mes 1'] || 0),
      faltasMes1: Number(row['Faltas Mes 1'] || 0),
      presencasMes2: Number(row['Presencas Mes 2'] || 0),
      faltasMes2: Number(row['Faltas Mes 2'] || 0),
      observacao: String(row['Observacao'] || row['Observacoes'] || '')
    });
  }

  async function salvarEdicaoFrequencia(row: any) {
    setBusyMessage('Salvando ajuste de frequência na aba oficial do ciclo...');
    setErrorMessage('');
    try {
      await gasApi.salvarAjusteFrequencia({
        abaCiclo: abaCicloSelecionada,
        nomeBolsa: row['Nome no Bolsa Familia'],
        nisBolsa: row['NIS Bolsa Familia'] || '',
        ordemOriginal: row['Ordem original'] || '',
        turma: row['Turma'] || '',
        presencasMes1: formAjuste.presencasMes1,
        faltasMes1: formAjuste.faltasMes1,
        presencasMes2: formAjuste.presencasMes2,
        faltasMes2: formAjuste.faltasMes2,
        observacao: formAjuste.observacao
      });
      setEditandoLinhaKey('');
      setSuccessBanner(`Frequência atualizada para ${row['Nome no Bolsa Familia']}.`);
      invalidarCacheBootstrapLocal();
      void recarregarDadosCiclo(abaCicloSelecionada, false, true);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Erro ao salvar ajuste de frequência.');
    } finally {
      setBusyMessage('');
    }
  }

  function abrirModalMovimentacao(aluno: any) {
    if (!aluno) return;
    const tipoDetectado = inferirTipoMovimentacaoExistente(aluno);
    const dadosExistentes = extrairDadosMovExistente(aluno);
    setModalMovAluno(aluno);
    setFormMov({
      tipoMovimentacao: tipoDetectado,
      dataMovimentacao: dadosExistentes.dataMovimentacao,
      escolaDestino: dadosExistentes.escolaDestino,
      turma: String(aluno['Turma'] || ''),
      presencasMes1: Number(aluno['Presencas Mes 1'] || 0),
      faltasMes1: Number(aluno['Faltas Mes 1'] || 0),
      presencasMes2: Number(aluno['Presencas Mes 2'] || 0),
      faltasMes2: Number(aluno['Faltas Mes 2'] || 0),
      observacao: dadosExistentes.observacao,
      memorizarVinculoNis: Boolean(aluno['NIS Bolsa Familia'])
    });
  }

  async function handleSalvarMovimentacao() {
    if (!modalMovAluno) return;
    const chaveModal = obterChaveAlunoCiclo(modalMovAluno);
    const estavaNaFilaPendencias =
      activeTabCiclo === 'pendencias' &&
      !alunoRevinculacaoOrigem &&
      linhasPendenciasFiltradas.some((item) => obterChaveAlunoCiclo(item) === chaveModal);
    const origemAtiva = alunoRevinculacaoOrigem;
    const proximo = estavaNaFilaPendencias ? obterProximoAlunoDaFila(modalMovAluno) : null;

    setBusyMessage('Registrando movimentação / exceção escolar na aba oficial do ciclo...');
    setErrorMessage('');
    try {
      const res = await gasApi.registrarMovimentacaoAluno({
        abaCiclo: abaCicloSelecionada,
        nomeBolsa: modalMovAluno['Nome no Bolsa Familia'],
        nisBolsa: modalMovAluno['NIS Bolsa Familia'] || '',
        ordemOriginal: modalMovAluno['Ordem original'] || '',
        tipoMovimentacao: formMov.tipoMovimentacao,
        dataMovimentacao: formMov.dataMovimentacao,
        escolaDestino: formMov.escolaDestino,
        turma: formMov.turma,
        presencasMes1: formMov.presencasMes1,
        faltasMes1: formMov.faltasMes1,
        presencasMes2: formMov.presencasMes2,
        faltasMes2: formMov.faltasMes2,
        observacao: limparTagsMovimentacaoObservacao(formMov.observacao),
        memorizarVinculoNis: formMov.memorizarVinculoNis
      });
      const alunoAlvo = modalMovAluno;
      setModalMovAluno(null);
      if (estavaNaFilaPendencias) {
        removerPendenciaLocalOtimista(alunoAlvo);
      }
      setSuccessBanner(
        `Exceção "${res?.rotuloMovimentacao || formMov.tipoMovimentacao}" salva para ${alunoAlvo['Nome no Bolsa Familia']}.`
      );
      invalidarCacheBootstrapLocal();
      if (origemAtiva) {
        setAlunoRevinculacaoOrigem(null);
        setAlunoRevisaoSel(null);
        setActiveTabCiclo(origemAtiva.origemTab);
      } else if (estavaNaFilaPendencias) {
        if (proximo) {
          selecionarAlunoParaRevisao(proximo);
        } else {
          setAlunoRevisaoSel(null);
        }
      }
      void recarregarDadosCiclo(abaCicloSelecionada, false, true);
      if (formMov.memorizarVinculoNis) {
        void carregarVinculos();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Erro ao registrar movimentação escolar.');
    } finally {
      setBusyMessage('');
    }
  }

  async function handleAprovarLista() {
    if (linhasPendencias.length > 0) {
      const continuar = window.confirm(
        `Ainda existem ${linhasPendencias.length} aluno(s) em Pendências neste ciclo.\n\nDeseja aprovar e gerar a planilha oficial mesmo assim?`
      );
      if (!continuar) return;
    }

    const obs = window.prompt(
      'Observação opcional para registrar na planilha de Lista Aprovada:',
      `Conferência concluída — ${abaCicloSelecionada}`
    );
    if (obs === null) return;

    setBusyMessage('Gerando planilha de Lista Aprovada na pasta única de saída...');
    setErrorMessage('');
    try {
      const res = await gasApi.aprovarLista({
        abaCiclo: abaCicloSelecionada,
        observacao: obs
      });
      setSuccessBanner(
        `Lista Aprovada criada na pasta de saída: ${res?.nomeArquivo || 'Planilha gerada'}`
      );
      if (res?.url) {
        window.open(res.url, '_blank');
      }
      invalidarCacheBootstrapLocal();
      await recarregarDadosCiclo();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao aprovar lista.');
    } finally {
      setBusyMessage('');
    }
  }

  function copiarTexto(texto: string, id: string) {
    if (!texto) return;
    navigator.clipboard.writeText(texto);
    setCopiedNis(id);
    setTimeout(() => setCopiedNis(''), 1800);
  }

  const resumo = dadosCiclo?.resumo || {};
  const mesesCiclo = dadosCiclo?.mesesCicloAtual || { mes1: 'Mês 1', mes2: 'Mês 2' };
  const ciclosRegistrados = dadosCiclo?.ciclosRegistrados || [];
  const listasAprovadas = dadosCiclo?.listasAprovadas || [];
  const totalPendenciasResumo =
    contagemPendencias.total > 0
      ? contagemPendencias.total
      : Number(resumo.pendencias) ||
        Number(resumo.naoEncontrados || 0) + Number(resumo.revisar || 0);

  const abaixoLimiteRows: any[] = dadosCiclo?.visoes?.abaixoLimite?.rows || [];
  const movimentacoesRows: any[] = dadosCiclo?.visoes?.movimentacoes?.rows || [];
  const conferidosRows: any[] = dadosCiclo?.visoes?.geral?.rows || [];

  const resumoLancamentoAbaixo = useMemo(() => {
    let lancados = 0;
    abaixoLimiteRows.forEach((row, idx) => {
      if (estaMarcadoLancado('ABAIXO', row, idx)) lancados += 1;
    });
    return { total: abaixoLimiteRows.length, lancados, pendentes: abaixoLimiteRows.length - lancados };
  }, [abaixoLimiteRows, lancadosMap, abaCicloSelecionada]);

  const resumoLancamentoMov = useMemo(() => {
    let lancados = 0;
    movimentacoesRows.forEach((row, idx) => {
      if (estaMarcadoLancado('MOV', row, idx)) lancados += 1;
    });
    return { total: movimentacoesRows.length, lancados, pendentes: movimentacoesRows.length - lancados };
  }, [movimentacoesRows, lancadosMap, abaCicloSelecionada]);

  const abaixoLimiteFiltrados = useMemo(() => {
    const termo = filtroBuscaTabela.trim().toLowerCase();
    return abaixoLimiteRows
      .map((row, idx) => ({ row, idx, lancado: estaMarcadoLancado('ABAIXO', row, idx) }))
      .filter(({ row, lancado }) => {
        if (filtroLancadosAbaixo === 'PENDENTES' && lancado) return false;
        if (filtroLancadosAbaixo === 'LANCADOS' && !lancado) return false;
        if (!termo) return true;
        return `${row['Nome no Bolsa Familia'] || ''} ${row['NIS Bolsa Familia'] || ''} ${row['Turma'] || ''} ${row['Observacao'] || ''} ${row['Observacoes'] || ''} ${row['Situacao do aluno'] || ''}`
          .toLowerCase()
          .includes(termo);
      });
  }, [abaixoLimiteRows, filtroBuscaTabela, filtroLancadosAbaixo, lancadosMap, abaCicloSelecionada]);

  const movimentacoesFiltradas = useMemo(() => {
    const termo = filtroBuscaTabela.trim().toLowerCase();
    return movimentacoesRows
      .map((row, idx) => ({ row, idx, lancado: estaMarcadoLancado('MOV', row, idx) }))
      .filter(({ row, lancado }) => {
        if (filtroLancadosMov === 'PENDENTES' && lancado) return false;
        if (filtroLancadosMov === 'LANCADOS' && !lancado) return false;
        if (!termo) return true;
        return `${row['Nome no Bolsa Familia'] || ''} ${row['NIS Bolsa Familia'] || ''} ${row['Turma'] || ''} ${row['Situacao do aluno'] || ''} ${row['Status do percentual'] || ''} ${row['Observacao'] || ''} ${row['Observacoes'] || ''}`
          .toLowerCase()
          .includes(termo);
      });
  }, [movimentacoesRows, filtroBuscaTabela, filtroLancadosMov, lancadosMap, abaCicloSelecionada]);

  const conferidosFiltrados = useMemo(() => {
    const termo = filtroBuscaTabela.trim().toLowerCase();
    return conferidosRows.filter((row) => {
      const isAbaixo = row['Status do percentual'] === 'Abaixo do limite';
      if (filtroStatusConferidos === 'ABAIXO' && !isAbaixo) return false;
      if (filtroStatusConferidos === 'OK' && isAbaixo) return false;
      if (!termo) return true;
      return `${row['Nome no Bolsa Familia'] || ''} ${row['NIS Bolsa Familia'] || ''} ${row['Turma'] || ''} ${row['Status do percentual'] || ''}`
        .toLowerCase()
        .includes(termo);
    });
  }, [conferidosRows, filtroBuscaTabela, filtroStatusConferidos]);

  const vinculosFiltrados = useMemo(() => {
    const termo = filtroBuscaVinculos.trim().toLowerCase();
    if (!termo) return vinculos;
    return vinculos.filter((v) =>
      `${v.nis || ''} ${v.nomeBolsa || ''} ${v.nomeDiario || ''} ${v.turma || ''}`
        .toLowerCase()
        .includes(termo)
    );
  }, [vinculos, filtroBuscaVinculos]);

  const escolaAtiva = dadosCiclo?.escolaAtiva || config?.escolaAtiva || {
    id: 'ESCOLA_PADRAO',
    nome: 'Escola Ativa',
    pastaDiariosId: pastaDiariosInput,
    anosDisponiveis: [anoReferencia]
  };
  const escolasRegistradas: any[] =
    dadosCiclo?.escolasRegistradas || config?.escolasRegistradas || [escolaAtiva];
  const anosDisponiveis: number[] =
    dadosCiclo?.anosDisponiveis || config?.anosDisponiveis || [anoReferencia];
  const infoAnoAtivo = dadosCiclo?.infoAnoAtivo || config?.infoAnoAtivo || null;

  const alunosSugeridosDeclaracao = useMemo(() => {
    const mapa = new Map<string, { nome: string; turma: string; nis?: string }>();
    const adicionarLista = (rows: any[]) => {
      (rows || []).forEach((r) => {
        const nome = String(
          r['Nome encontrado no diario'] || r['Nome no Bolsa Familia'] || ''
        ).trim();
        if (!nome) return;
        const chave = nome.toUpperCase();
        if (!mapa.has(chave)) {
          mapa.set(chave, {
            nome,
            turma: String(r['Turma'] || '').trim(),
            nis: String(r['NIS Bolsa Familia'] || '').trim()
          });
        }
      });
    };
    adicionarLista(dadosCiclo?.visoes?.abaixoLimite?.rows || []);
    adicionarLista(dadosCiclo?.visoes?.geral?.rows || []);
    adicionarLista(dadosCiclo?.visoes?.revisar?.rows || []);
    adicionarLista(dadosCiclo?.visoes?.naoEncontrados?.rows || []);
    return Array.from(mapa.values());
  }, [dadosCiclo]);

  async function handleCriarNovaEscola() {
    if (!novaEscolaNome.trim()) {
      setErrorMessage('Informe o nome da nova escola para criar a pasta e o banco de dados.');
      return;
    }
    await handleAlternarEscola('', novaEscolaNome.trim(), novaEscolaPastaDiarios.trim(), false);
  }

  async function handleRenomearEscolaAtiva() {
    if (!renomearEscolaInput.trim()) return;
    await handleAlternarEscola(
      escolaAtiva.id,
      renomearEscolaInput.trim(),
      pastaDiariosInput.trim(),
      true
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-100/80 text-slate-900">
      {/* SIDEBAR — GESTÃO ESCOLAR */}
      <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col shrink-0 no-print border-r border-slate-800">
        <div className="px-4 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-400 to-indigo-500 flex items-center justify-center font-extrabold text-slate-950 shadow-sm shrink-0">
              <School className="w-4 h-4 text-slate-950" />
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-sm leading-tight tracking-tight text-white truncate">
                Gestão Escolar
              </h1>
              <p className="text-[11px] text-slate-400 truncate">Secretaria Escolar</p>
            </div>
          </div>
        </div>

        <nav className="p-2.5 space-y-2 flex-1 overflow-y-auto">
          <div className="px-2 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Módulos
          </div>

          {/* ABA PRINCIPAL 1: BOLSA FAMÍLIA */}
          <div
            className={`rounded-xl border transition overflow-hidden ${
              activeModule === 'bolsaFamilia'
                ? 'bg-slate-800/80 border-emerald-500/40'
                : 'bg-slate-900 border-slate-800 hover:border-slate-700'
            }`}
          >
            <button
              onClick={() => selecionarModuloPrincipal('bolsaFamilia')}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-bold transition ${
                activeModule === 'bolsaFamilia'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4" />
                Bolsa Família
              </span>
              <div className="flex items-center gap-1.5">
                {totalPendenciasResumo > 0 && (
                  <span className="px-1.5 py-0.2 text-[10px] rounded-full bg-amber-400 text-slate-950 font-extrabold">
                    {totalPendenciasResumo}
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    activeModule === 'bolsaFamilia' ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {activeModule === 'bolsaFamilia' && (
              <div className="p-1.5 space-y-0.5 bg-slate-900/60">
                <button
                  onClick={() => setActiveScreen('painel')}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'painel'
                      ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  Visão Geral
                </button>

                <button
                  onClick={() => setActiveScreen('diarios')}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'diarios'
                      ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <FolderSearch className="w-3.5 h-3.5" />
                  Diários
                </button>

                <button
                  onClick={() => setActiveScreen('processamento')}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'processamento'
                      ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <FileUp className="w-3.5 h-3.5" />
                  Importar PDF
                </button>

                <button
                  onClick={() => {
                    setActiveScreen('conferencia');
                    carregarVinculos();
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'conferencia'
                      ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    Conferência
                  </span>
                  {totalPendenciasResumo > 0 && (
                    <span className="px-1.5 py-0.2 text-[10px] rounded-full bg-amber-500 text-slate-950 font-bold">
                      {totalPendenciasResumo}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => {
                    setActiveScreen('configuracoes');
                    carregarVinculos();
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'configuracoes'
                      ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  Configurações
                </button>

                <div className="pt-1.5 mt-1.5 border-t border-slate-800 space-y-1">
                  <a
                    href={config?.pastaSaidaDadosUrl || PASTA_SAIDA_UNICA_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-emerald-400 text-[11px] font-medium"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                      Pasta de Saída
                    </span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>

                  {dadosCiclo?.bancoDadosUrl && (
                    <a
                      href={dadosCiclo.bancoDadosUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-800/50 hover:bg-slate-700 text-slate-300 text-[11px]"
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                        Planilha Banco
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* ABA PRINCIPAL 2: DECLARAÇÕES */}
          <div
            className={`rounded-xl border transition overflow-hidden ${
              activeModule === 'declaracoes'
                ? 'bg-slate-800/80 border-amber-500/40'
                : 'bg-slate-900 border-slate-800 hover:border-slate-700'
            }`}
          >
            <button
              onClick={() => selecionarModuloPrincipal('declaracoes')}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-bold transition ${
                activeModule === 'declaracoes'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Declarações
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  activeModule === 'declaracoes' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {activeModule === 'declaracoes' && (
              <div className="p-1.5 space-y-0.5 bg-slate-900/60">
                <button
                  onClick={() => setActiveScreen('declaracaoMatricula')}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'declaracaoMatricula'
                      ? 'bg-amber-500/20 text-amber-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Matrícula
                </button>

                <button
                  onClick={() => setActiveScreen('declaracaoTransferencia')}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'declaracaoTransferencia'
                      ? 'bg-amber-500/20 text-amber-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Transferência
                </button>

                <button
                  onClick={() => setActiveScreen('declaracaoConclusao')}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'declaracaoConclusao'
                      ? 'bg-amber-500/20 text-amber-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Conclusão
                </button>

                <button
                  onClick={() => setActiveScreen('declaracao')}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'declaracao'
                      ? 'bg-amber-500/20 text-amber-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Frequência CRAS
                </button>

                <button
                  onClick={() => setActiveScreen('diarios')}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'diarios'
                      ? 'bg-amber-500/20 text-amber-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <FolderSearch className="w-3.5 h-3.5" />
                  Diários
                </button>
              </div>
            )}
          </div>

          {/* ABA PRINCIPAL 3: LISTA PILOTO (SED) */}
          <div
            className={`rounded-xl border transition overflow-hidden ${
              activeModule === 'listaPiloto'
                ? 'bg-slate-800/80 border-indigo-500/40'
                : 'bg-slate-900 border-slate-800 hover:border-slate-700'
            }`}
          >
            <button
              onClick={() => selecionarModuloPrincipal('listaPiloto')}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-bold transition ${
                activeModule === 'listaPiloto'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4" />
                Lista Piloto
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  activeModule === 'listaPiloto' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {activeModule === 'listaPiloto' && (
              <div className="p-1.5 space-y-0.5 bg-slate-900/60">
                <button
                  onClick={() => {
                    setActiveScreen('listaPiloto');
                    setSubTabListaPiloto('conferencia');
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'listaPiloto' && subTabListaPiloto === 'conferencia'
                      ? 'bg-indigo-500/20 text-indigo-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    Conferência SED
                  </span>
                  {(listaPilotoHeaderState?.salasComMudancaCount || 0) > 0 && (
                    <span className="px-1.5 py-0.2 text-[10px] rounded-full bg-amber-400 text-slate-950 font-bold">
                      {listaPilotoHeaderState?.salasComMudancaCount}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => {
                    setActiveScreen('listaPiloto');
                    setSubTabListaPiloto('procurarAluno');
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'listaPiloto' && subTabListaPiloto === 'procurarAluno'
                      ? 'bg-indigo-500/20 text-indigo-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  Buscar Aluno
                </button>

                <button
                  onClick={() => {
                    setActiveScreen('listaPiloto');
                    setSubTabListaPiloto('turmas');
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'listaPiloto' && subTabListaPiloto === 'turmas'
                      ? 'bg-indigo-500/20 text-indigo-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <FolderOpen className="w-3.5 h-3.5" />
                    Turmas
                  </span>
                  {(listaPilotoHeaderState?.totalTurmasPiloto || 0) > 0 && (
                    <span className="px-1.5 py-0.2 text-[10px] rounded bg-indigo-500/30 text-indigo-200 font-bold">
                      {listaPilotoHeaderState?.totalTurmasPiloto}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => {
                    setActiveScreen('listaPiloto');
                    setSubTabListaPiloto('quadroEscolar');
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'listaPiloto' && subTabListaPiloto === 'quadroEscolar'
                      ? 'bg-sky-500/20 text-sky-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  Quadro Escolar
                </button>

                <button
                  onClick={() => {
                    setActiveScreen('listaPiloto');
                    setSubTabListaPiloto('config');
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeScreen === 'listaPiloto' && subTabListaPiloto === 'config'
                      ? 'bg-indigo-500/20 text-indigo-300 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  Configurações
                </button>

                {listaPilotoHeaderState?.pastaUrl && (
                  <div className="pt-1.5 mt-1.5 border-t border-slate-800">
                    <a
                      href={listaPilotoHeaderState.pastaUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-indigo-300 text-[11px] font-medium"
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                        Pasta Drive
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ABA PRINCIPAL 4: CHAMADA INA (LINK EXTERNO) */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 hover:border-slate-700 transition overflow-hidden">
            <a
              href="https://chamada-sand-psi.vercel.app/"
              target="_blank"
              rel="noreferrer"
              className="w-full flex items-center justify-between px-3 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 transition"
            >
              <span className="flex items-center gap-2">
                <UserCheck className="w-4 h-4" />
                Chamada INA
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            </a>
          </div>
        </nav>

        <div className="px-3.5 py-2.5 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between gap-2">
          <span className="truncate">{escolaAtiva?.nome || 'Unidade Escolar'}</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold shrink-0">
            {anoReferencia}
          </span>
        </div>
      </aside>

      {/* MAIN AREA */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* HEADER COMPACTO E CONTEXTUAL */}
        <header className="min-h-14 py-2 bg-white border-b border-slate-200 px-5 flex flex-wrap items-center justify-between gap-2.5 sticky top-0 z-20 no-print">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Seletor Global de Unidade Escolar */}
            <div className="relative">
              <button
                onClick={() => {
                  setMenuEscolasOpen(!menuEscolasOpen);
                  setMenuAnosOpen(false);
                  setMenuCiclosOpen(false);
                  setMenuAprovadasOpen(false);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-800"
                title="Alterar Escola"
              >
                <School className="w-3.5 h-3.5 text-slate-600" />
                <span className="max-w-[200px] truncate">
                  {escolaAtiva?.nome || 'Escola Ativa'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {menuEscolasOpen && (
                <div className="absolute left-0 mt-1.5 w-72 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-30">
                  <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase flex items-center justify-between">
                    <span>Escolas</span>
                    <span className="text-emerald-600">{escolasRegistradas.length}</span>
                  </div>
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                    {escolasRegistradas.map((esc) => (
                      <button
                        key={esc.id}
                        onClick={() => handleAlternarEscola(esc.id)}
                        className={`w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex items-center justify-between ${
                          esc.id === escolaAtiva?.id
                            ? 'bg-emerald-50/80 font-bold text-emerald-900'
                            : ''
                        }`}
                      >
                        <div className="truncate pr-2">
                          <div className="truncate">{esc.nome}</div>
                          <div className="text-[11px] text-slate-500">
                            Anos: {(esc.anosDisponiveis || [anoReferencia]).join(', ')}
                          </div>
                        </div>
                        {esc.id === escolaAtiva?.id && (
                          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-slate-100 mt-1 pt-1.5 px-2">
                    <button
                      onClick={() => {
                        setMenuEscolasOpen(false);
                        selecionarModuloPrincipal('bolsaFamilia');
                        setActiveScreen('configuracoes');
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Gerenciar Escolas
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* CONTROLES ESPECÍFICOS DO HEADER: MÓDULO BOLSA FAMÍLIA */}
            {activeModule === 'bolsaFamilia' && (
              <>
                <div className="relative">
                  <button
                    onClick={() => {
                      setMenuAnosOpen(!menuAnosOpen);
                      setMenuEscolasOpen(false);
                      setMenuCiclosOpen(false);
                      setMenuAprovadasOpen(false);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold text-emerald-900"
                  >
                    <Calendar className="w-3.5 h-3.5 text-emerald-700" />
                    <span>{anoReferencia}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-emerald-700" />
                  </button>

                  {menuAnosOpen && (
                    <div className="absolute left-0 mt-1.5 w-56 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-30">
                      <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase">
                        Ano Letivo
                      </div>
                      {anosDisponiveis.map((ano) => (
                        <button
                          key={ano}
                          onClick={() => handleAlternarAnoLetivo(ano)}
                          className={`w-full text-left px-3 py-1.5 text-xs hover:bg-slate-50 flex items-center justify-between ${
                            Number(ano) === Number(anoReferencia)
                              ? 'bg-emerald-50 font-bold text-emerald-900'
                              : ''
                          }`}
                        >
                          <span>Ano {ano}</span>
                          {Number(ano) === Number(anoReferencia) && (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          )}
                        </button>
                      ))}
                      <div className="border-t border-slate-100 mt-1 pt-1.5 px-2 space-y-1">
                        <button
                          onClick={() => handleAlternarAnoLetivo(anoReferencia + 1)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Abrir {anoReferencia + 1}
                        </button>
                        <button
                          onClick={() => {
                            setMenuAnosOpen(false);
                            setActiveScreen('configuracoes');
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Virada de Ano
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button
                    onClick={() => {
                      setMenuCiclosOpen(!menuCiclosOpen);
                      setMenuEscolasOpen(false);
                      setMenuAnosOpen(false);
                      setMenuAprovadasOpen(false);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800"
                  >
                    <span>Ciclo: {abaCicloSelecionada || 'Selecionar'}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  {menuCiclosOpen && (
                    <div className="absolute left-0 mt-1.5 w-64 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-30">
                      <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase">
                        Ciclos {anoReferencia}
                      </div>
                      {ciclosRegistrados.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-slate-500">
                          Nenhum ciclo processado.
                        </div>
                      ) : (
                        ciclosRegistrados.map((c: any) => (
                          <button
                            key={c.nomeAba}
                            onClick={() => {
                              setAbaCicloSelecionada(c.nomeAba);
                              setMenuCiclosOpen(false);
                              recarregarDadosCiclo(c.nomeAba, true);
                              setActiveScreen('conferencia');
                            }}
                            className={`w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex items-center justify-between ${
                              c.nomeAba === abaCicloSelecionada
                                ? 'bg-emerald-50 font-semibold text-emerald-800'
                                : ''
                            }`}
                          >
                            <div>
                              <div className="font-semibold">{c.nomeAba}</div>
                              <div className="text-[11px] text-slate-500">
                                {c.cicloBolsa?.rotulo || ''} • {c.totalRegistros || 0} alunos
                              </div>
                            </div>
                            {c.nomeAba === abaCicloSelecionada && (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* CONTROLES ESPECÍFICOS DO HEADER: MÓDULO DECLARAÇÕES */}
            {activeModule === 'declaracoes' && turmasConhecidas.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium">
                {turmasConhecidas.length} turmas mapeadas
              </span>
            )}

            {/* CONTROLES ESPECÍFICOS DO HEADER: MÓDULO LISTA PILOTO */}
            {activeModule === 'listaPiloto' &&
              listaPilotoHeaderState &&
              listaPilotoHeaderState.totalTurmasPiloto > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  {listaPilotoHeaderState.totalTurmasPiloto} turmas •{' '}
                  {listaPilotoHeaderState.totalAlunosPiloto} alunos
                </span>
              )}
          </div>

          {/* LADO DIREITO DO HEADER — AÇÕES RÁPIDAS */}
          <div className="flex items-center gap-2">
            {activeModule === 'bolsaFamilia' && (
              <>
                {dadosCiclo?.bancoDadosUrl && (
                  <a
                    href={dadosCiclo.bancoDadosUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Banco</span>
                    <ExternalLink className="w-3 h-3 text-slate-400" />
                  </a>
                )}

                <div className="relative">
                  <button
                    onClick={() => {
                      setMenuAprovadasOpen(!menuAprovadasOpen);
                      setMenuCiclosOpen(false);
                      setMenuEscolasOpen(false);
                      setMenuAnosOpen(false);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                    Aprovadas ({listasAprovadas.length})
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>

                  {menuAprovadasOpen && (
                    <div className="absolute right-0 mt-1.5 w-72 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-30 max-h-80 overflow-y-auto">
                      <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase">
                        Listas Aprovadas ({anoReferencia})
                      </div>
                      {listasAprovadas.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-slate-500">
                          Nenhuma lista aprovada.
                        </div>
                      ) : (
                        listasAprovadas.map((item: any, i: number) => (
                          <a
                            key={i}
                            href={item.URL || '#'}
                            target="_blank"
                            rel="noreferrer"
                            className="block px-3 py-2 hover:bg-slate-50 text-xs border-b border-slate-100 last:border-0"
                          >
                            <div className="font-semibold text-slate-800 flex items-center justify-between">
                              <span>{item['Ciclo Bolsa'] || item['Nome arquivo']}</span>
                              <ExternalLink className="w-3 h-3 text-slate-400" />
                            </div>
                            <div className="text-slate-500 mt-0.5">
                              {item['Data aprovacao']} • {item['Total registros']} alunos
                            </div>
                          </a>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => recarregarDadosCiclo(undefined, false)}
                  disabled={!!busyMessage}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busyMessage ? 'animate-spin' : ''}`} />
                  Atualizar
                </button>
              </>
            )}

            {activeModule === 'declaracoes' && (
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir
              </button>
            )}

            {activeModule === 'listaPiloto' && (
              <>
                {listaPilotoHeaderState?.pastaUrl && (
                  <a
                    href={listaPilotoHeaderState.pastaUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Pasta Drive
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}

                {listaPilotoHeaderState?.onSincronizarDrive && (
                  <button
                    onClick={() => listaPilotoHeaderState.onSincronizarDrive()}
                    disabled={listaPilotoHeaderState.carregandoPiloto}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        listaPilotoHeaderState.carregandoPiloto ? 'animate-spin' : ''
                      }`}
                    />
                    Sincronizar
                  </button>
                )}
              </>
            )}
          </div>
        </header>

        {/* BARRAS DE FEEDBACK */}
        {(busyMessage || errorMessage || successBanner) && (
          <div className="px-5 pt-3 space-y-2 no-print">
            {busyMessage && (
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
                <span className="font-medium">{busyMessage}</span>
              </div>
            )}

            {errorMessage && (
              <div className="flex items-start justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span className="whitespace-pre-line">{errorMessage}</span>
                </div>
                <button
                  onClick={() => setErrorMessage('')}
                  className="text-xs font-semibold text-red-700 hover:underline"
                >
                  Fechar
                </button>
              </div>
            )}

            {successBanner && (
              <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{successBanner}</span>
                </div>
                <button
                  onClick={() => setSuccessBanner('')}
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  OK
                </button>
              </div>
            )}
          </div>
        )}

        {/* CONTEUDO DAS PAGINAS */}
        <main className="p-5 flex-1 space-y-4">
          {/* BARRA DE SUB-ABAS INTERNAS DO MÓDULO BOLSA FAMÍLIA */}
          {activeModule === 'bolsaFamilia' && (
            <div className="bg-white rounded-xl border border-slate-200 p-1.5 flex flex-wrap items-center justify-between gap-2 no-print">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  onClick={() => setActiveScreen('painel')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeScreen === 'painel'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  Visão Geral
                </button>

                <button
                  onClick={() => setActiveScreen('diarios')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeScreen === 'diarios'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <FolderSearch className="w-3.5 h-3.5" />
                  Diários
                </button>

                <button
                  onClick={() => setActiveScreen('processamento')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeScreen === 'processamento'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <FileUp className="w-3.5 h-3.5" />
                  Importar PDF
                </button>

                <button
                  onClick={() => {
                    setActiveScreen('conferencia');
                    carregarVinculos();
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeScreen === 'conferencia'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Conferência
                  {totalPendenciasResumo > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold">
                      {totalPendenciasResumo}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => {
                    setActiveScreen('configuracoes');
                    carregarVinculos();
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeScreen === 'configuracoes'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  Configurações
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pr-1">
                <a
                  href={config?.pastaSaidaDadosUrl || PASTA_SAIDA_UNICA_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-semibold"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-emerald-700" />
                  Saída
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}

          {/* BARRA DE SUB-ABAS INTERNAS DO MÓDULO DECLARAÇÕES */}
          {activeModule === 'declaracoes' && (
            <div className="bg-white rounded-xl border border-slate-200 p-1.5 flex flex-wrap items-center justify-between gap-2 no-print">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  onClick={() => setActiveScreen('declaracaoMatricula')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeScreen === 'declaracaoMatricula'
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Matrícula
                </button>

                <button
                  onClick={() => setActiveScreen('declaracaoTransferencia')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeScreen === 'declaracaoTransferencia'
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Transferência
                </button>

                <button
                  onClick={() => setActiveScreen('declaracaoConclusao')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeScreen === 'declaracaoConclusao'
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Conclusão
                </button>

                <button
                  onClick={() => setActiveScreen('declaracao')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeScreen === 'declaracao'
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Frequência CRAS
                </button>

                <button
                  onClick={() => setActiveScreen('diarios')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeScreen === 'diarios'
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <FolderSearch className="w-3.5 h-3.5" />
                  Diários ({turmasConhecidas.length})
                </button>
              </div>
            </div>
          )}
          {/* ================================================================
              TELA 1: PAINEL GERAL
          ================================================================ */}
          {activeScreen === 'painel' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Conferência de Frequência — Bolsa Família
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Gerencie diários, processe listas bimestrais em PDF e acompanhe pendências.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    onClick={() => setActiveScreen('diarios')}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold"
                  >
                    Diários
                  </button>
                  <button
                    onClick={() => setActiveScreen('processamento')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Importar PDF
                  </button>
                  <button
                    onClick={() => setActiveScreen('declaracao')}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Declaração CRAS
                  </button>
                </div>
              </div>

              {/* Cards de Metricas */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                  <span className="text-[11px] font-semibold text-slate-500">Ciclo Ativo</span>
                  <div className="text-xl font-bold mt-0.5 truncate">
                    {abaCicloSelecionada || 'Nenhum'}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {dadosCiclo?.cicloBolsaAtual?.rotulo || 'Sem ciclo'}
                  </span>
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                  <span className="text-[11px] font-semibold text-slate-500">Alunos no Ciclo</span>
                  <div className="text-xl font-bold mt-0.5">{resumo.total || 0}</div>
                  <span className="text-[11px] text-emerald-600 font-medium">
                    {resumo.encontrados || 0} conferidos
                  </span>
                </div>

                <div
                  onClick={() => {
                    trocarAbaCiclo('abaixoLimite');
                    setActiveScreen('conferencia');
                  }}
                  className="bg-white p-3.5 rounded-xl border border-rose-200 cursor-pointer hover:bg-rose-50/40 transition"
                >
                  <span className="text-[11px] font-semibold text-rose-600">Abaixo do Limite</span>
                  <div className="text-xl font-bold text-rose-700 mt-0.5">
                    {resumo.abaixoLimite || 0}
                  </div>
                  <span className="text-[11px] text-rose-500">Lançar motivo</span>
                </div>

                <div
                  onClick={() => {
                    trocarAbaCiclo('pendencias');
                    setActiveScreen('conferencia');
                  }}
                  className="bg-white p-3.5 rounded-xl border border-amber-200 cursor-pointer hover:bg-amber-50/40 transition"
                >
                  <span className="text-[11px] font-semibold text-amber-700">Pendências</span>
                  <div className="text-xl font-bold text-amber-700 mt-0.5">
                    {totalPendenciasResumo}
                  </div>
                  <span className="text-[11px] text-amber-600">
                    {contagemPendencias.naoEncontrados || resumo.naoEncontrados || 0} não enc. •{' '}
                    {contagemPendencias.revisar || resumo.revisar || 0} revisar
                  </span>
                </div>

                <div
                  onClick={() => {
                    trocarAbaCiclo('movimentacoes');
                    setActiveScreen('conferencia');
                  }}
                  className="bg-white p-3.5 rounded-xl border border-indigo-200 cursor-pointer hover:bg-indigo-50/40 transition"
                >
                  <span className="text-[11px] font-semibold text-indigo-700">Movimentações</span>
                  <div className="text-xl font-bold text-indigo-700 mt-0.5">
                    {resumo.movimentacoes ||
                      dadosCiclo?.visoes?.movimentacoes?.rows?.length ||
                      0}
                  </div>
                  <span className="text-[11px] text-indigo-600">Transferidos / Exceções</span>
                </div>
              </div>

              {/* Ciclos Salvos + Estado da Pasta de Diarios */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-bold text-sm">Ciclos em {anoReferencia}</h3>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {escolaAtiva?.nome || 'Escola'}
                    </span>
                  </div>
                  {ciclosRegistrados.length === 0 ? (
                    <div className="p-4 rounded-lg bg-slate-50 border border-dashed border-slate-200 text-center space-y-2">
                      <p className="text-xs text-slate-500">
                        Nenhum ciclo registrado em {anoReferencia}.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveScreen('processamento')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        Importar primeiro PDF
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {ciclosRegistrados.map((c: any) => (
                        <div
                          key={c.nomeAba}
                          onClick={() => {
                            setAbaCicloSelecionada(c.nomeAba);
                            recarregarDadosCiclo(c.nomeAba, true);
                            trocarAbaCiclo('pendencias');
                            setActiveScreen('conferencia');
                          }}
                          className={`p-3 rounded-lg border cursor-pointer flex items-center justify-between transition ${
                            c.nomeAba === abaCicloSelecionada
                              ? 'border-emerald-500 bg-emerald-50/40'
                              : 'border-slate-200 hover:border-emerald-500'
                          }`}
                        >
                          <div>
                            <div className="font-bold text-xs text-slate-900">{c.nomeAba}</div>
                            <div className="text-[11px] text-slate-500">
                              {c.cicloBolsa?.rotulo || ''} • {c.atualizadoEm || '-'}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-xs font-semibold">
                            {c.totalRegistros || 0} alunos
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm">Banco e Índice de Diários</h3>
                    <button
                      onClick={() => handleAtualizarIndiceLotes(false)}
                      disabled={!!busyMessage}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
                      title="Atualizar índice de alunos dos diários"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      Atualizar Índice
                    </button>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Unidade / Ano:</span>
                      <span className="font-bold text-slate-900">
                        {escolaAtiva?.nome || 'Escola'} • {anoReferencia}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Pasta de Diários:</span>
                      <span className="font-mono font-semibold truncate max-w-[180px]">
                        {painelOp?.pastaDiariosId || pastaDiariosInput || 'Não definida'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Diários Mapeados:</span>
                      <span className="font-semibold">
                        {diariosRows.length} (
                        {
                          diariosRows.filter((r) => classificarEtapaDiarioCliente(r) === 'INFANTIL')
                            .length
                        }{' '}
                        Inf. •{' '}
                        {
                          diariosRows.filter(
                            (r) => classificarEtapaDiarioCliente(r) === 'FUNDAMENTAL'
                          ).length
                        }{' '}
                        Fund.
                        {diariosRows.filter((r) => classificarEtapaDiarioCliente(r) === 'ESPECIAL')
                          .length > 0
                          ? ` • ${
                              diariosRows.filter(
                                (r) => classificarEtapaDiarioCliente(r) === 'ESPECIAL'
                              ).length
                            } Esp.`
                          : ''}
                        )
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Índice:</span>
                      <span className="font-semibold text-emerald-700">
                        {painelOp?.totalRegistrosIndiceAlunosDiarios ??
                          painelOp?.totalLinhasIndice ??
                          0}{' '}
                        registros
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Pasta Drive ({anoReferencia}):</span>
                      <a
                        href={infoAnoAtivo?.pastaAnoUrl || PASTA_SAIDA_UNICA_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-600 font-semibold hover:underline flex items-center gap-1"
                      >
                        Abrir <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              TELA 2: DIARIOS DA ESCOLA
          ================================================================ */}
          {activeScreen === 'diarios' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <h2 className="text-sm font-bold text-slate-900">
                  Pasta de Diários de Classe (Google Drive)
                </h2>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={pastaDiariosInput}
                    onChange={(e) => setPastaDiariosInput(e.target.value)}
                    placeholder="Link ou ID da pasta dos diários no Google Drive..."
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    onClick={handleEscanearPastaDiarios}
                    disabled={!!busyMessage}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <FolderSearch className="w-3.5 h-3.5" />
                    Salvar e Escanear
                  </button>
                </div>

                {pastaDiariosInput && (
                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <span>ID:</span>
                    <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-slate-800">
                      {extrairIdPastaDrive(pastaDiariosInput)}
                    </code>
                  </div>
                )}

                <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleAtualizarIndiceLotes(false)}
                      disabled={!!busyMessage}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      Atualizar Índice
                    </button>
                    <button
                      onClick={() => handleAtualizarIndiceLotes(true)}
                      disabled={!!busyMessage}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                    >
                      Recriar Índice
                    </button>
                  </div>

                  <a
                    href={infoAnoAtivo?.pastaAnoUrl || PASTA_SAIDA_UNICA_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Pasta {anoReferencia}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Resumo rapido + Busca nos Diarios */}
              {(() => {
                const termoDiario = filtroBuscaDiarios.trim().toLowerCase();
                const diariosFiltrados = diariosRows.filter((r) =>
                  !termoDiario
                    ? true
                    : `${r.Nome || ''} ${r.Caminho || ''} ${r.Status || ''}`
                        .toLowerCase()
                        .includes(termoDiario)
                );
                const diariosInfantil = diariosFiltrados.filter(
                  (r) => classificarEtapaDiarioCliente(r) === 'INFANTIL'
                );
                const diariosFundamental = diariosFiltrados.filter(
                  (r) => classificarEtapaDiarioCliente(r) === 'FUNDAMENTAL'
                );
                const diariosEspecial = diariosFiltrados.filter(
                  (r) => classificarEtapaDiarioCliente(r) === 'ESPECIAL'
                );
                const totalErros = diariosRows.filter((r) => r.Status === 'ERRO').length;
                const totalProcessados = diariosRows.filter(
                  (r) => r.Status === 'PROCESSADO'
                ).length;

                const renderLinhaDiario = (r: any, i: number) => {
                  const linkDrive =
                    r.URL ||
                    r['Arquivo URL'] ||
                    (r['Arquivo ID'] || r.ArquivoId
                      ? `https://drive.google.com/file/d/${r['Arquivo ID'] || r.ArquivoId}/view`
                      : '');
                  return (
                    <div key={i} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate flex items-center gap-1.5">
                          <span className="truncate">{r.Nome}</span>
                          {linkDrive && (
                            <a
                              href={linkDrive}
                              target="_blank"
                              rel="noreferrer"
                              className="text-slate-400 hover:text-emerald-600 shrink-0"
                              title="Abrir diário no Google Drive"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                        <div className="text-slate-400 truncate">{r.Caminho}</div>
                        {r.Status === 'ERRO' && (r.Erro || r.Observacao || r.Mensagem) && (
                          <div className="text-[11px] text-rose-600 mt-0.5">
                            {r.Erro || r.Observacao || r.Mensagem}
                          </div>
                        )}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-semibold shrink-0 ${
                          r.Status === 'PROCESSADO'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.Status === 'ERRO'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {r.Status || 'MAPEADO'}
                      </span>
                    </div>
                  );
                };

                return (
                  <>
                    <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-slate-900">
                          {diariosRows.length} diário(s)
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                          {totalProcessados} processado(s)
                        </span>
                        {totalErros > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-semibold">
                            {totalErros} com erro
                          </span>
                        )}
                        <span className="text-slate-500">
                          Índice:{' '}
                          <strong className="text-slate-800">
                            {painelOp?.totalRegistrosIndiceAlunosDiarios ??
                              painelOp?.totalLinhasIndice ??
                              0}
                          </strong>{' '}
                          registros
                        </span>
                      </div>

                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={filtroBuscaDiarios}
                          onChange={(e) => setFiltroBuscaDiarios(e.target.value)}
                          placeholder="Filtrar diário por turma ou pasta..."
                          className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 text-xs"
                        />
                        {filtroBuscaDiarios && (
                          <button
                            type="button"
                            onClick={() => setFiltroBuscaDiarios('')}
                            className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Agrupamento por Etapa (Educacao Infantil 60% vs Ensino Fundamental 75% vs Especial) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-white rounded-xl border border-slate-200 p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="font-bold text-sm text-purple-900">
                            Educação Infantil / Jardim (Mín. 60%)
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-800">
                            {diariosInfantil.length} diário(s)
                          </span>
                        </div>
                        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
                          {diariosInfantil.length === 0 ? (
                            <div className="py-6 text-center text-slate-400">
                              Nenhum diário da Educação Infantil encontrado.
                            </div>
                          ) : (
                            diariosInfantil.map(renderLinhaDiario)
                          )}
                        </div>
                      </div>

                      <div className="bg-white rounded-xl border border-slate-200 p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="font-bold text-sm text-blue-900">
                            Ensino Fundamental 1º ao 5º Ano (Mín. 75%)
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                            {diariosFundamental.length} diário(s)
                          </span>
                        </div>
                        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
                          {diariosFundamental.length === 0 ? (
                            <div className="py-6 text-center text-slate-400">
                              Nenhum diário do Ensino Fundamental encontrado.
                            </div>
                          ) : (
                            diariosFundamental.map(renderLinhaDiario)
                          )}
                        </div>
                      </div>
                    </div>

                    {diariosEspecial.length > 0 && (
                      <div className="bg-white rounded-xl border border-slate-200 p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="font-bold text-sm text-teal-900">
                            Educação Especial / AEE
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-100 text-teal-800">
                            {diariosEspecial.length} diário(s)
                          </span>
                        </div>
                        <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 text-xs">
                          {diariosEspecial.map(renderLinhaDiario)}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* ================================================================
              TELA 3: NOVA CONFERENCIA PDF
          ================================================================ */}
          {activeScreen === 'processamento' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    Importar PDF — Bolsa Família
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleAtualizarIndiceLotes(false)}
                    disabled={!!busyMessage}
                    className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-600" />
                    Atualizar Índice (
                    {painelOp?.totalRegistrosIndiceAlunosDiarios ??
                      painelOp?.totalLinhasIndice ??
                      0}
                    )
                  </button>
                </div>

                {/* Passo 1: Ciclo e Pasta */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Ciclo Bimestral
                    </label>
                    <select
                      value={periodoId}
                      onChange={(e) => setPeriodoId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white font-medium"
                    >
                      {(
                        config?.periodosBolsaFamilia || [
                          { id: 'FEV_MAR', nome: 'Fevereiro a março' },
                          { id: 'ABR_MAI', nome: 'Abril a maio' },
                          { id: 'JUN_JUL', nome: 'Junho a julho' },
                          { id: 'AGO_SET', nome: 'Agosto a setembro' },
                          { id: 'OUT_NOV', nome: 'Outubro a novembro' }
                        ]
                      ).map((p: any) => (
                        <option key={p.id} value={p.id}>
                          {p.nome}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Ano Letivo
                    </label>
                    <input
                      type="number"
                      value={anoReferencia}
                      onChange={(e) => setAnoReferencia(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Pasta dos Diários
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={pastaDiariosInput}
                        onChange={(e) => setPastaDiariosInput(e.target.value)}
                        placeholder="Link ou ID da pasta..."
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleEscanearPastaDiarios}
                        className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold shrink-0"
                      >
                        Escanear
                      </button>
                    </div>
                  </div>
                </div>

                {/* Passo 2: Upload do PDF + Fallback Manual */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <label className="border border-dashed border-slate-300 hover:border-emerald-500 rounded-xl p-4 flex flex-col justify-center items-center text-center bg-slate-50/60 cursor-pointer transition">
                    <FileUp className="w-6 h-6 text-emerald-600 mb-1.5" />
                    <span className="text-xs font-bold text-slate-800">
                      Selecionar PDF do Bolsa Família
                    </span>
                    <input
                      key={pdfInputKey}
                      type="file"
                      accept="application/pdf"
                      onChange={handleSelecionarPdf}
                      className="hidden"
                    />
                    <span className="text-[11px] text-slate-500 mt-0.5">
                      {pdfFile ? pdfFile.name : 'Extração automática no navegador'}
                    </span>
                  </label>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Colar nomes manualmente (opcional)
                    </label>
                    <textarea
                      rows={3}
                      value={textoManual}
                      onChange={(e) => handleTextoManualChange(e.target.value)}
                      placeholder="Cole uma lista de nomes caso não utilize o PDF..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                </div>

                {/* Pre-visualizacao Instantanea dos Alunos Extraidos */}
                {alunosPreview.length > 0 && (
                  <div className="border border-emerald-200 rounded-xl overflow-hidden">
                    <div className="bg-emerald-50 px-3.5 py-2 flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-900">
                        {alunosPreview.length} aluno(s) identificado(s)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAlunosPreview([]);
                          setPdfFile(null);
                          setPdfBase64('');
                          setTextoManual('');
                          setPdfInputKey((k) => k + 1);
                        }}
                        className="text-xs text-emerald-700 hover:underline font-medium"
                      >
                        Limpar tudo
                      </button>
                    </div>
                    <div className="max-h-52 overflow-y-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 text-slate-600 sticky top-0">
                          <tr>
                            <th className="text-left px-3 py-1.5">#</th>
                            <th className="text-left px-3 py-1.5">Nome</th>
                            <th className="text-left px-3 py-1.5">NIS</th>
                            <th className="text-left px-3 py-1.5">Nasc.</th>
                            <th className="text-left px-3 py-1.5">Responsável</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {alunosPreview.map((a, idx) => (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="px-3 py-1.5 text-slate-400">{idx + 1}</td>
                              <td className="px-3 py-1.5 font-semibold">{a.nome}</td>
                              <td className="px-3 py-1.5 font-mono">{a.nis || '-'}</td>
                              <td className="px-3 py-1.5">{a.dataNascimento || '-'}</td>
                              <td className="px-3 py-1.5 text-slate-600">
                                {a.responsavelFamiliar || '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    onClick={handleIniciarConferencia}
                    disabled={!!busyMessage}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs disabled:opacity-50"
                  >
                    Processar Conferência
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              TELA 4: MESA DE CONFERENCIA DO CICLO + SPLIT-VIEW
          ================================================================ */}
          {activeScreen === 'conferencia' && (
            <div className="space-y-4">
              {/* Cabecalho do Ciclo + Barra de Fluxo Reorganizada */}
              <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2.5 no-print">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-slate-900">
                      {dadosCiclo?.cicloBolsaAtual?.rotulo || abaCicloSelecionada || 'Ciclo Ativo'}
                    </span>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-600">
                      <strong className="text-slate-900">{conferidosRows.length}</strong> de{' '}
                      <strong className="text-slate-900">{resumo.total || 0}</strong> conferidos
                    </span>
                    {contagemPendencias.total > 0 ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold text-[11px]">
                        {contagemPendencias.total} pendente{contagemPendencias.total > 1 ? 's' : ''}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-[11px] inline-flex items-center gap-1">
                        <Check className="w-3 h-3" /> Sem pendências
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (activeTabCiclo === 'movimentacoes' || activeTabCiclo === 'abaixoLimite') {
                          setTimeout(() => window.print(), 100);
                        } else {
                          trocarAbaCiclo('abaixoLimite');
                          setTimeout(() => window.print(), 150);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5"
                      title={
                        activeTabCiclo === 'movimentacoes'
                          ? 'Imprimir lista de Movimentações'
                          : 'Imprimir lista Abaixo do Limite'
                      }
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Imprimir
                    </button>

                    <button
                      type="button"
                      onClick={handleAprovarLista}
                      disabled={!!busyMessage}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Aprovar Ciclo
                    </button>
                  </div>
                </div>

                {/* Abas de Fluxo Principal + Abas de Apoio */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        {
                          id: 'pendencias',
                          label: 'Pendências',
                          count: contagemPendencias.total,
                          tone: contagemPendencias.total > 0 ? 'amber' : 'emerald'
                        },
                        {
                          id: 'abaixoLimite',
                          label: 'Abaixo do Limite',
                          count: abaixoLimiteRows.length,
                          tone: abaixoLimiteRows.length > 0 ? 'rose' : 'slate'
                        },
                        {
                          id: 'movimentacoes',
                          label: 'Movimentações',
                          count: movimentacoesRows.length,
                          tone: movimentacoesRows.length > 0 ? 'indigo' : 'slate'
                        },
                        {
                          id: 'conferidos',
                          label: 'Conferidos',
                          count: conferidosRows.length,
                          tone: 'slate'
                        }
                      ] as {
                        id: TabCicloId;
                        label: string;
                        count: number;
                        tone: 'amber' | 'emerald' | 'rose' | 'indigo' | 'slate';
                      }[]
                    ).map((t) => {
                      const ativa = activeTabCiclo === t.id;
                      const badgeTone = ativa
                        ? 'bg-white/20 text-white'
                        : t.tone === 'amber'
                          ? 'bg-amber-100 text-amber-800'
                          : t.tone === 'rose'
                            ? 'bg-rose-100 text-rose-800'
                            : t.tone === 'indigo'
                              ? 'bg-indigo-100 text-indigo-800'
                              : t.tone === 'emerald'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-white text-slate-700';
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => trocarAbaCiclo(t.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                            ativa
                              ? 'bg-slate-900 text-white shadow-xs'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          }`}
                        >
                          <span>{t.label}</span>
                          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${badgeTone}`}>
                            {t.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5 sm:pl-2 sm:border-l sm:border-slate-200">
                    {(
                      [
                        { id: 'vinculos', label: 'Vínculos NIS', count: vinculos.length },
                        {
                          id: 'historico',
                          label: 'Histórico',
                          count:
                            dadosCiclo?.visoes?.historico?.total ||
                            dadosCiclo?.visoes?.historico?.rows?.length ||
                            0
                        }
                      ] as { id: TabCicloId; label: string; count: number }[]
                    ).map((t) => {
                      const ativa = activeTabCiclo === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => trocarAbaCiclo(t.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                            ativa
                              ? 'bg-slate-800 text-white'
                              : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          <span>{t.label}</span>
                          <span
                            className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                              ativa ? 'bg-slate-600 text-white' : 'bg-slate-200/70 text-slate-700'
                            }`}
                          >
                            {t.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* ============================================================
                  SUBTELA 1: PENDENCIAS (UNIFICADA COM FILTRO INTERNO + SPLIT-VIEW)
              ============================================================ */}
              {activeTabCiclo === 'pendencias' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 no-print">
                  {/* Coluna Esquerda (5 cols): Fila Unificada com Filtro Interno */}
                  <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 flex flex-col max-h-[72vh]">
                    <div className="p-3.5 border-b border-slate-100 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-sm text-slate-900">
                          Fila de Pendências ({linhasPendenciasFiltradas.length})
                        </h3>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          ↑ ↓ Navegar
                        </span>
                      </div>

                      {/* Filtro interno que substitui as abas redundantes */}
                      <div className="flex flex-wrap gap-1">
                        {(
                          [
                            { id: 'TODAS', label: 'Todas', count: contagemPendencias.total },
                            {
                              id: 'NAO_ENCONTRADO',
                              label: 'Não encontrados',
                              count: contagemPendencias.naoEncontrados
                            },
                            {
                              id: 'REVISAR',
                              label: 'Para revisar',
                              count: contagemPendencias.revisar
                            }
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFiltroTipoPendencia(f.id)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition flex items-center gap-1 ${
                              filtroTipoPendencia === f.id
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            <span>{f.label}</span>
                            <span className="opacity-80">({f.count})</span>
                          </button>
                        ))}
                      </div>

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={filtroBuscaTabela}
                          onChange={(e) => setFiltroBuscaTabela(e.target.value)}
                          placeholder="Filtrar por nome, NIS ou turma..."
                          className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 text-xs"
                        />
                        {filtroBuscaTabela && (
                          <button
                            type="button"
                            onClick={() => setFiltroBuscaTabela('')}
                            className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                            title="Limpar busca"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="divide-y divide-slate-100 overflow-y-auto flex-1">
                      {linhasPendenciasFiltradas.map((item, idx) => {
                        const chaveItem = obterChaveAlunoCiclo(item);
                        const selecionado =
                          !alunoRevinculacaoOrigem &&
                          !!alunoRevisaoSel &&
                          obterChaveAlunoCiclo(alunoRevisaoSel) === chaveItem;
                        const isNaoEnc = item._categoriaPendencia === 'NAO_ENCONTRADO';
                        return (
                          <div
                            key={`${chaveItem}_${idx}`}
                            onClick={() => selecionarAlunoParaRevisao(item)}
                            className={`p-3 cursor-pointer transition ${
                              selecionado
                                ? 'bg-emerald-50 border-l-4 border-emerald-600'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-bold text-xs text-slate-900 leading-snug">
                                {item['Nome no Bolsa Familia']}
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                  isNaoEnc
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {item._tipoPendencia}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-x-3">
                              <span>NIS: {item['NIS Bolsa Familia'] || '-'}</span>
                              <span>Nasc.: {item['Dt. Nasc. Bolsa Familia'] || '-'}</span>
                              {item['Turma'] && <span>Turma: {item['Turma']}</span>}
                            </div>
                            {item['Melhor match no diario'] && (
                              <div className="text-[11px] text-indigo-700 mt-1 truncate">
                                Sugestão: {item['Melhor match no diario']}
                              </div>
                            )}
                            {item['Observacoes'] && (
                              <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                                {item['Observacoes']}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {linhasPendenciasFiltradas.length === 0 && (
                        <div className="p-6 text-center space-y-3">
                          {contagemPendencias.total === 0 ? (
                            <>
                              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                                <CheckCircle2 className="w-5 h-5" />
                              </div>
                              <div className="space-y-1">
                                <div className="text-sm font-bold text-emerald-800">
                                  Todas as pendências foram resolvidas!
                                </div>
                                <div className="text-xs text-slate-500">
                                  Siga para a próxima etapa da conferência:
                                </div>
                              </div>
                              <div className="flex flex-wrap justify-center gap-2 pt-1">
                                {abaixoLimiteRows.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => trocarAbaCiclo('abaixoLimite')}
                                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                                  >
                                    Abaixo do Limite ({abaixoLimiteRows.length})
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {movimentacoesRows.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => trocarAbaCiclo('movimentacoes')}
                                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                                  >
                                    Movimentações ({movimentacoesRows.length})
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => trocarAbaCiclo('conferidos')}
                                  className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                                >
                                  Ver Conferidos ({conferidosRows.length})
                                </button>
                              </div>
                            </>
                          ) : (
                            <div className="space-y-2 py-4">
                              <div className="text-xs text-slate-500">
                                Nenhum aluno pendente corresponde ao filtro atual.
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setFiltroTipoPendencia('TODAS');
                                  setFiltroBuscaTabela('');
                                }}
                                className="px-3 py-1 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                              >
                                Limpar filtros
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Coluna Direita (7 cols): Mesa de Revisao Assistida Lado a Lado */}
                  <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                    {alunoRevinculacaoOrigem && (
                      <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-indigo-900 font-semibold">
                          Revinculando aluno vindo de {alunoRevinculacaoOrigem.labelOrigem} — localize no diário e confirme o vínculo.
                        </span>
                        <button
                          type="button"
                          onClick={() => trocarAbaCiclo(alunoRevinculacaoOrigem.origemTab)}
                          className="px-2.5 py-1 rounded-md bg-white border border-indigo-300 hover:bg-indigo-100 text-indigo-800 font-semibold inline-flex items-center gap-1"
                        >
                          <ArrowLeft className="w-3 h-3" />
                          Voltar
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                      <h3 className="font-bold text-sm text-slate-900">
                        Localizar Aluno nos Diários
                      </h3>
                      {alunoRevisaoSel && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              ajusteDiretoPendenciaAberto
                                ? setAjusteDiretoPendenciaAberto(false)
                                : abrirAjusteDiretoPendencia(alunoRevisaoSel)
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition ${
                              ajusteDiretoPendenciaAberto
                                ? 'bg-slate-900 text-white'
                                : ehCasoDadosIncompletos(alunoRevisaoSel)
                                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                  : 'border border-slate-300 hover:bg-slate-50 text-slate-700'
                            }`}
                            title="Preencher presenças e faltas diretamente (ideal para Dados incompletos)"
                          >
                            <Edit3 className="w-3 h-3" />
                            Ajustar P/F
                          </button>
                          <button
                            type="button"
                            onClick={() => abrirModalMovimentacao(alunoRevisaoSel)}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                          >
                            Transferido / Exceção
                          </button>
                        </div>
                      )}
                    </div>

                    {!alunoRevisaoSel ? (
                      <div className="py-12 text-center text-xs text-slate-400">
                        {contagemPendencias.total === 0
                          ? 'Nenhuma pendência para revisar. Você já pode conferir as demais abas ou aprovar o ciclo.'
                          : 'Selecione um aluno na fila à esquerda.'}
                      </div>
                    ) : (
                      <>
                        {/* Cartao do Aluno Selecionado */}
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-bold text-sm text-slate-900">
                              {alunoRevisaoSel['Nome no Bolsa Familia']}
                            </div>
                            {alunoRevisaoSel._tipoPendencia && (
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  alunoRevisaoSel._categoriaPendencia === 'NAO_ENCONTRADO'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {alunoRevisaoSel._tipoPendencia}
                              </span>
                            )}
                          </div>
                          <div className="text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="inline-flex items-center gap-1.5">
                              <strong>NIS:</strong>{' '}
                              <span className="font-mono">
                                {alunoRevisaoSel['NIS Bolsa Familia'] || '-'}
                              </span>
                              {alunoRevisaoSel['NIS Bolsa Familia'] && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    copiarTexto(
                                      alunoRevisaoSel['NIS Bolsa Familia'],
                                      `REV_${obterChaveAlunoCiclo(alunoRevisaoSel)}`
                                    )
                                  }
                                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1 text-[10px]"
                                >
                                  {copiedNis === `REV_${obterChaveAlunoCiclo(alunoRevisaoSel)}` ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-600" /> Copiado
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" /> Copiar
                                    </>
                                  )}
                                </button>
                              )}
                            </span>
                            <span>
                              <strong>Nasc.:</strong>{' '}
                              {alunoRevisaoSel['Dt. Nasc. Bolsa Familia'] || '-'}
                            </span>
                            <span>
                              <strong>Resp.:</strong>{' '}
                              {alunoRevisaoSel['Responsavel familiar Bolsa Familia'] || '-'}
                            </span>
                          </div>
                          {(alunoRevisaoSel['Melhor match no diario'] ||
                            alunoRevisaoSel['Observacoes']) && (
                            <div className="pt-1.5 mt-1 border-t border-slate-200/80 text-[11px] text-slate-600 flex flex-wrap gap-x-4 gap-y-0.5">
                              {alunoRevisaoSel['Melhor match no diario'] && (
                                <span className="text-indigo-700 font-medium">
                                  Sugestão do sistema: {alunoRevisaoSel['Melhor match no diario']}
                                </span>
                              )}
                              {alunoRevisaoSel['Observacoes'] && (
                                <span>Obs.: {alunoRevisaoSel['Observacoes']}</span>
                              )}
                            </div>
                          )}

                          {ehCasoDadosIncompletos(alunoRevisaoSel) && !ajusteDiretoPendenciaAberto && (
                            <div className="pt-1.5 mt-1 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-blue-800">
                              <span>
                                <strong>Dados incompletos:</strong> você pode lançar P/F direto aqui
                                ou buscar em outro diário abaixo.
                              </span>
                              <button
                                type="button"
                                onClick={() => abrirAjusteDiretoPendencia(alunoRevisaoSel)}
                                className="px-2 py-0.5 rounded bg-blue-100 hover:bg-blue-200 text-blue-900 font-semibold"
                              >
                                Abrir Ajuste P/F
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Ajuste Direto de P/F (ideal para Dados Incompletos) */}
                        {ajusteDiretoPendenciaAberto && (
                          <div className="p-3.5 rounded-lg bg-blue-50/70 border border-blue-200 space-y-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-blue-950">
                                Ajuste Direto de Frequência (P/F)
                              </span>
                              <button
                                type="button"
                                onClick={() => setAjusteDiretoPendenciaAberto(false)}
                                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                              >
                                Fechar ✕
                              </button>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                              <div className="col-span-2 sm:col-span-1">
                                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                                  Turma
                                </label>
                                <input
                                  type="text"
                                  value={formAjustePendencia.turma}
                                  onChange={(e) =>
                                    setFormAjustePendencia({
                                      ...formAjustePendencia,
                                      turma: e.target.value
                                    })
                                  }
                                  placeholder="Ex: 3º ANO A"
                                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-slate-600 mb-0.5">
                                  Pres. ({mesesCiclo.mes1})
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={formAjustePendencia.presencasMes1}
                                  onChange={(e) =>
                                    setFormAjustePendencia({
                                      ...formAjustePendencia,
                                      presencasMes1: Number(e.target.value)
                                    })
                                  }
                                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-slate-600 mb-0.5">
                                  Faltas ({mesesCiclo.mes1})
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={formAjustePendencia.faltasMes1}
                                  onChange={(e) =>
                                    setFormAjustePendencia({
                                      ...formAjustePendencia,
                                      faltasMes1: Number(e.target.value)
                                    })
                                  }
                                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-slate-600 mb-0.5">
                                  Pres. ({mesesCiclo.mes2})
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={formAjustePendencia.presencasMes2}
                                  onChange={(e) =>
                                    setFormAjustePendencia({
                                      ...formAjustePendencia,
                                      presencasMes2: Number(e.target.value)
                                    })
                                  }
                                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-slate-600 mb-0.5">
                                  Faltas ({mesesCiclo.mes2})
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={formAjustePendencia.faltasMes2}
                                  onChange={(e) =>
                                    setFormAjustePendencia({
                                      ...formAjustePendencia,
                                      faltasMes2: Number(e.target.value)
                                    })
                                  }
                                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                />
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={formAjustePendencia.observacao}
                                onChange={(e) =>
                                  setFormAjustePendencia({
                                    ...formAjustePendencia,
                                    observacao: e.target.value
                                  })
                                }
                                placeholder="Observação / justificativa (opcional)..."
                                className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                              />
                              <button
                                type="button"
                                onClick={handleSalvarAjusteDiretoPendencia}
                                disabled={!!busyMessage}
                                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                              >
                                Salvar P/F
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Chips rapidos de Turma (clicavel com toggle + Todas) */}
                        {turmasConhecidas.length > 0 && (
                          <div className="space-y-1">
                            <div className="text-[11px] font-semibold text-slate-500">
                              Filtrar por turma (opcional):
                            </div>
                            <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                              <button
                                type="button"
                                onClick={() => setBuscaRevTurma('')}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition ${
                                  !buscaRevTurma
                                    ? 'bg-slate-800 text-white border-slate-800'
                                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                              >
                                Todas
                              </button>
                              {turmasConhecidas.map((t) => (
                                <button
                                  key={t}
                                  type="button"
                                  onClick={() => setBuscaRevTurma(buscaRevTurma === t ? '' : t)}
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition ${
                                    buscaRevTurma === t
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {t}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleBuscarCandidatosRevisao();
                          }}
                          className="space-y-2.5"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                            <div className="sm:col-span-2">
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Nome no Diário
                              </label>
                              <input
                                type="text"
                                value={buscaRevNome}
                                onChange={(e) => setBuscaRevNome(e.target.value)}
                                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Série / Turma
                              </label>
                              <input
                                type="text"
                                value={buscaRevTurma}
                                onChange={(e) => setBuscaRevTurma(e.target.value)}
                                placeholder="Ex: 5 ANO C"
                                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Nº Chamada
                              </label>
                              <input
                                type="text"
                                value={buscaRevChamada}
                                onChange={(e) => setBuscaRevChamada(e.target.value)}
                                placeholder="Ex: 14"
                                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={buscaRevObs}
                              onChange={(e) => setBuscaRevObs(e.target.value)}
                              placeholder="Observação opcional..."
                              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                            <button
                              type="submit"
                              disabled={buscandoRevisao}
                              className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                            >
                              <Search className="w-3.5 h-3.5" />
                              {buscandoRevisao ? 'Buscando...' : 'Buscar'}
                            </button>
                          </div>
                        </form>

                        {buscaRevRealizada && !buscandoRevisao && candidatosRevisao.length === 0 && (
                          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <strong>Nenhum aluno encontrado nos diários</strong> com esses filtros.
                              Tente buscar apenas pelo primeiro nome, limpar a turma ou registrar
                              como transferência/exceção.
                            </div>
                            {buscaRevTurma && (
                              <button
                                type="button"
                                onClick={() => handleBuscarCandidatosRevisao({ limparTurma: true })}
                                className="px-2.5 py-1 rounded-md bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-semibold shrink-0"
                              >
                                Buscar em todas as turmas
                              </button>
                            )}
                          </div>
                        )}

                        {candidatosRevisao.length > 0 && (
                          <div className="space-y-2.5 pt-1">
                            <div className="border border-slate-200 rounded-lg overflow-hidden">
                              <table className="w-full text-xs">
                                <thead className="bg-slate-50 text-slate-600">
                                  <tr>
                                    <th className="px-3 py-2 text-left">Sel.</th>
                                    <th className="px-3 py-2 text-left">Nome no Diário</th>
                                    <th className="px-3 py-2 text-left">Turma</th>
                                    <th className="px-3 py-2 text-left">{mesesCiclo.mes1}</th>
                                    <th className="px-3 py-2 text-left">{mesesCiclo.mes2}</th>
                                    <th className="px-3 py-2 text-left">Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {candidatosRevisao.map((c, idx) => (
                                    <tr
                                      key={idx}
                                      onClick={() => setCandidatoSelIndex(idx)}
                                      className={`cursor-pointer ${
                                        candidatoSelIndex === idx
                                          ? 'bg-emerald-50 font-medium'
                                          : 'hover:bg-slate-50'
                                      }`}
                                    >
                                      <td className="px-3 py-1.5">
                                        <input
                                          type="radio"
                                          checked={candidatoSelIndex === idx}
                                          onChange={() => setCandidatoSelIndex(idx)}
                                        />
                                      </td>
                                      <td className="px-3 py-1.5">{c.nomeAluno}</td>
                                      <td className="px-3 py-1.5">
                                        {c.turma} {c.numeroChamada ? `(#${c.numeroChamada})` : ''}
                                      </td>
                                      <td className="px-3 py-1.5">
                                        {c.percentualMes1Texto || '-'} ({c.presencasMes1 || 0}P /{' '}
                                        {c.faltasMes1 || 0}F)
                                      </td>
                                      <td className="px-3 py-1.5">
                                        {c.percentualMes2Texto || '-'} ({c.presencasMes2 || 0}P /{' '}
                                        {c.faltasMes2 || 0}F)
                                      </td>
                                      <td className="px-3 py-1.5">{c.statusPercentual || '-'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>

                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={handleConfirmarRevisao}
                                disabled={!!busyMessage}
                                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Confirmar Vínculo
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* ============================================================
                  SUBTELA 2: ABAIXO DO LIMITE (Folha de Impressao A4 + Acoes Completas)
              ============================================================ */}
              {activeTabCiclo === 'abaixoLimite' && (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="p-4 border-b border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-sm text-slate-900">
                          Alunos Abaixo do Limite — {abaCicloSelecionada}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Mínimo: 60% Infantil • 75% Fundamental. Marque <strong>Lançado</strong>{' '}
                          conforme registrar no Portal Presença/MEC.
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold no-print">
                        {resumoLancamentoAbaixo.lancados} de {resumoLancamentoAbaixo.total} lançados
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                      <div className="flex flex-wrap gap-1">
                        {(
                          [
                            { id: 'TODOS', label: 'Todos', count: resumoLancamentoAbaixo.total },
                            {
                              id: 'PENDENTES',
                              label: 'Falta lançar',
                              count: resumoLancamentoAbaixo.pendentes
                            },
                            {
                              id: 'LANCADOS',
                              label: 'Lançados',
                              count: resumoLancamentoAbaixo.lancados
                            }
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFiltroLancadosAbaixo(f.id)}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                              filtroLancadosAbaixo === f.id
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            {f.label} ({f.count})
                          </button>
                        ))}
                      </div>

                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={filtroBuscaTabela}
                          onChange={(e) => setFiltroBuscaTabela(e.target.value)}
                          placeholder="Buscar aluno, NIS ou turma..."
                          className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 text-xs"
                        />
                        {filtroBuscaTabela && (
                          <button
                            type="button"
                            onClick={() => setFiltroBuscaTabela('')}
                            className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2.5 text-left">Lançado</th>
                          <th className="px-3 py-2.5 text-left">Turma</th>
                          <th className="px-3 py-2.5 text-left">Aluno no Bolsa Família</th>
                          <th className="px-3 py-2.5 text-left">{mesesCiclo.mes1}</th>
                          <th className="px-3 py-2.5 text-left">{mesesCiclo.mes2}</th>
                          <th className="px-3 py-2.5 text-left">Observação / Situação</th>
                          <th className="px-3 py-2.5 text-right no-print">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {abaixoLimiteFiltrados.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                              {abaixoLimiteRows.length === 0
                                ? 'Nenhum aluno abaixo do limite de frequência neste ciclo.'
                                : 'Nenhum aluno encontrado com o filtro selecionado.'}
                            </td>
                          </tr>
                        ) : (
                          abaixoLimiteFiltrados.map(({ row, idx, lancado }) => {
                            const chaveEstavel = obterChaveAlunoCiclo(row);
                            const editKey = `ABAIXO|${chaveEstavel}`;
                            const copyKey = `ABAIXO_NIS_${chaveEstavel}_${idx}`;
                            const editando = editandoLinhaKey === editKey;
                            const isInfantil = /JARDIM|\bJD\b|INFANTIL|PRE/i.test(
                              String(row['Turma'] || '')
                            );
                            const situacao = String(
                              row['Situacao do aluno'] || row['Observacao'] || ''
                            );
                            const isTransferido = /TRANSFERID|REMANEJAD|EVADID/i.test(situacao);

                            return (
                              <tr
                                key={`${chaveEstavel}_${idx}`}
                                className={
                                  lancado ? 'bg-emerald-50/40 text-slate-500' : 'hover:bg-slate-50'
                                }
                              >
                                <td className="px-3 py-2.5">
                                  <input
                                    type="checkbox"
                                    checked={lancado}
                                    onChange={() => alternarLancado('ABAIXO', row, idx)}
                                    className="w-4 h-4 rounded text-emerald-600"
                                  />
                                </td>
                                <td className="px-3 py-2.5 font-semibold">
                                  <div>{row['Turma'] || '-'}</div>
                                  <span
                                    className={`inline-block mt-0.5 px-1.5 py-0.2 rounded text-[10px] ${
                                      isInfantil
                                        ? 'bg-purple-100 text-purple-800'
                                        : 'bg-blue-100 text-blue-800'
                                    }`}
                                  >
                                    Mín. {isInfantil ? '60%' : '75%'}
                                  </span>
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="font-bold text-slate-900">
                                    {row['Nome no Bolsa Familia']}
                                  </div>
                                  {row['NIS Bolsa Familia'] && (
                                    <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
                                      <span className="font-mono">
                                        NIS: {row['NIS Bolsa Familia']}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          copiarTexto(row['NIS Bolsa Familia'], copyKey)
                                        }
                                        className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center gap-1 no-print"
                                      >
                                        {copiedNis === copyKey ? (
                                          <>
                                            <Check className="w-3 h-3 text-emerald-600" /> Copiado
                                          </>
                                        ) : (
                                          <>
                                            <Copy className="w-3 h-3" /> Copiar
                                          </>
                                        )}
                                      </button>
                                    </div>
                                  )}
                                </td>

                                {/* Mes 1 */}
                                <td className="px-3 py-2.5">
                                  {editando ? (
                                    <div className="flex items-center gap-1.5">
                                      <label className="text-[10px]">
                                        P:
                                        <input
                                          type="number"
                                          min={0}
                                          value={formAjuste.presencasMes1}
                                          onChange={(e) =>
                                            setFormAjuste({
                                              ...formAjuste,
                                              presencasMes1: Number(e.target.value)
                                            })
                                          }
                                          className="w-14 ml-1 px-1.5 py-1 border rounded"
                                        />
                                      </label>
                                      <label className="text-[10px]">
                                        F:
                                        <input
                                          type="number"
                                          min={0}
                                          value={formAjuste.faltasMes1}
                                          onChange={(e) =>
                                            setFormAjuste({
                                              ...formAjuste,
                                              faltasMes1: Number(e.target.value)
                                            })
                                          }
                                          className="w-14 ml-1 px-1.5 py-1 border rounded"
                                        />
                                      </label>
                                    </div>
                                  ) : (
                                    <div>
                                      <span className="font-bold text-rose-700">
                                        {row['Presenca Mes 1'] || '-'}
                                      </span>
                                      <div className="text-[11px] text-slate-500">
                                        {row['Presencas Mes 1'] || 0}P • {row['Faltas Mes 1'] || 0}F
                                      </div>
                                    </div>
                                  )}
                                </td>

                                {/* Mes 2 */}
                                <td className="px-3 py-2.5">
                                  {editando ? (
                                    <div className="flex items-center gap-1.5">
                                      <label className="text-[10px]">
                                        P:
                                        <input
                                          type="number"
                                          min={0}
                                          value={formAjuste.presencasMes2}
                                          onChange={(e) =>
                                            setFormAjuste({
                                              ...formAjuste,
                                              presencasMes2: Number(e.target.value)
                                            })
                                          }
                                          className="w-14 ml-1 px-1.5 py-1 border rounded"
                                        />
                                      </label>
                                      <label className="text-[10px]">
                                        F:
                                        <input
                                          type="number"
                                          min={0}
                                          value={formAjuste.faltasMes2}
                                          onChange={(e) =>
                                            setFormAjuste({
                                              ...formAjuste,
                                              faltasMes2: Number(e.target.value)
                                            })
                                          }
                                          className="w-14 ml-1 px-1.5 py-1 border rounded"
                                        />
                                      </label>
                                    </div>
                                  ) : (
                                    <div>
                                      <span className="font-bold text-rose-700">
                                        {row['Presenca Mes 2'] || '-'}
                                      </span>
                                      <div className="text-[11px] text-slate-500">
                                        {row['Presencas Mes 2'] || 0}P • {row['Faltas Mes 2'] || 0}F
                                      </div>
                                    </div>
                                  )}
                                </td>

                                <td className="px-3 py-2.5">
                                  {isTransferido && (
                                    <span className="inline-block mb-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                                      ALERTA: {situacao}
                                    </span>
                                  )}
                                  {editando ? (
                                    <input
                                      type="text"
                                      value={formAjuste.observacao}
                                      onChange={(e) =>
                                        setFormAjuste({ ...formAjuste, observacao: e.target.value })
                                      }
                                      placeholder="Motivo / observação"
                                      className="w-full px-2 py-1 border rounded text-xs"
                                    />
                                  ) : (
                                    <div className="text-slate-600">
                                      {row['Observacao'] || row['Observacoes'] || '-'}
                                    </div>
                                  )}
                                </td>

                                <td className="px-3 py-2.5 text-right no-print">
                                  {editando ? (
                                    <div className="flex justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => salvarEdicaoFrequencia(row)}
                                        className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold"
                                      >
                                        Salvar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditandoLinhaKey('')}
                                        className="px-2 py-1 rounded bg-slate-200 text-slate-700"
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex justify-end flex-wrap gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => iniciarEdicaoFrequencia(row, 'ABAIXO')}
                                        className="px-2 py-1 rounded-lg border border-slate-300 hover:bg-slate-100 inline-flex items-center gap-1 font-medium"
                                      >
                                        <Edit3 className="w-3 h-3" /> Editar P/F
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => abrirModalMovimentacao(row)}
                                        className="px-2 py-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold"
                                        title="Registrar transferência, remanejamento ou exceção"
                                      >
                                        Exceção
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAlunoDeclaracaoInicial({
                                            nome:
                                              row['Nome encontrado no diario'] ||
                                              row['Nome no Bolsa Familia'] ||
                                              '',
                                            turma: row['Turma'] || ''
                                          });
                                          setActiveScreen('declaracao');
                                        }}
                                        className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white inline-flex items-center gap-1 font-semibold"
                                        title="Gerar Declaração de Frequência com Faltas para este aluno"
                                      >
                                        <FileText className="w-3 h-3" /> Declaração
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  SUBTELA 3: MOVIMENTACOES / TRANSFERIDOS / EXCECOES
              ============================================================ */}
              {activeTabCiclo === 'movimentacoes' && (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="p-4 border-b border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-sm text-slate-900">
                          Movimentações e Exceções — {abaCicloSelecionada}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Transferidos, remanejados e exceções registradas no ciclo. Você pode
                          editar a exceção ou revincular o aluno a um diário se necessário.
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold no-print">
                        {resumoLancamentoMov.lancados} de {resumoLancamentoMov.total} lançados
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                      <div className="flex flex-wrap gap-1">
                        {(
                          [
                            { id: 'TODOS', label: 'Todos', count: resumoLancamentoMov.total },
                            {
                              id: 'PENDENTES',
                              label: 'Falta lançar',
                              count: resumoLancamentoMov.pendentes
                            },
                            {
                              id: 'LANCADOS',
                              label: 'Lançados',
                              count: resumoLancamentoMov.lancados
                            }
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFiltroLancadosMov(f.id)}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                              filtroLancadosMov === f.id
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            {f.label} ({f.count})
                          </button>
                        ))}
                      </div>

                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={filtroBuscaTabela}
                          onChange={(e) => setFiltroBuscaTabela(e.target.value)}
                          placeholder="Buscar aluno, NIS ou situação..."
                          className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 text-xs"
                        />
                        {filtroBuscaTabela && (
                          <button
                            type="button"
                            onClick={() => setFiltroBuscaTabela('')}
                            className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2.5 text-left">Lançado</th>
                          <th className="px-3 py-2.5 text-left">Aluno no Bolsa Família</th>
                          <th className="px-3 py-2.5 text-left">Turma</th>
                          <th className="px-3 py-2.5 text-left">Situação / Movimentação</th>
                          <th className="px-3 py-2.5 text-left">{mesesCiclo.mes1}</th>
                          <th className="px-3 py-2.5 text-left">{mesesCiclo.mes2}</th>
                          <th className="px-3 py-2.5 text-left">Observação</th>
                          <th className="px-3 py-2.5 text-right no-print">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {movimentacoesFiltradas.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                              {movimentacoesRows.length === 0 ? (
                                <>
                                  Nenhuma movimentação ou exceção registrada neste ciclo. Você pode
                                  registrar pela aba <strong>Pendências</strong>,{' '}
                                  <strong>Abaixo do Limite</strong> ou <strong>Conferidos</strong>.
                                </>
                              ) : (
                                'Nenhum registro encontrado com o filtro selecionado.'
                              )}
                            </td>
                          </tr>
                        ) : (
                          movimentacoesFiltradas.map(({ row, idx, lancado }) => {
                            const chaveEstavel = obterChaveAlunoCiclo(row);
                            const copyKey = `MOV_NIS_${chaveEstavel}_${idx}`;
                            return (
                              <tr
                                key={`${chaveEstavel}_${idx}`}
                                className={
                                  lancado ? 'bg-emerald-50/40 text-slate-500' : 'hover:bg-slate-50'
                                }
                              >
                                <td className="px-3 py-2.5">
                                  <input
                                    type="checkbox"
                                    checked={lancado}
                                    onChange={() => alternarLancado('MOV', row, idx)}
                                    className="w-4 h-4 rounded text-emerald-600"
                                  />
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="font-bold text-slate-900">
                                    {row['Nome no Bolsa Familia']}
                                  </div>
                                  {row['NIS Bolsa Familia'] && (
                                    <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
                                      <span className="font-mono">
                                        NIS: {row['NIS Bolsa Familia']}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          copiarTexto(row['NIS Bolsa Familia'], copyKey)
                                        }
                                        className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center gap-1 no-print"
                                      >
                                        {copiedNis === copyKey ? (
                                          <>
                                            <Check className="w-3 h-3 text-emerald-600" /> Copiado
                                          </>
                                        ) : (
                                          <>
                                            <Copy className="w-3 h-3" /> Copiar
                                          </>
                                        )}
                                      </button>
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 font-semibold">
                                  {row['Turma'] || '-'}
                                </td>
                                <td className="px-3 py-2.5">
                                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px]">
                                    {row['Situacao do aluno'] ||
                                      row['Status do percentual'] ||
                                      'Movimentação / Transferido'}
                                  </span>
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="font-semibold">
                                    {row['Presenca Mes 1'] || 'Sem registro'}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {row['Presencas Mes 1'] || 0}P • {row['Faltas Mes 1'] || 0}F
                                  </div>
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="font-semibold">
                                    {row['Presenca Mes 2'] || 'Sem registro'}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {row['Presencas Mes 2'] || 0}P • {row['Faltas Mes 2'] || 0}F
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 text-slate-600 max-w-xs">
                                  {row['Observacao'] || row['Observacoes'] || '-'}
                                </td>
                                <td className="px-3 py-2.5 text-right no-print">
                                  <div className="flex justify-end flex-wrap gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => abrirModalMovimentacao(row)}
                                      className="px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-xs"
                                    >
                                      Editar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        iniciarRevinculacaoEmDiario(
                                          row,
                                          'movimentacoes',
                                          'Movimentações'
                                        )
                                      }
                                      className="px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-xs inline-flex items-center gap-1"
                                      title="Localizar este aluno no diário e desfazer a exceção"
                                    >
                                      <Link2 className="w-3 h-3" /> Vincular Diário
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  SUBTELA 4: CONFERIDOS (CONSULTA E AJUSTES RAPIDOS)
              ============================================================ */}
              {activeTabCiclo === 'conferidos' && (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-sm text-slate-900">
                        Alunos Conferidos ({conferidosFiltrados.length})
                      </h3>
                      <div className="flex gap-1">
                        {(
                          [
                            { id: 'TODOS', label: 'Todos' },
                            { id: 'OK', label: 'OK' },
                            { id: 'ABAIXO', label: 'Abaixo do limite' }
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFiltroStatusConferidos(f.id)}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition ${
                              filtroStatusConferidos === f.id
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="relative w-full sm:w-64">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={filtroBuscaTabela}
                        onChange={(e) => setFiltroBuscaTabela(e.target.value)}
                        placeholder="Buscar aluno, NIS ou turma..."
                        className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 text-xs"
                      />
                      {filtroBuscaTabela && (
                        <button
                          type="button"
                          onClick={() => setFiltroBuscaTabela('')}
                          className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="overflow-x-auto max-h-[70vh]">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-600 sticky top-0 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2 text-left">Aluno no Bolsa Família</th>
                          <th className="px-3 py-2 text-left">Turma</th>
                          <th className="px-3 py-2 text-left">{mesesCiclo.mes1}</th>
                          <th className="px-3 py-2 text-left">{mesesCiclo.mes2}</th>
                          <th className="px-3 py-2 text-left">Status</th>
                          <th className="px-3 py-2 text-right no-print">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {conferidosFiltrados.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                              Nenhum aluno conferido encontrado.
                            </td>
                          </tr>
                        ) : (
                          conferidosFiltrados.map((r: any, i: number) => {
                            const chaveEstavel = obterChaveAlunoCiclo(r);
                            const editKey = `CONF|${chaveEstavel}`;
                            const copyKey = `CONF_NIS_${chaveEstavel}_${i}`;
                            const editando = editandoLinhaKey === editKey;
                            return (
                              <tr key={`${chaveEstavel}_${i}`} className="hover:bg-slate-50">
                                <td className="px-3 py-2">
                                  <div className="font-semibold text-slate-900">
                                    {r['Nome no Bolsa Familia']}
                                  </div>
                                  {r['NIS Bolsa Familia'] && (
                                    <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
                                      <span className="font-mono">
                                        NIS: {r['NIS Bolsa Familia']}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          copiarTexto(r['NIS Bolsa Familia'], copyKey)
                                        }
                                        className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center gap-1 no-print"
                                      >
                                        {copiedNis === copyKey ? (
                                          <>
                                            <Check className="w-3 h-3 text-emerald-600" /> Copiado
                                          </>
                                        ) : (
                                          <>
                                            <Copy className="w-3 h-3" /> Copiar
                                          </>
                                        )}
                                      </button>
                                    </div>
                                  )}
                                  {editando && (
                                    <input
                                      type="text"
                                      value={formAjuste.observacao}
                                      onChange={(e) =>
                                        setFormAjuste({ ...formAjuste, observacao: e.target.value })
                                      }
                                      placeholder="Observação opcional..."
                                      className="mt-1.5 w-full px-2 py-1 rounded border border-slate-300 text-xs"
                                    />
                                  )}
                                </td>
                                <td className="px-3 py-2 font-medium">{r['Turma'] || '-'}</td>
                                <td className="px-3 py-2">
                                  {editando ? (
                                    <div className="flex items-center gap-1">
                                      <input
                                        type="number"
                                        min={0}
                                        value={formAjuste.presencasMes1}
                                        onChange={(e) =>
                                          setFormAjuste({
                                            ...formAjuste,
                                            presencasMes1: Number(e.target.value)
                                          })
                                        }
                                        className="w-12 px-1 py-0.5 border rounded"
                                        title="Presenças"
                                      />
                                      <span className="text-[10px] text-slate-400">P</span>
                                      <input
                                        type="number"
                                        min={0}
                                        value={formAjuste.faltasMes1}
                                        onChange={(e) =>
                                          setFormAjuste({
                                            ...formAjuste,
                                            faltasMes1: Number(e.target.value)
                                          })
                                        }
                                        className="w-12 px-1 py-0.5 border rounded"
                                        title="Faltas"
                                      />
                                      <span className="text-[10px] text-slate-400">F</span>
                                    </div>
                                  ) : (
                                    <div>
                                      <span className="font-semibold">
                                        {r['Presenca Mes 1'] || '-'}
                                      </span>
                                      <div className="text-[10px] text-slate-500">
                                        {r['Presencas Mes 1'] || 0}P • {r['Faltas Mes 1'] || 0}F
                                      </div>
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-2">
                                  {editando ? (
                                    <div className="flex items-center gap-1">
                                      <input
                                        type="number"
                                        min={0}
                                        value={formAjuste.presencasMes2}
                                        onChange={(e) =>
                                          setFormAjuste({
                                            ...formAjuste,
                                            presencasMes2: Number(e.target.value)
                                          })
                                        }
                                        className="w-12 px-1 py-0.5 border rounded"
                                        title="Presenças"
                                      />
                                      <span className="text-[10px] text-slate-400">P</span>
                                      <input
                                        type="number"
                                        min={0}
                                        value={formAjuste.faltasMes2}
                                        onChange={(e) =>
                                          setFormAjuste({
                                            ...formAjuste,
                                            faltasMes2: Number(e.target.value)
                                          })
                                        }
                                        className="w-12 px-1 py-0.5 border rounded"
                                        title="Faltas"
                                      />
                                      <span className="text-[10px] text-slate-400">F</span>
                                    </div>
                                  ) : (
                                    <div>
                                      <span className="font-semibold">
                                        {r['Presenca Mes 2'] || '-'}
                                      </span>
                                      <div className="text-[10px] text-slate-500">
                                        {r['Presencas Mes 2'] || 0}P • {r['Faltas Mes 2'] || 0}F
                                      </div>
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-2">
                                  <span
                                    className={`px-2 py-0.5 rounded font-semibold ${
                                      r['Status do percentual'] === 'Abaixo do limite'
                                        ? 'bg-rose-100 text-rose-800'
                                        : 'bg-emerald-100 text-emerald-800'
                                    }`}
                                  >
                                    {r['Status do percentual'] || '-'}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-right no-print">
                                  {editando ? (
                                    <div className="flex justify-end gap-1">
                                      <button
                                        type="button"
                                        onClick={() => salvarEdicaoFrequencia(r)}
                                        className="px-2 py-1 rounded bg-emerald-600 text-white font-bold"
                                      >
                                        Salvar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditandoLinhaKey('')}
                                        className="px-2 py-1 rounded bg-slate-200 text-slate-700"
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex justify-end gap-1">
                                      <button
                                        type="button"
                                        onClick={() => iniciarEdicaoFrequencia(r, 'CONF')}
                                        className="px-2 py-1 rounded-md border border-slate-300 hover:bg-slate-100 inline-flex items-center gap-1"
                                        title="Editar presenças e faltas"
                                      >
                                        <Edit3 className="w-3 h-3" /> P/F
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => abrirModalMovimentacao(r)}
                                        className="px-2 py-1 rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold"
                                        title="Registrar transferência ou exceção"
                                      >
                                        Exceção
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAlunoDeclaracaoInicial({
                                            nome:
                                              r['Nome encontrado no diario'] ||
                                              r['Nome no Bolsa Familia'] ||
                                              '',
                                            turma: r['Turma'] || ''
                                          });
                                          setActiveScreen('declaracao');
                                        }}
                                        className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white inline-flex items-center gap-1 font-semibold"
                                        title="Emitir Declaração de Frequência"
                                      >
                                        <FileText className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  SUBTELA 5: VINCULOS PERMANENTES POR NIS
              ============================================================ */}
              {activeTabCiclo === 'vinculos' && (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-sm flex items-center gap-2 text-slate-900">
                        <Link2 className="w-4 h-4 text-emerald-600" />
                        Vínculos Salvos por NIS ({vinculosFiltrados.length})
                      </h3>
                      <p className="text-xs text-slate-500">
                        Alunos confirmados manualmente ficam memorizados aqui para os próximos
                        bimestres.
                      </p>
                    </div>

                    <div className="relative w-full sm:w-64">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={filtroBuscaVinculos}
                        onChange={(e) => setFiltroBuscaVinculos(e.target.value)}
                        placeholder="Buscar por NIS, nome ou turma..."
                        className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 text-xs"
                      />
                      {filtroBuscaVinculos && (
                        <button
                          type="button"
                          onClick={() => setFiltroBuscaVinculos('')}
                          className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2 text-left">NIS</th>
                          <th className="px-3 py-2 text-left">Nome no Bolsa Família</th>
                          <th className="px-3 py-2 text-left">Nome Confirmado no Diário</th>
                          <th className="px-3 py-2 text-left">Turma</th>
                          <th className="px-3 py-2 text-left">Atualizado em</th>
                          <th className="px-3 py-2 text-right">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {vinculosFiltrados.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                              {vinculos.length === 0
                                ? 'Nenhum vínculo permanente salvo ainda.'
                                : 'Nenhum vínculo encontrado para a busca.'}
                            </td>
                          </tr>
                        ) : (
                          vinculosFiltrados.map((v, i) => (
                            <tr key={`${v.nis || v.nomeBolsa}_${i}`} className="hover:bg-slate-50">
                              <td className="px-3 py-2 font-mono">{v.nis || '-'}</td>
                              <td className="px-3 py-2 font-semibold">{v.nomeBolsa}</td>
                              <td className="px-3 py-2 text-emerald-800 font-semibold">
                                {v.nomeDiario}
                              </td>
                              <td className="px-3 py-2">{v.turma}</td>
                              <td className="px-3 py-2 text-slate-500">{v.atualizadoEm}</td>
                              <td className="px-3 py-2 text-right">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const ok = window.confirm(
                                      `Remover o vínculo salvo de "${v.nomeBolsa}"${v.nis ? ` (NIS ${v.nis})` : ''}?`
                                    );
                                    if (!ok) return;
                                    setBusyMessage('Removendo vínculo...');
                                    try {
                                      await gasApi.removerVinculoAluno({
                                        nis: v.nis,
                                        nomeBolsa: v.nomeBolsa
                                      });
                                      invalidarCacheBootstrapLocal();
                                      await carregarVinculos();
                                      setSuccessBanner(`Vínculo removido para ${v.nomeBolsa}.`);
                                    } catch (err: any) {
                                      setErrorMessage(err?.message || 'Erro ao remover vínculo.');
                                    } finally {
                                      setBusyMessage('');
                                    }
                                  }}
                                  className="text-rose-600 hover:underline inline-flex items-center gap-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Remover
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  SUBTELA 6: HISTORICO DE PROCESSAMENTOS
              ============================================================ */}
              {activeTabCiclo === 'historico' && (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="p-4 border-b border-slate-200">
                    <h3 className="font-bold text-sm text-slate-900">Histórico de Processamentos</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2 text-left">Processamento ID</th>
                          <th className="px-3 py-2 text-left">Data/Hora</th>
                          <th className="px-3 py-2 text-left">Período</th>
                          <th className="px-3 py-2 text-left">Entrada</th>
                          <th className="px-3 py-2 text-left">Encontrados</th>
                          <th className="px-3 py-2 text-left">Não Encontrados</th>
                          <th className="px-3 py-2 text-left">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(dadosCiclo?.visoes?.historico?.rows || []).length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                              Nenhum processamento registrado ainda.
                            </td>
                          </tr>
                        ) : (
                          (dadosCiclo?.visoes?.historico?.rows || []).map((h: any, i: number) => (
                            <tr key={i} className="hover:bg-slate-50">
                              <td className="px-3 py-2 font-mono">{h['Processamento ID']}</td>
                              <td className="px-3 py-2">{h['Fim']}</td>
                              <td className="px-3 py-2">{h['Periodo escolhido']}</td>
                              <td className="px-3 py-2">{h['Quantidade de alunos na entrada']}</td>
                              <td className="px-3 py-2 text-emerald-700 font-semibold">
                                {h['Quantidade de encontrados']}
                              </td>
                              <td className="px-3 py-2 text-rose-700">
                                {h['Quantidade de nao encontrados']}
                              </td>
                              <td className="px-3 py-2">{h['Status']}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================
              TELA 4.5: DECLARACOES ESCOLARES OFICIAIS (MATRICULA, TRANSFERENCIA, CONCLUSAO E COM FALTAS)
          ================================================================ */}
          {activeScreen === 'declaracao' && (
            <DeclaracaoFaltasView
              escolaPadraoNome={escolaAtiva?.nome || ''}
              anoReferencia={anoReferencia}
              turmasConhecidas={turmasConhecidas}
              turmasPiloto={turmasPilotoGlobal}
              alunosSugeridos={alunosSugeridosDeclaracao}
              alunoInicial={alunoDeclaracaoInicial}
              onClearAlunoInicial={() => setAlunoDeclaracaoInicial(null)}
            />
          )}

          {(activeScreen === 'declaracaoMatricula' ||
            activeScreen === 'declaracaoTransferencia' ||
            activeScreen === 'declaracaoConclusao') && (
            <DeclaracoesEscolaresView
              tipoDeclaracao={
                activeScreen === 'declaracaoMatricula'
                  ? 'matricula'
                  : activeScreen === 'declaracaoTransferencia'
                  ? 'transferencia'
                  : 'conclusao'
              }
              anoReferencia={anoReferencia}
              turmasPiloto={turmasPilotoGlobal}
              alunosSugeridosDiarios={alunosSugeridosDeclaracao}
              alunoInicial={alunoDeclaracaoEscolarInicial}
              onClearAlunoInicial={() => setAlunoDeclaracaoEscolarInicial(null)}
            />
          )}

          {/* ================================================================
              TELA 4.8: CONFERENCIA E ATUALIZACAO DE LISTAS PILOTO (SED)
          ================================================================ */}
          {activeScreen === 'listaPiloto' && (
            <ListaPilotoSedView
              activeSubTab={subTabListaPiloto}
              onChangeSubTab={setSubTabListaPiloto}
              onHeaderStateChange={setListaPilotoHeaderState}
              onTurmasPilotoLoaded={setTurmasPilotoGlobal}
              dadosCicloBolsa={dadosCiclo}
              vinculosBolsa={vinculos}
              escolaNome={escolaAtiva?.nome || ''}
              anoReferencia={anoReferencia}
              onAbrirDeclaracaoAluno={(tipo, dadosAluno) => {
                if (tipo === 'faltas') {
                  if (dadosAluno.ra) {
                    try {
                      const raw = localStorage.getItem('SBF_DECLARACAO_RA_CACHE_V1');
                      const cache = raw ? JSON.parse(raw) : {};
                      cache[dadosAluno.nome.toUpperCase().trim()] = dadosAluno.ra;
                      localStorage.setItem('SBF_DECLARACAO_RA_CACHE_V1', JSON.stringify(cache));
                    } catch {}
                  }
                  setAlunoDeclaracaoInicial({
                    nome: dadosAluno.nome,
                    turma: dadosAluno.turma || '',
                    ra: dadosAluno.ra || ''
                  });
                  setActiveScreen('declaracao');
                } else {
                  setAlunoDeclaracaoEscolarInicial(dadosAluno);
                  setActiveScreen(
                    tipo === 'matricula'
                      ? 'declaracaoMatricula'
                      : tipo === 'transferencia'
                      ? 'declaracaoTransferencia'
                      : 'declaracaoConclusao'
                  );
                }
              }}
            />
          )}

          {/* ================================================================
              TELA 5: CONFIGURACOES
          ================================================================ */}
          {activeScreen === 'configuracoes' && (
            <div className="max-w-4xl space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Configurações — Bolsa Família e Estrutura Escolar
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Clique no botão <strong>Ajuda</strong> ao lado de qualquer bloco para abrir a
                    explicação passo a passo do que configurar e o que cada opção faz.
                  </p>
                </div>
                {ajudaConfigAberta && (
                  <button
                    type="button"
                    onClick={() => setAjudaConfigAberta(null)}
                    className="px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-semibold"
                  >
                    Fechar ajuda aberta
                  </button>
                )}
              </div>

              {/* 1. GESTAO DE ESCOLAS */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <School className="w-4 h-4 text-emerald-600" />
                    Unidades Escolares
                  </h2>
                  <AjudaConfigFlutuante
                    id="escolas"
                    abertoId={ajudaConfigAberta}
                    onToggle={toggleAjudaConfig}
                    titulo="Unidades Escolares"
                    oqueConfigurar="Clique em uma escola da lista para ativá-la, use 'Nova Escola' para cadastrar outra unidade (com nome e link opcional da pasta de diários) ou digite um novo nome em 'Renomear Escola Ativa'."
                    oqueFaz="Separa completamente os ciclos, diários, planilhas e vínculos de cada escola em pastas e bancos de dados próprios no Google Drive."
                    dica="Se você usa o sistema em apenas uma escola, só precisa conferir se o nome dela está certinho aqui."
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {escolasRegistradas.map((esc) => {
                    const ativa = esc.id === escolaAtiva?.id;
                    return (
                      <div
                        key={esc.id}
                        onClick={() => !ativa && handleAlternarEscola(esc.id)}
                        className={`p-3 rounded-lg border transition flex items-center justify-between gap-2 ${
                          ativa
                            ? 'border-emerald-600 bg-emerald-50/70'
                            : 'border-slate-200 hover:border-emerald-400 cursor-pointer bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-slate-900 truncate">
                            {esc.nome}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                            Anos: {(esc.anosDisponiveis || [anoReferencia]).join(', ')}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            ativa
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {ativa ? 'Ativa' : 'Ativar'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
                    <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Plus className="w-3.5 h-3.5 text-emerald-600" />
                      Nova Escola
                    </h3>
                    <input
                      type="text"
                      value={novaEscolaNome}
                      onChange={(e) => setNovaEscolaNome(e.target.value)}
                      placeholder="Nome da escola..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                    <input
                      type="text"
                      value={novaEscolaPastaDiarios}
                      onChange={(e) => setNovaEscolaPastaDiarios(e.target.value)}
                      placeholder="Link/ID da pasta de diários (opcional)..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleCriarNovaEscola}
                      disabled={!!busyMessage}
                      className="w-full px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Cadastrar Escola
                    </button>
                  </div>

                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5 flex flex-col justify-between">
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold text-slate-800">Renomear Escola Ativa</h3>
                      <input
                        type="text"
                        value={renomearEscolaInput}
                        onChange={(e) => setRenomearEscolaInput(e.target.value)}
                        placeholder={escolaAtiva?.nome || 'Novo nome...'}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleRenomearEscolaAtiva}
                      disabled={!!busyMessage || !renomearEscolaInput.trim()}
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Renomear
                    </button>
                  </div>
                </div>
              </div>

              {/* 1.5 VINCULAR IDS MANUAIS */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-amber-600" />
                    Vincular Banco e Pastas Existentes (Drive)
                  </h2>
                  <AjudaConfigFlutuante
                    id="ids-manuais"
                    abertoId={ajudaConfigAberta}
                    onToggle={toggleAjudaConfig}
                    titulo="Vincular Banco e Pastas Existentes"
                    oqueConfigurar="Cole o link completo (da barra do navegador) ou o ID do Google Drive da planilha Banco de Dados, da Pasta do Ano, da Pasta da Escola ou da Pasta de Saída — você pode preencher apenas o campo que quiser ajustar."
                    oqueFaz="Conecta o sistema a pastas ou planilhas que já existiam no seu Google Drive, em vez de criar arquivos novos do zero."
                    dica="Na rotina normal você não precisa mexer aqui porque o sistema cria essas pastas sozinho. Use apenas se quiser reaproveitar uma planilha ou pasta antiga."
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Banco de Dados (Google Sheets)
                    </label>
                    <input
                      type="text"
                      value={manualBancoIdInput}
                      onChange={(e) => setManualBancoIdInput(e.target.value)}
                      placeholder="ID ou link da planilha..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Pasta do Ano ({anoReferencia})
                    </label>
                    <input
                      type="text"
                      value={manualPastaAnoIdInput}
                      onChange={(e) => setManualPastaAnoIdInput(e.target.value)}
                      placeholder="ID ou link da pasta..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Pasta da Escola
                    </label>
                    <input
                      type="text"
                      value={manualPastaEscolaIdInput}
                      onChange={(e) => setManualPastaEscolaIdInput(e.target.value)}
                      placeholder="ID ou link da pasta..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Pasta Raiz de Saída (Opcional)
                    </label>
                    <input
                      type="text"
                      value={manualPastaSaidaIdInput}
                      onChange={(e) => setManualPastaSaidaIdInput(e.target.value)}
                      placeholder="ID ou link da pasta raiz..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono bg-white"
                    />
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={handleVincularIdsManuais}
                    disabled={!!busyMessage}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50 transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Vincular IDs
                  </button>
                </div>
              </div>

              {/* 2. GESTAO DE ANO LETIVO E VIRADA DE ANO */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-indigo-600" />
                    Ano Letivo e Virada de Ano
                  </h2>
                  <AjudaConfigFlutuante
                    id="ano-letivo"
                    abertoId={ajudaConfigAberta}
                    onToggle={toggleAjudaConfig}
                    titulo="Ano Letivo e Virada de Ano"
                    oqueConfigurar="Clique no botão do ano que deseja consultar, ou digite o próximo ano (ex.: 2027), marque se quer copiar os vínculos NIS já aprendidos e clique em 'Abrir Ano'."
                    oqueFaz="Cria uma pasta e uma planilha de Banco de Dados separada para o novo ano letivo, mantendo todos os bimestres do ano anterior guardados sem risco de mistura."
                    dica="Deixe 'Copiar vínculos NIS do ano anterior' marcado para não ter que vincular manualmente de novo os alunos que continuam na escola."
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
                    <h3 className="text-xs font-bold text-slate-800">Anos Disponíveis</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {anosDisponiveis.map((ano) => (
                        <button
                          key={ano}
                          type="button"
                          onClick={() => handleAlternarAnoLetivo(ano, copiarVinculosNovoAno)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                            Number(ano) === Number(anoReferencia)
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white hover:bg-indigo-50 text-slate-800 border-slate-300'
                          }`}
                        >
                          {ano}
                        </button>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-slate-200 space-y-2">
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={copiarVinculosNovoAno}
                          onChange={(e) => setCopiarVinculosNovoAno(e.target.checked)}
                        />
                        <span>Copiar vínculos NIS do ano anterior</span>
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min="2020"
                          max="2100"
                          value={novoAnoInput}
                          onChange={(e) => setNovoAnoInput(Number(e.target.value))}
                          className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-bold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleAlternarAnoLetivo(novoAnoInput, copiarVinculosNovoAno)
                          }
                          disabled={!!busyMessage}
                          className="flex-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50"
                        >
                          Abrir Ano {novoAnoInput}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-lg bg-rose-50/50 border border-rose-200 space-y-2.5 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                          <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
                          Reiniciar Ciclos ({anoReferencia})
                        </h3>
                        <AjudaConfigFlutuante
                          id="reiniciar-ciclos"
                          abertoId={ajudaConfigAberta}
                          onToggle={toggleAjudaConfig}
                          titulo="Reiniciar Ciclos do Ano"
                          oqueConfigurar="Escolha se quer salvar backup antes, manter os vínculos NIS salvos e manter o índice de diários já lido; depois clique em 'Zerar Ciclos'."
                          oqueFaz="Limpa os bimestres processados do ano selecionado para começar a conferência do zero (útil após testes ou quando precisar refazer o ano inteiro)."
                          dica="Mantenha 'Arquivar backup antes de zerar' e 'Manter vínculos de alunos (NIS)' marcados para trabalhar com segurança."
                        />
                      </div>

                      <label className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={arquivarBackupZerar}
                          onChange={(e) => setArquivarBackupZerar(e.target.checked)}
                        />
                        <span>Arquivar backup antes de zerar</span>
                      </label>

                      <label className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={manterVinculosZerar}
                          onChange={(e) => setManterVinculosZerar(e.target.checked)}
                        />
                        <span>Manter vínculos de alunos (NIS)</span>
                      </label>

                      <label className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={manterDiariosZerar}
                          onChange={(e) => setManterDiariosZerar(e.target.checked)}
                        />
                        <span>Manter índice de diários já lido</span>
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={handleZerarAnoLetivo}
                      disabled={!!busyMessage}
                      className="w-full px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Zerar Ciclos
                    </button>
                  </div>
                </div>
              </div>

              {/* 3. PARAMETROS DA CONFERENCIA */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    Parâmetros da Conferência Automática
                  </h2>
                  <AjudaConfigFlutuante
                    id="parametros-conferencia"
                    abertoId={ajudaConfigAberta}
                    onToggle={toggleAjudaConfig}
                    titulo="Parâmetros da Conferência"
                    oqueConfigurar="Informe a Similaridade Mínima (entre 0.50 e 0.99 — recomendado: 0.82) e o Máximo de Candidatos mostrados na busca de revisão (entre 1 e 20 — recomendado: 5), depois clique em 'Salvar Parâmetros'."
                    oqueFaz="Define o quanto o nome do PDF do Bolsa Família precisa parecer com o nome no diário para o sistema sugerir automaticamente na revisão, e quantas opções parecidas aparecem para você escolher."
                    dica="Quanto maior o número da similaridade (ex.: 0.90), mais exigente fica o sistema. Se muitos alunos forem para 'Não encontrados' por diferença de acento ou sobrenome abreviado, deixe em 0.80 ou 0.82."
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Similaridade Mínima (0.50–0.99)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.5"
                      max="0.99"
                      value={limiteSimilaridade}
                      onChange={(e) => setLimiteSimilaridade(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Máx. Candidatos na Revisão (1–20)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={maxCandidatos}
                      onChange={(e) => setMaxCandidatos(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    setBusyMessage('Salvando parâmetros da conferência...');
                    setErrorMessage('');
                    try {
                      await callGasConfigSave();
                      invalidarCacheBootstrapLocal();
                      setSuccessBanner('Parâmetros salvos com sucesso!');
                    } catch (e: any) {
                      setErrorMessage(e?.message || 'Erro ao salvar configuração.');
                    } finally {
                      setBusyMessage('');
                    }
                  }}
                  disabled={!!busyMessage}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
                >
                  Salvar Parâmetros
                </button>
              </div>

              {/* 4. CONEXAO API E MANUTENCAO */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    Conexão com o Google e Manutenção
                  </h2>
                  <AjudaConfigFlutuante
                    id="conexao-manutencao"
                    abertoId={ajudaConfigAberta}
                    onToggle={toggleAjudaConfig}
                    titulo="Conexão API e Manutenção"
                    oqueConfigurar="Em 'URL /exec', deixe em branco para usar a conexão padrão do site, ou cole a URL publicada do Google Apps Script se estiver testando outra implantação. Abaixo, use 'Organizar Abas' ou 'Limpar Cache' apenas quando necessário."
                    oqueFaz="A URL /exec informa onde está o servidor do Google que lê os diários e grava as planilhas. 'Organizar Abas' oculta abas técnicas na planilha do Drive para deixá-la limpa; 'Limpar Cache' apaga dados temporários antigos sem apagar configurações nem Listas Aprovadas."
                    dica="Se o sistema já está carregando seus dados normalmente, você não precisa preencher a URL /exec."
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    URL `/exec` do Google Apps Script (opcional)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={gasUrlInput}
                      onChange={(e) => setGasUrlInput(e.target.value)}
                      placeholder="https://script.google.com/macros/s/.../exec (deixe vazio para usar o padrão)"
                      className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setGasDirectUrl(gasUrlInput);
                        setSuccessBanner(
                          gasUrlInput.trim()
                            ? 'URL personalizada da API salva neste navegador!'
                            : 'URL limpa — usando a conexão padrão do sistema.'
                        );
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      Salvar URL
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setBusyMessage('Organizando abas do banco...');
                        setErrorMessage('');
                        try {
                          await gasApi.organizarAbas();
                          setSuccessBanner('Abas técnicas organizadas e ocultadas!');
                        } catch (err: any) {
                          setErrorMessage(err?.message || 'Erro ao organizar abas do banco.');
                        } finally {
                          setBusyMessage('');
                        }
                      }}
                      disabled={!!busyMessage}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold disabled:opacity-50"
                    >
                      Organizar Abas
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          !window.confirm(
                            'Deseja limpar os dados operacionais antigos do banco? (Configuração e Listas Aprovadas serão mantidas)'
                          )
                        ) {
                          return;
                        }
                        setBusyMessage('Limpando banco operacional...');
                        setErrorMessage('');
                        try {
                          await gasApi.limparBanco(`LIMPAR_${Date.now()}`);
                          invalidarCacheBootstrapLocal();
                          setSuccessBanner('Banco operacional limpo com sucesso!');
                          await recarregarDadosCiclo('');
                        } catch (err: any) {
                          setErrorMessage(err?.message || 'Erro ao limpar banco operacional.');
                        } finally {
                          setBusyMessage('');
                        }
                      }}
                      disabled={!!busyMessage}
                      className="px-3 py-1.5 rounded-lg border border-rose-300 hover:bg-rose-50 text-rose-700 text-xs font-semibold disabled:opacity-50"
                    >
                      Limpar Cache
                    </button>
                  </div>

                  <span className="text-[11px] text-slate-400">
                    Listas Aprovadas e vínculos salvos são preservados.
                  </span>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ====================================================================
          MODAL DE REGISTRO DE TRANSFERENCIA / MOVIMENTACAO ESCOLAR / EXCECAO
      ==================================================================== */}
      {modalMovAluno && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  Tratamento de Exceção Escolar (Com ou Sem Diário)
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  {modalMovAluno['Nome no Bolsa Familia']}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  NIS: <span className="font-mono">{modalMovAluno['NIS Bolsa Familia'] || 'Não informado'}</span> •
                  Dt. Nasc.: {modalMovAluno['Dt. Nasc. Bolsa Familia'] || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMovAluno(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Fechar ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Tipo de Movimentação / Exceção
                </label>
                <select
                  value={formMov.tipoMovimentacao}
                  onChange={(e) =>
                    setFormMov({
                      ...formMov,
                      tipoMovimentacao: e.target.value as TipoMovimentacaoAluno
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                >
                  <option value="TRANSFERIDO_ESCOLA">
                    Transferido para outra Escola (Sem frequência neste ciclo / Não consta no diário)
                  </option>
                  <option value="TRANSFERIDO_PARCIAL">
                    Transferido com Frequência Parcial no Ciclo (Cursou apenas parte do bimestre)
                  </option>
                  <option value="REMANEJADO_INTERNO">
                    Remanejado de Turma na Própria Escola
                  </option>
                  <option value="NAO_PERTENCE_UE">
                    Não pertence a esta Escola (Vínculo de outra UE no Portal MEC)
                  </option>
                  <option value="ABANDONO_EVASAO">
                    Abandono / Evasão Escolar
                  </option>
                  <option value="ATESTADO_JUSTIFICADO">
                    Afastamento Médico / Frequência Justificada
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Data da Movimentação (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 15/04/2026"
                    value={formMov.dataMovimentacao}
                    onChange={(e) =>
                      setFormMov({ ...formMov, dataMovimentacao: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Turma de Origem (se houver)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 3º ANO B"
                    value={formMov.turma}
                    onChange={(e) => setFormMov({ ...formMov, turma: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Escola Destino / Origem (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: E.M. Tiradentes"
                    value={formMov.escolaDestino}
                    onChange={(e) =>
                      setFormMov({ ...formMov, escolaDestino: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              {(formMov.tipoMovimentacao === 'TRANSFERIDO_PARCIAL' ||
                formMov.tipoMovimentacao === 'REMANEJADO_INTERNO' ||
                formMov.tipoMovimentacao === 'ATESTADO_JUSTIFICADO') && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="font-bold text-slate-800">
                    Frequência Apurada no Período Cursado (Deixe 0 se não houve aula no mês)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-0.5">
                        Presenças ({mesesCiclo.mes1})
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formMov.presencasMes1}
                        onChange={(e) =>
                          setFormMov({ ...formMov, presencasMes1: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-0.5">
                        Faltas ({mesesCiclo.mes1})
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formMov.faltasMes1}
                        onChange={(e) =>
                          setFormMov({ ...formMov, faltasMes1: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-0.5">
                        Presenças ({mesesCiclo.mes2})
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formMov.presencasMes2}
                        onChange={(e) =>
                          setFormMov({ ...formMov, presencasMes2: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-0.5">
                        Faltas ({mesesCiclo.mes2})
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formMov.faltasMes2}
                        onChange={(e) =>
                          setFormMov({ ...formMov, faltasMes2: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Observação / Justificativa para o Portal Presença MEC
                </label>
                <input
                  type="text"
                  placeholder="Ex: Aluno transferido antes do início do bimestre conforme histórico escolar."
                  value={formMov.observacao}
                  onChange={(e) => setFormMov({ ...formMov, observacao: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              {(formMov.tipoMovimentacao === 'TRANSFERIDO_ESCOLA' ||
                formMov.tipoMovimentacao === 'NAO_PERTENCE_UE' ||
                formMov.tipoMovimentacao === 'ABANDONO_EVASAO') && (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formMov.memorizarVinculoNis}
                    onChange={(e) =>
                      setFormMov({ ...formMov, memorizarVinculoNis: e.target.checked })
                    }
                    className="mt-0.5 rounded text-amber-600"
                  />
                  <div>
                    <div className="font-bold text-amber-950">
                      Memorizar exceção por NIS para os próximos ciclos
                    </div>
                    <div className="text-[11px] text-amber-800">
                      Se este aluno continuar aparecendo no PDF do MEC nos próximos bimestres mesmo
                      sem estar nos diários da escola, o sistema já o classificará automaticamente
                      em <strong>Movimentações</strong>.
                    </div>
                  </div>
                </label>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalMovAluno(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSalvarMovimentacao}
                disabled={!!busyMessage}
                className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ====================================================================
          OVERLAY GLOBAL DE CARREGAMENTO EVIDENTE (BLOQUEIA CLIQUES REPETIDOS)
      ==================================================================== */}
      <GlobalLoadingOverlay
        blocking={!!busyMessage || buscandoRevisao || gasActivity.blockingCount > 0}
        hasAnyActivity={!!busyMessage || buscandoRevisao || gasActivity.totalCount > 0}
        message={
          busyMessage ||
          (buscandoRevisao ? 'Buscando aluno nos diários da escola...' : '') ||
          gasActivity.currentLabel
        }
      />
    </div>
  );

  async function callGasConfigSave() {
    return gasApi.salvarConfiguracaoMvp2({
      limiteSimilaridade,
      limiteRevisao: limiteSimilaridade,
      maxCandidatos
    });
  }
}
