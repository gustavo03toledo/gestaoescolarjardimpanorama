import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bus,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Filter,
  FolderOpen,
  Grid,
  HeartHandshake,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserMinus,
  UserPlus,
  UserSearch,
  Users,
  X
} from 'lucide-react';
import {
  alternarTagNaObservacao,
  carregarTagsObservacaoPiloto,
  observacaoContemTag,
  salvarTagsObservacaoPiloto,
  TagObservacaoPiloto,
  TAGS_PADRAO_PILOTO
} from '../services/configEscolarStore';
import { gasApi } from '../services/gasApi';
import { QuadroEscolarView } from './QuadroEscolarView';
import {
  compararRelatorioSedComListasPiloto,
  extrairCodigoCanonicoTurma,
  extrairDiaMesCurto,
  extrairListaPilotoDeArquivoPdfLocal,
  extrairRelatorioSedDeArquivoPdf,
  mapearPareamentoTurmaPiloto,
  normalizarNomeAluno,
  normalizarSituacaoEscolar,
  obterDataHojeCurta,
  obterNomeTurmaDaPlanilha,
  obterRotuloSituacao,
  OpcoesAplicacaoPiloto,
  prepararMudancasParaGravacaoPiloto
} from '../services/sedExtractor';
import {
  ComparacaoTurmaPiloto,
  MudancaDetectadaPiloto,
  TurmaListaPilotoDrive,
  TurmaRelatorioSed,
  VinculoAluno
} from '../types/sbf';

const STORAGE_KEY_PASTA_PILOTO = 'SBF_PASTA_LISTA_PILOTO_INPUT';
const SESSION_CACHE_TURMAS_PILOTO = 'SBF_CACHE_TURMAS_PILOTO_V1';
const SESSION_CACHE_TURMAS_PILOTO_META = 'SBF_CACHE_TURMAS_PILOTO_META_V1';
const PILOTO_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutos para navegação fluida sem recarregar a cada troca de aba

export type SubTabListaPilotoId =
  | 'conferencia'
  | 'procurarAluno'
  | 'turmas'
  | 'quadroEscolar'
  | 'config';

export interface ListaPilotoHeaderState {
  pastaNome: string;
  pastaUrl: string;
  totalTurmasPiloto: number;
  totalAlunosPiloto: number;
  arquivoSedNome: string;
  totalTurmasSed: number;
  salasOkCount: number;
  salasComMudancaCount: number;
  carregandoPiloto: boolean;
  onSincronizarDrive: () => void;
}

export interface InfoBolsaAlunoCruzamento {
  nomeBolsa: string;
  nis: string;
  responsavel?: string;
  frequenciaPercentual?: string;
  statusCiclo?: string;
  abaCiclo?: string;
}

interface ListaPilotoSedViewProps {
  activeSubTab?: SubTabListaPilotoId;
  onChangeSubTab?: (tab: SubTabListaPilotoId) => void;
  onHeaderStateChange?: (state: ListaPilotoHeaderState) => void;
  onTurmasPilotoLoaded?: (turmas: TurmaListaPilotoDrive[]) => void;
  dadosCicloBolsa?: any;
  vinculosBolsa?: VinculoAluno[];
  escolaNome?: string;
  anoReferencia?: number;
  onAbrirDeclaracaoAluno?: (
    tipo: 'matricula' | 'transferencia' | 'conclusao' | 'faltas',
    dadosAluno: {
      nome: string;
      ra?: string;
      dataNascimento?: string;
      turma?: string;
    }
  ) => void;
}

export function traduzirDireitoImagem(imRaw: string): {
  sigla: string;
  rotulo: string;
  corClasse: string;
} {
  const val = String(imRaw || '').trim().toUpperCase();
  if (!val) {
    return {
      sigla: 'EM BRANCO',
      rotulo: 'Sem informação (Em branco)',
      corClasse: 'bg-slate-100 text-slate-600 border-slate-200'
    };
  }
  if (val === 'P+UE' || val === 'UE+P') {
    return {
      sigla: 'P+UE',
      rotulo: 'Público + Unidade Escolar (Autorizado)',
      corClasse: 'bg-emerald-100 text-emerald-900 border-emerald-300'
    };
  }
  if (val === 'P') {
    return {
      sigla: 'P',
      rotulo: 'Público (Autorizado)',
      corClasse: 'bg-blue-100 text-blue-900 border-blue-300'
    };
  }
  if (val === 'UE') {
    return {
      sigla: 'UE',
      rotulo: 'Unidade Escolar (Uso Interno)',
      corClasse: 'bg-indigo-100 text-indigo-900 border-indigo-300'
    };
  }
  if (val === 'NÃO' || val === 'NAO' || val === 'N') {
    return {
      sigla: 'NÃO',
      rotulo: 'Não Autorizado',
      corClasse: 'bg-rose-100 text-rose-900 border-rose-300'
    };
  }
  return {
    sigla: val,
    rotulo: `Registrado: ${val}`,
    corClasse: 'bg-amber-100 text-amber-900 border-amber-300'
  };
}

export const ListaPilotoSedView: React.FC<ListaPilotoSedViewProps> = ({
  activeSubTab = 'conferencia',
  onChangeSubTab,
  onHeaderStateChange,
  onTurmasPilotoLoaded,
  dadosCicloBolsa,
  vinculosBolsa = [],
  escolaNome,
  anoReferencia,
  onAbrirDeclaracaoAluno
}) => {
  const [internalSubTab, setInternalSubTab] = useState<SubTabListaPilotoId>(activeSubTab);
  const currentSubTab = onChangeSubTab ? activeSubTab : internalSubTab;

  function setSubTab(tab: SubTabListaPilotoId) {
    setInternalSubTab(tab);
    if (onChangeSubTab) onChangeSubTab(tab);
  }

  // Tags configuráveis de Observações (Peruas escolares, TEG, @ vai sozinho, etc.)
  const [tagsObsConfig, setTagsObsConfig] = useState<TagObservacaoPiloto[]>(() =>
    carregarTagsObservacaoPiloto()
  );
  const [novaTagSigla, setNovaTagSigla] = useState<string>('');
  const [novaTagRotulo, setNovaTagRotulo] = useState<string>('');
  const [novaTagCategoria, setNovaTagCategoria] = useState<
    'PERUA' | 'TRANSPORTE' | 'SAIDA' | 'OUTRO'
  >('PERUA');

  function handleAdicionarNovaTag() {
    const siglaLimpa = novaTagSigla.trim().toUpperCase();
    if (!siglaLimpa) return;
    if (tagsObsConfig.some((t) => t.sigla.toUpperCase() === siglaLimpa)) {
      alert('Este marcador/perua já está cadastrado.');
      return;
    }
    const corPorCat: Record<string, string> = {
      PERUA: 'bg-amber-100 text-amber-950 border-amber-300',
      TRANSPORTE: 'bg-emerald-100 text-emerald-900 border-emerald-300',
      SAIDA: 'bg-sky-100 text-sky-900 border-sky-300',
      OUTRO: 'bg-purple-100 text-purple-900 border-purple-300'
    };
    const nova: TagObservacaoPiloto = {
      id: `custom-${Date.now()}`,
      sigla: siglaLimpa,
      rotulo:
        novaTagRotulo.trim() ||
        (novaTagCategoria === 'PERUA' ? `Perua: ${siglaLimpa}` : siglaLimpa),
      categoria: novaTagCategoria,
      corClasse: corPorCat[novaTagCategoria] || corPorCat.OUTRO
    };
    const atualizadas = [...tagsObsConfig, nova];
    setTagsObsConfig(atualizadas);
    salvarTagsObservacaoPiloto(atualizadas);
    setNovaTagSigla('');
    setNovaTagRotulo('');
  }

  function handleRemoverTag(id: string) {
    const atualizadas = tagsObsConfig.filter((t) => t.id !== id);
    setTagsObsConfig(atualizadas);
    salvarTagsObservacaoPiloto(atualizadas);
  }

  function handleRestaurarTagsPadrao() {
    setTagsObsConfig(TAGS_PADRAO_PILOTO);
    salvarTagsObservacaoPiloto(TAGS_PADRAO_PILOTO);
  }

  // Estado da pasta de Listas Piloto (Google Drive)
  const [pastaInput, setPastaInput] = useState<string>(
    () => localStorage.getItem(STORAGE_KEY_PASTA_PILOTO) || ''
  );
  const [pastaNome, setPastaNome] = useState<string>(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_CACHE_TURMAS_PILOTO_META);
      if (raw) return JSON.parse(raw)?.pastaNome || '';
    } catch {}
    return '';
  });
  const [pastaUrl, setPastaUrl] = useState<string>(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_CACHE_TURMAS_PILOTO_META);
      if (raw) return JSON.parse(raw)?.pastaUrl || '';
    } catch {}
    return '';
  });
  const [turmasPiloto, setTurmasPiloto] = useState<TurmaListaPilotoDrive[]>(() => {
    try {
      const cached = sessionStorage.getItem(SESSION_CACHE_TURMAS_PILOTO);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return normalizarTurmasPeloNomeDaPlanilha(parsed).sort((a, b) =>
            a.turmaExibicao.localeCompare(b.turmaExibicao, 'pt-BR', { numeric: true })
          );
        }
      }
    } catch {}
    return [];
  });
  const [carregandoPiloto, setCarregandoPiloto] = useState<boolean>(false);
  const [erroPiloto, setErroPiloto] = useState<string>('');
  const [avisosPiloto, setAvisosPiloto] = useState<string[]>([]);

  // Estado do PDF da SED (Alunos por Classe)
  const [arquivoSedNome, setArquivoSedNome] = useState<string>('');
  const [turmasSed, setTurmasSed] = useState<TurmaRelatorioSed[]>([]);
  const [dataRelatorioSed, setDataRelatorioSed] = useState<string>('');
  const [escolaSed, setEscolaSed] = useState<string>('');
  const [carregandoSed, setCarregandoSed] = useState<boolean>(false);
  const [erroSed, setErroSed] = useState<string>('');

  // Estado das comparações e edições manuais antes de aplicar
  const [comparacoes, setComparacoes] = useState<ComparacaoTurmaPiloto[]>([]);
  const [filtroStatusSala, setFiltroStatusSala] = useState<
    'COM_ALTERACOES' | 'OK_SEM_ALTERACAO' | 'TODAS'
  >('TODAS');
  const [buscaTurmaOuAluno, setBuscaTurmaOuAluno] = useState<string>('');
  const [turmaExpandidaCompleta, setTurmaExpandidaCompleta] = useState<string | null>(null);

  // =========================================================================
  // ESTADO PARA A SUB-ABA "PROCURAR ALUNO" (FILTROS AVANÇADOS + EDIÇÃO DIRETA)
  // =========================================================================
  const [termoProcurarAluno, setTermoProcurarAluno] = useState<string>('');
  const [filtroAnoSerie, setFiltroAnoSerie] = useState<string>('TODOS');
  const [filtroSalaEspecifica, setFiltroSalaEspecifica] = useState<string>('TODAS');
  const [filtroTransporteObs, setFiltroTransporteObs] = useState<string>('TODOS');
  const [filtroBolsaProcurar, setFiltroBolsaProcurar] = useState<
    'TODOS' | 'BOLSA_FAMILIA' | 'APENAS_ATIVOS' | 'APENAS_MOVIMENTADOS'
  >('TODOS');

  // Estado do editor inline de aluno na sub-aba Procurar Aluno
  const [alunoEmEdicaoKey, setAlunoEmEdicaoKey] = useState<string | null>(null);
  const [formEdicaoAluno, setFormEdicaoAluno] = useState<{
    planilhaId: string;
    nomeAba: string;
    turmaExibicao: string;
    linhaPlanilha: number;
    nr: number;
    rm: string;
    nome: string;
    situacao: string;
    dataMovimentacao: string;
    dataNascimento: string;
    ra: string;
    direitoImagem: string;
    observacoes: string;
  } | null>(null);
  const [salvandoEdicaoAluno, setSalvandoEdicaoAluno] = useState<boolean>(false);

  // Estado para a sub-aba "Turmas & Listas Piloto"
  const [turmaSelecionadaConsulta, setTurmaSelecionadaConsulta] = useState<string>('');

  // Estado de gravação nas planilhas do Google Sheets
  const [salvandoTurmaId, setSalvandoTurmaId] = useState<string | null>(null);
  const [salvandoMudancaId, setSalvandoMudancaId] = useState<string | null>(null);
  const [salvandoTodas, setSalvandoTodas] = useState<boolean>(false);
  const [modalAplicacaoMs, setModalAplicacaoMs] = useState<{
    escopo: 'ALUNO' | 'SALA' | 'TODAS';
    titulo: string;
    subtitulo: string;
    qtdMudancas: number;
    qtdAtivosElegiveisMs: number;
    modo: 'SOMENTE_CORRECOES' | 'COM_MATRICULA_SUPLEMENTAR';
    dataMs: string;
    comp?: ComparacaoTurmaPiloto;
    mudancaUnica?: MudancaDetectadaPiloto;
  } | null>(null);
  const [mensagemSucesso, setMensagemSucesso] = useState<string>('');
  const [copiadoTexto, setCopiadoTexto] = useState<string>('');

  // Normalizar turmas piloto garantindo sempre o nome da turma pelo nome da planilha
  function normalizarTurmasPeloNomeDaPlanilha(
    lista: TurmaListaPilotoDrive[]
  ): TurmaListaPilotoDrive[] {
    return (lista || []).map((t) => {
      const nomeDaPlanilha = obterNomeTurmaDaPlanilha(t.planilhaNome || t.turmaExibicao);
      const codigoDaPlanilha = extrairCodigoCanonicoTurma(t.planilhaNome || nomeDaPlanilha);
      return {
        ...t,
        turmaExibicao: nomeDaPlanilha || t.planilhaNome || t.turmaExibicao,
        turmaCodigo:
          codigoDaPlanilha && /^(FUND_|PRE_|AEE(?:_|$))/.test(codigoDaPlanilha)
            ? codigoDaPlanilha
            : t.turmaCodigo
      };
    });
  }

  useEffect(() => {
    if (turmasPiloto.length > 0) {
      let cacheFresco = false;
      try {
        const rawMeta = sessionStorage.getItem(SESSION_CACHE_TURMAS_PILOTO_META);
        const savedAt = rawMeta ? Number(JSON.parse(rawMeta)?.savedAt || 0) : 0;
        cacheFresco = savedAt > 0 && Date.now() - savedAt < PILOTO_CACHE_TTL_MS;
      } catch {}
      if (cacheFresco) {
        if (!turmaSelecionadaConsulta && turmasPiloto[0]) {
          setTurmaSelecionadaConsulta(turmasPiloto[0].idUnico);
        }
        return;
      }
      // Cache expirado: mantém dados visíveis imediatamente e atualiza em segundo plano sem travar
      carregarListasPilotoDoDrive(false, { blocking: false });
      return;
    }
    carregarListasPilotoDoDrive(false, { blocking: false });
  }, []);

  useEffect(() => {
    if (onTurmasPilotoLoaded) {
      onTurmasPilotoLoaded(turmasPiloto);
    }
    try {
      if (turmasPiloto.length > 0) {
        sessionStorage.setItem(SESSION_CACHE_TURMAS_PILOTO, JSON.stringify(turmasPiloto));
      }
    } catch {}
  }, [turmasPiloto]);

  useEffect(() => {
    if (turmasSed.length === 0 && turmasPiloto.length === 0) {
      setComparacoes([]);
      return;
    }
    if (turmasSed.length > 0) {
      const resultado = compararRelatorioSedComListasPiloto(
        turmasSed,
        turmasPiloto,
        ''
      );
      setComparacoes(resultado);
      const temComAlteracao = resultado.some((c) => c.statusSala === 'COM_ALTERACOES');
      setFiltroStatusSala(temComAlteracao ? 'COM_ALTERACOES' : 'TODAS');
    }
  }, [turmasSed, turmasPiloto]);

  // Estatísticas consolidadas
  const resumo = useMemo(() => {
    const salasOk = comparacoes.filter((c) => c.statusSala === 'OK_SEM_ALTERACAO');
    const salasComAlteracao = comparacoes.filter((c) => c.statusSala === 'COM_ALTERACOES');
    const salasSemPlanilha = comparacoes.filter((c) => c.statusSala === 'SEM_PLANILHA_DRIVE');
    const totalNovos = comparacoes.reduce((acc, c) => acc + c.novosAlunosCount, 0);
    const totalMovimentacoes = comparacoes.reduce((acc, c) => acc + c.novasMovimentacoesCount, 0);
    const totalSelecionadasParaGravar = comparacoes.reduce((acc, c) => {
      if (!c.turmaPiloto?.planilhaId) return acc;
      const mudancasSel = c.mudancas.filter((m) => m.selecionada).length;
      const extrasSel = (c.extrasNaPiloto || []).filter((e) => e.selecionadaParaRemover).length;
      const orgPendente = c.foraDeOrdemOuComEspacos && mudancasSel === 0 && extrasSel === 0 ? 1 : 0;
      return acc + mudancasSel + extrasSel + orgPendente;
    }, 0);

    return {
      salasOk,
      salasComAlteracao,
      salasSemPlanilha,
      totalNovos,
      totalMovimentacoes,
      totalSelecionadasParaGravar
    };
  }, [comparacoes]);

  useEffect(() => {
    if (!onHeaderStateChange) return;
    onHeaderStateChange({
      pastaNome,
      pastaUrl,
      totalTurmasPiloto: turmasPiloto.length,
      totalAlunosPiloto: turmasPiloto.reduce((acc, t) => acc + t.totalAlunos, 0),
      arquivoSedNome,
      totalTurmasSed: turmasSed.length,
      salasOkCount: resumo.salasOk.length,
      salasComMudancaCount: resumo.salasComAlteracao.length,
      carregandoPiloto,
      onSincronizarDrive: () => carregarListasPilotoDoDrive(false, { blocking: true })
    });
  }, [
    pastaNome,
    pastaUrl,
    turmasPiloto,
    arquivoSedNome,
    turmasSed,
    resumo.salasOk.length,
    resumo.salasComAlteracao.length,
    carregandoPiloto
  ]);

  // Mapa de alunos do Bolsa Família
  const mapaBolsaPorNomeNormalizado = useMemo(() => {
    const mapa = new Map<string, InfoBolsaAlunoCruzamento>();

    for (const v of vinculosBolsa || []) {
      const nBolsa = normalizarNomeAluno(v.nomeBolsa || '');
      const nDiario = normalizarNomeAluno(v.nomeDiario || '');
      const info: InfoBolsaAlunoCruzamento = {
        nomeBolsa: v.nomeBolsa || v.nomeDiario,
        nis: v.nis || '',
        statusCiclo: 'Vínculo Registrado no Bolsa Família'
      };
      if (nBolsa) mapa.set(nBolsa, info);
      if (nDiario) mapa.set(nDiario, info);
    }

    const visoes = dadosCicloBolsa?.visoes || {};
    const listasCiclo = [
      ...(visoes.conferidos?.rows || []),
      ...(visoes.abaixoLimite?.rows || []),
      ...(visoes.pendencias?.rows || []),
      ...(visoes.movimentacoes?.rows || []),
      ...(visoes.todos?.rows || [])
    ];

    for (const row of listasCiclo) {
      const nomeB = String(row['Nome no Bolsa'] || row['Nome Aluno'] || '').trim();
      const nomeD = String(row['Melhor match no diario'] || '').trim();
      const nis = String(row['NIS'] || '').trim();
      const resp = String(row['Responsavel Familiar'] || row['Responsavel'] || '').trim();
      const freq = String(row['Frequencia (%)'] || row['Percentual'] || '').trim();
      const status = String(row['Status'] || '').trim();

      const info: InfoBolsaAlunoCruzamento = {
        nomeBolsa: nomeB || nomeD,
        nis,
        responsavel: resp,
        frequenciaPercentual: freq,
        statusCiclo: status,
        abaCiclo: dadosCicloBolsa?.abaCiclo || ''
      };

      if (nomeB) mapa.set(normalizarNomeAluno(nomeB), info);
      if (nomeD) mapa.set(normalizarNomeAluno(nomeD), info);
    }

    return mapa;
  }, [dadosCicloBolsa, vinculosBolsa]);

  async function carregarListasPilotoDoDrive(
    forcarInputUsuario: boolean,
    opcoes?: { blocking?: boolean }
  ) {
    setCarregandoPiloto(true);
    setErroPiloto('');
    setMensagemSucesso('');
    try {
      const linkEnviar = forcarInputUsuario ? pastaInput.trim() : pastaInput.trim() || undefined;
      if (forcarInputUsuario && linkEnviar) {
        localStorage.setItem(STORAGE_KEY_PASTA_PILOTO, linkEnviar);
      }
      const resp = await gasApi.escanearListasPiloto(linkEnviar, {
        blocking: opcoes?.blocking ?? forcarInputUsuario
      });
      if (resp && resp.configurado) {
        const normalizadas = normalizarTurmasPeloNomeDaPlanilha(resp.turmas || []);
        normalizadas.sort((a, b) =>
          a.turmaExibicao.localeCompare(b.turmaExibicao, 'pt-BR', { numeric: true })
        );
        setTurmasPiloto(normalizadas);
        if (normalizadas.length > 0 && !turmaSelecionadaConsulta) {
          setTurmaSelecionadaConsulta(normalizadas[0].idUnico);
        }
        const nomeResolvido = resp.pastaNome || 'Pasta de Listas Piloto';
        const urlResolvida = resp.pastaUrl || '';
        setPastaNome(nomeResolvido);
        setPastaUrl(urlResolvida);
        try {
          sessionStorage.setItem(
            SESSION_CACHE_TURMAS_PILOTO_META,
            JSON.stringify({
              savedAt: Date.now(),
              pastaNome: nomeResolvido,
              pastaUrl: urlResolvida,
              pastaListaPilotoId: resp.pastaListaPilotoId || ''
            })
          );
        } catch {}
        if (!pastaInput && resp.pastaListaPilotoId) {
          setPastaInput(resp.pastaUrl || resp.pastaListaPilotoId);
          localStorage.setItem(
            STORAGE_KEY_PASTA_PILOTO,
            resp.pastaUrl || resp.pastaListaPilotoId
          );
        }
        setAvisosPiloto([...(resp.avisos || []), ...(resp.erros || [])]);
      } else {
        setAvisosPiloto(resp?.avisos || []);
      }
    } catch (err: any) {
      setErroPiloto(err?.message || 'Erro ao carregar Listas Piloto do Google Drive.');
    } finally {
      setCarregandoPiloto(false);
    }
  }

  async function handleUploadPdfSed(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCarregandoSed(true);
    setErroSed('');
    setMensagemSucesso('');
    try {
      const extraido = await extrairRelatorioSedDeArquivoPdf(file);
      if (!extraido.turmas.length) {
        throw new Error(
          'Nenhuma turma do formato "Alunos por Classe (SED)" foi identificada neste PDF.'
        );
      }
      setArquivoSedNome(file.name);
      setTurmasSed(extraido.turmas);
      setDataRelatorioSed(extraido.dataGeracaoRelatorio);
      setEscolaSed(extraido.escolaNome);
      if (currentSubTab !== 'conferencia') {
        setSubTab('conferencia');
      }
    } catch (err: any) {
      setErroSed(err?.message || 'Falha ao ler o PDF do relatório SED.');
    } finally {
      setCarregandoSed(false);
      e.target.value = '';
    }
  }

  async function handleUploadPdfListaPilotoTeste(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setCarregandoPiloto(true);
    setErroPiloto('');
    try {
      const novas: TurmaListaPilotoDrive[] = [];
      for (const f of files) {
        const t = await extrairListaPilotoDeArquivoPdfLocal(f);
        novas.push(t);
      }
      const normalizadas = normalizarTurmasPeloNomeDaPlanilha(novas);
      setTurmasPiloto((prev) => {
        const codigosNovos = new Set(normalizadas.map((n) => n.turmaCodigo));
        const filtradas = prev.filter((p) => !codigosNovos.has(p.turmaCodigo));
        const unidas = [...filtradas, ...normalizadas];
        unidas.sort((a, b) =>
          a.turmaExibicao.localeCompare(b.turmaExibicao, 'pt-BR', { numeric: true })
        );
        return unidas;
      });
      if (!pastaNome) {
        setPastaNome('Listas Piloto Importadas via PDF (Modo Conferência Local)');
      }
    } catch (err: any) {
      setErroPiloto(err?.message || 'Falha ao ler o PDF da Lista Piloto.');
    } finally {
      setCarregandoPiloto(false);
      e.target.value = '';
    }
  }

  function atualizarCampoMudanca(
    idComparacao: string,
    idMudanca: string,
    campo: keyof MudancaDetectadaPiloto,
    valor: any
  ) {
    setComparacoes((prev) =>
      prev.map((comp) => {
        if (comp.idComparacao !== idComparacao) return comp;
        const novasMudancas = comp.mudancas.map((m) => {
          if (m.id !== idMudanca) return m;
          const atualizado = { ...m, [campo]: valor };

          if (
            campo === 'dataMovGravar' &&
            m.tipo === 'NOVO_ALUNO' &&
            (!atualizado.situacaoGravar || atualizado.situacaoGravar === 'ATIVO')
          ) {
            const obsAntiga = String(m.observacoesGravar || '');
            if (!obsAntiga || /^MS:\s*\d{0,2}\/?\d{0,2}/i.test(obsAntiga)) {
              const resto = obsAntiga.replace(/^MS:\s*[^|]*(\|\s*)?/i, '').trim();
              atualizado.observacoesGravar = valor
                ? resto
                  ? `MS: ${valor} | ${resto}`
                  : `MS: ${valor}`
                : resto;
            }
          }
          return atualizado;
        });
        return { ...comp, mudancas: novasMudancas };
      })
    );
  }

  function alternarRemocaoExtraPiloto(
    idComparacao: string,
    idExtra: string,
    selecionada: boolean
  ) {
    setComparacoes((prev) =>
      prev.map((comp) => {
        if (comp.idComparacao !== idComparacao) return comp;
        return {
          ...comp,
          extrasNaPiloto: (comp.extrasNaPiloto || []).map((ex) =>
            ex.id === idExtra ? { ...ex, selecionadaParaRemover: selecionada } : ex
          )
        };
      })
    );
  }

  function montarMapasNrSed(comp: ComparacaoTurmaPiloto): {
    mapaNrSedPorRa: Record<string, number>;
    mapaNrSedPorNome: Record<string, number>;
  } {
    const mapaNrSedPorRa: Record<string, number> = {};
    const mapaNrSedPorNome: Record<string, number> = {};
    for (const al of comp.turmaSed?.alunos || []) {
      if (al.nr > 0) {
        if (al.raLimpo) mapaNrSedPorRa[al.raLimpo] = al.nr;
        if (al.nomeNormalizado) mapaNrSedPorNome[al.nomeNormalizado] = al.nr;
      }
    }
    return { mapaNrSedPorRa, mapaNrSedPorNome };
  }

  function contarAtivosElegiveisMs(
    mudancas: MudancaDetectadaPiloto[],
    incluirExistentes: boolean
  ): number {
    return mudancas.filter((m) => {
      const ehAtivo =
        !m.situacaoGravar || normalizarSituacaoEscolar(m.situacaoGravar) === 'ATIVO';
      return ehAtivo && (incluirExistentes || m.tipo === 'NOVO_ALUNO');
    }).length;
  }

  function solicitarAplicacaoAlunoEspecifico(
    comp: ComparacaoTurmaPiloto,
    mudanca: MudancaDetectadaPiloto
  ) {
    if (!comp.turmaPiloto || !comp.turmaPiloto.planilhaId) {
      alert(
        'Esta Lista Piloto foi carregada apenas via PDF local. Para atualizar automaticamente, conecte a pasta do Google Drive com as planilhas Google Sheets.'
      );
      return;
    }
    setModalAplicacaoMs({
      escopo: 'ALUNO',
      titulo: 'Aplicar alteração do aluno',
      subtitulo: `${comp.nomeExibicao} • N° ${mudanca.nr} • ${mudanca.nome}`,
      qtdMudancas: 1,
      qtdAtivosElegiveisMs: contarAtivosElegiveisMs([mudanca], true),
      modo: 'SOMENTE_CORRECOES',
      dataMs: obterDataHojeCurta(),
      comp,
      mudancaUnica: mudanca
    });
  }

  function solicitarAplicacaoDaSala(comp: ComparacaoTurmaPiloto) {
    if (!comp.turmaPiloto || !comp.turmaPiloto.planilhaId) {
      alert(
        'Esta Lista Piloto foi carregada apenas via PDF local. Para atualizar automaticamente, conecte a pasta do Google Drive com as planilhas Google Sheets.'
      );
      return;
    }

    const selecionadas = comp.mudancas.filter((m) => m.selecionada);
    const linhasRemover = (comp.extrasNaPiloto || [])
      .filter((e) => e.selecionadaParaRemover)
      .map((e) => e.linhaPlanilha);
    const precisaOrganizar = Boolean(comp.foraDeOrdemOuComEspacos || linhasRemover.length > 0);

    if (!selecionadas.length && !precisaOrganizar) {
      alert('Selecione ao menos uma alteração para aplicar na planilha.');
      return;
    }

    if (!selecionadas.length) {
      void salvarAtualizacoesDaSalaNoSheets(comp, { incluirMatriculaSuplementar: false });
      return;
    }

    setModalAplicacaoMs({
      escopo: 'SALA',
      titulo: `Aplicar correções da sala — ${comp.nomeExibicao}`,
      subtitulo: `${selecionadas.length} alteração(ões) selecionada(s) nesta sala. A escolha abaixo vale para todo o lote da sala.`,
      qtdMudancas: selecionadas.length,
      qtdAtivosElegiveisMs: contarAtivosElegiveisMs(selecionadas, false),
      modo: 'SOMENTE_CORRECOES',
      dataMs: obterDataHojeCurta(),
      comp
    });
  }

  function solicitarAplicacaoTodasAsSalas() {
    const compsSelecionadas = comparacoes.filter((c) => {
      if (!c.turmaPiloto?.planilhaId || !c.turmaPiloto.editavelNoSheets) return false;
      const temMudancas = c.mudancas.some((m) => m.selecionada);
      const temExtrasRemover = (c.extrasNaPiloto || []).some((e) => e.selecionadaParaRemover);
      return temMudancas || temExtrasRemover || c.foraDeOrdemOuComEspacos;
    });

    if (!compsSelecionadas.length) {
      alert('Nenhuma alteração pendente selecionada em planilhas do Google Sheets.');
      return;
    }

    const todasMudancasSel = compsSelecionadas.flatMap((c) =>
      c.mudancas.filter((m) => m.selecionada)
    );

    if (!todasMudancasSel.length) {
      void salvarTodasAsSalasPendentesNoSheets({ incluirMatriculaSuplementar: false });
      return;
    }

    setModalAplicacaoMs({
      escopo: 'TODAS',
      titulo: 'Aplicar correções em todas as salas pendentes',
      subtitulo: `${todasMudancasSel.length} alteração(ões) em ${compsSelecionadas.length} sala(s). A escolha abaixo vale para o lote inteiro, sem perguntar aluno por aluno.`,
      qtdMudancas: todasMudancasSel.length,
      qtdAtivosElegiveisMs: contarAtivosElegiveisMs(todasMudancasSel, false),
      modo: 'SOMENTE_CORRECOES',
      dataMs: obterDataHojeCurta()
    });
  }

  async function confirmarModalAplicacaoMs() {
    if (!modalAplicacaoMs) return;
    const incluirMs = modalAplicacaoMs.modo === 'COM_MATRICULA_SUPLEMENTAR';
    const dataMsCurta = extrairDiaMesCurto(modalAplicacaoMs.dataMs.trim());

    if (incluirMs && !/^\d{2}\/\d{2}$/.test(dataMsCurta)) {
      alert('Informe uma data válida para a matrícula suplementar no formato DD/MM.');
      return;
    }

    const opcoes: OpcoesAplicacaoPiloto = {
      incluirMatriculaSuplementar: incluirMs,
      dataMatriculaSuplementar: incluirMs ? dataMsCurta : '',
      aplicarEmExistentesAtivos: modalAplicacaoMs.escopo === 'ALUNO'
    };
    const contexto = modalAplicacaoMs;
    setModalAplicacaoMs(null);

    if (contexto.escopo === 'ALUNO' && contexto.comp && contexto.mudancaUnica) {
      await salvarMudancaIndividualNoSheets(contexto.comp, contexto.mudancaUnica, opcoes);
    } else if (contexto.escopo === 'SALA' && contexto.comp) {
      await salvarAtualizacoesDaSalaNoSheets(contexto.comp, opcoes);
    } else if (contexto.escopo === 'TODAS') {
      await salvarTodasAsSalasPendentesNoSheets(opcoes);
    }
  }

  async function salvarMudancaIndividualNoSheets(
    comp: ComparacaoTurmaPiloto,
    mudanca: MudancaDetectadaPiloto,
    opcoes: OpcoesAplicacaoPiloto
  ) {
    if (!comp.turmaPiloto || !comp.turmaPiloto.planilhaId) return;

    const { mapaNrSedPorRa, mapaNrSedPorNome } = montarMapasNrSed(comp);
    const mudancasPreparadas = prepararMudancasParaGravacaoPiloto([mudanca], opcoes);

    setSalvandoMudancaId(mudanca.id);
    setMensagemSucesso('');
    try {
      const resp = await gasApi.aplicarAtualizacoesListaPiloto({
        atualizacoesPorTurma: [
          {
            planilhaId: comp.turmaPiloto.planilhaId,
            nomeAba: comp.turmaPiloto.nomeAba,
            turmaExibicao: comp.nomeExibicao,
            reorganizarPorNr: Boolean(comp.turmaSed),
            linhasRemover: [],
            mapaNrSedPorRa,
            mapaNrSedPorNome,
            mudancas: mudancasPreparadas
          }
        ]
      });

      if (resp?.erros?.length) {
        throw new Error(resp.erros.join('\n'));
      }

      const gravada = mudancasPreparadas[0];
      const modoTexto = opcoes.incluirMatriculaSuplementar
        ? `com matrícula suplementar (${opcoes.dataMatriculaSuplementar})`
        : 'somente correções';
      setMensagemSucesso(
        `Aluno "${gravada.nome}" aplicado em "${comp.turmaPiloto.planilhaNome}" (${modoTexto})!`
      );
      await carregarListasPilotoDoDrive(false, { blocking: true });
    } catch (err: any) {
      alert('Erro ao aplicar alteração do aluno: ' + (err?.message || String(err)));
    } finally {
      setSalvandoMudancaId(null);
    }
  }

  async function salvarAtualizacoesDaSalaNoSheets(
    comp: ComparacaoTurmaPiloto,
    opcoes: OpcoesAplicacaoPiloto = { incluirMatriculaSuplementar: false }
  ) {
    if (!comp.turmaPiloto || !comp.turmaPiloto.planilhaId) {
      alert(
        'Esta Lista Piloto foi carregada apenas via PDF local. Para atualizar automaticamente, conecte a pasta do Google Drive com as planilhas Google Sheets.'
      );
      return;
    }

    const selecionadas = comp.mudancas.filter((m) => m.selecionada);
    const linhasRemover = (comp.extrasNaPiloto || [])
      .filter((e) => e.selecionadaParaRemover)
      .map((e) => e.linhaPlanilha);
    const precisaOrganizar = Boolean(comp.foraDeOrdemOuComEspacos || linhasRemover.length > 0);

    if (!selecionadas.length && !precisaOrganizar) {
      alert('Selecione ao menos uma alteração para aplicar na planilha.');
      return;
    }

    const { mapaNrSedPorRa, mapaNrSedPorNome } = montarMapasNrSed(comp);
    const mudancasPreparadas = prepararMudancasParaGravacaoPiloto(selecionadas, opcoes);

    setSalvandoTurmaId(comp.idComparacao);
    setMensagemSucesso('');
    try {
      const resp = await gasApi.aplicarAtualizacoesListaPiloto({
        atualizacoesPorTurma: [
          {
            planilhaId: comp.turmaPiloto.planilhaId,
            nomeAba: comp.turmaPiloto.nomeAba,
            turmaExibicao: comp.nomeExibicao,
            reorganizarPorNr: true,
            linhasRemover,
            mapaNrSedPorRa,
            mapaNrSedPorNome,
            mudancas: mudancasPreparadas
          }
        ]
      });

      if (resp?.erros?.length) {
        throw new Error(resp.erros.join('\n'));
      }

      const detalhesAcao: string[] = [];
      if (selecionadas.length > 0) {
        detalhesAcao.push(
          opcoes.incluirMatriculaSuplementar
            ? `${selecionadas.length} registro(s) atualizado(s) com MS ${opcoes.dataMatriculaSuplementar}`
            : `${selecionadas.length} registro(s) atualizado(s) (somente correções)`
        );
      }
      if (linhasRemover.length > 0) detalhesAcao.push(`${linhasRemover.length} linha(s) excedente(s)/duplicada(s) limpa(s)`);
      detalhesAcao.push('lista organizada por N°');

      setMensagemSucesso(
        `Planilha "${comp.turmaPiloto.planilhaNome}" atualizada no Google Sheets (${detalhesAcao.join(', ')})!`
      );
      await carregarListasPilotoDoDrive(false, { blocking: true });
    } catch (err: any) {
      alert('Erro ao atualizar planilha: ' + (err?.message || String(err)));
    } finally {
      setSalvandoTurmaId(null);
    }
  }

  async function salvarTodasAsSalasPendentesNoSheets(
    opcoes: OpcoesAplicacaoPiloto = { incluirMatriculaSuplementar: false }
  ) {
    const lotes = comparacoes
      .filter((c) => {
        if (!c.turmaPiloto?.planilhaId || !c.turmaPiloto.editavelNoSheets) return false;
        const temMudancas = c.mudancas.some((m) => m.selecionada);
        const temExtrasRemover = (c.extrasNaPiloto || []).some((e) => e.selecionadaParaRemover);
        return temMudancas || temExtrasRemover || c.foraDeOrdemOuComEspacos;
      })
      .map((c) => {
        const { mapaNrSedPorRa, mapaNrSedPorNome } = montarMapasNrSed(c);
        const selecionadas = c.mudancas.filter((m) => m.selecionada);
        return {
          planilhaId: c.turmaPiloto!.planilhaId,
          nomeAba: c.turmaPiloto!.nomeAba,
          turmaExibicao: c.nomeExibicao,
          reorganizarPorNr: true,
          linhasRemover: (c.extrasNaPiloto || [])
            .filter((e) => e.selecionadaParaRemover)
            .map((e) => e.linhaPlanilha),
          mapaNrSedPorRa,
          mapaNrSedPorNome,
          mudancas: prepararMudancasParaGravacaoPiloto(selecionadas, opcoes)
        };
      });

    if (!lotes.length) {
      alert('Nenhuma alteração pendente selecionada em planilhas do Google Sheets.');
      return;
    }

    setSalvandoTodas(true);
    setMensagemSucesso('');
    try {
      const resp = await gasApi.aplicarAtualizacoesListaPiloto({
        atualizacoesPorTurma: lotes
      });
      if (resp?.erros?.length) {
        alert('Algumas turmas apresentaram aviso:\n' + resp.erros.join('\n'));
      }
      const modoTexto = opcoes.incluirMatriculaSuplementar
        ? `com matrícula suplementar (${opcoes.dataMatriculaSuplementar})`
        : 'somente correções';
      setMensagemSucesso(
        `Atualização em lote concluída (${modoTexto})! ${lotes.length} Lista(s) Piloto atualizada(s) no Google Drive.`
      );
      await carregarListasPilotoDoDrive(false, { blocking: true });
    } catch (err: any) {
      alert('Erro na atualização em lote: ' + (err?.message || String(err)));
    } finally {
      setSalvandoTodas(false);
    }
  }

  // Abrir editor inline para um aluno na sub-aba Procurar Aluno
  function abrirEdicaoDiretaAluno(turma: TurmaListaPilotoDrive, aluno: any) {
    const key = `${turma.idUnico}::${aluno.linhaPlanilha}::${aluno.nr}`;
    if (alunoEmEdicaoKey === key) {
      setAlunoEmEdicaoKey(null);
      setFormEdicaoAluno(null);
      return;
    }
    setAlunoEmEdicaoKey(key);
    setFormEdicaoAluno({
      planilhaId: turma.planilhaId,
      nomeAba: turma.nomeAba,
      turmaExibicao: obterNomeTurmaDaPlanilha(turma.planilhaNome || turma.turmaExibicao),
      linhaPlanilha: aluno.linhaPlanilha,
      nr: aluno.nr,
      rm: aluno.rm || '',
      nome: aluno.nome || '',
      situacao: aluno.situacao || '',
      dataMovimentacao: aluno.dataMovimentacao || '',
      dataNascimento: aluno.dataNascimento || '',
      ra: aluno.ra || '',
      direitoImagem: aluno.direitoImagem || '',
      observacoes: aluno.observacoes || ''
    });
  }

  async function salvarEdicaoDiretaAlunoNoSheets() {
    if (!formEdicaoAluno) return;
    if (!formEdicaoAluno.planilhaId) {
      alert(
        'Esta Lista Piloto foi carregada apenas via PDF local. Conecte a pasta do Google Drive para salvar alterações diretamente na planilha Google Sheets.'
      );
      return;
    }

    setSalvandoEdicaoAluno(true);
    setMensagemSucesso('');
    try {
      const resp = await gasApi.aplicarAtualizacoesListaPiloto({
        atualizacoesPorTurma: [
          {
            planilhaId: formEdicaoAluno.planilhaId,
            nomeAba: formEdicaoAluno.nomeAba,
            turmaExibicao: formEdicaoAluno.turmaExibicao,
            mudancas: [
              {
                modoEdicaoManual: true,
                linhaPlanilha: formEdicaoAluno.linhaPlanilha,
                nr: formEdicaoAluno.nr,
                nome: formEdicaoAluno.nome,
                rm: formEdicaoAluno.rm,
                situacao: formEdicaoAluno.situacao,
                dataMovimentacao: formEdicaoAluno.dataMovimentacao,
                dataNascimento: formEdicaoAluno.dataNascimento,
                ra: formEdicaoAluno.ra,
                direitoImagem: formEdicaoAluno.direitoImagem,
                observacoes: formEdicaoAluno.observacoes
              }
            ]
          }
        ]
      });

      if (resp?.erros?.length) {
        throw new Error(resp.erros.join('\n'));
      }

      setMensagemSucesso(
        `Dados do aluno "${formEdicaoAluno.nome}" atualizados com sucesso na Lista Piloto (${formEdicaoAluno.turmaExibicao})!`
      );
      setAlunoEmEdicaoKey(null);
      setFormEdicaoAluno(null);
      await carregarListasPilotoDoDrive(false);
    } catch (err: any) {
      alert('Erro ao salvar alteração do aluno: ' + (err?.message || String(err)));
    } finally {
      setSalvandoEdicaoAluno(false);
    }
  }

  function copiarTexto(texto: string, rotulo: string) {
    navigator.clipboard.writeText(texto);
    setCopiadoTexto(rotulo);
    setTimeout(() => setCopiadoTexto(''), 2000);
  }

  const comparacoesFiltradas = useMemo(() => {
    return comparacoes.filter((c) => {
      if (filtroStatusSala === 'COM_ALTERACOES' && c.statusSala !== 'COM_ALTERACOES') {
        return false;
      }
      if (filtroStatusSala === 'OK_SEM_ALTERACAO' && c.statusSala !== 'OK_SEM_ALTERACAO') {
        return false;
      }
      if (buscaTurmaOuAluno.trim()) {
        const termo = buscaTurmaOuAluno.trim().toUpperCase();
        const matchTurma =
          c.nomeExibicao.toUpperCase().includes(termo) ||
          (c.turmaPiloto?.planilhaNome || '').toUpperCase().includes(termo) ||
          (c.turmaSed?.turmaSed || '').toUpperCase().includes(termo);
        const matchMudanca = c.mudancas.some(
          (m) =>
            m.nome.toUpperCase().includes(termo) ||
            m.raFormatadoSed.toUpperCase().includes(termo) ||
            m.situacaoSed.toUpperCase().includes(termo)
        );
        const matchAlunoGeral =
          c.turmaPiloto?.alunos.some((a) => a.nome.toUpperCase().includes(termo)) ||
          c.turmaSed?.alunos.some((a) => a.nome.toUpperCase().includes(termo));
        return Boolean(matchTurma || matchMudanca || matchAlunoGeral);
      }
      return true;
    });
  }, [comparacoes, filtroStatusSala, buscaTurmaOuAluno]);

  // Base enriquecida para a Sub-aba "Procurar Aluno"
  const todosAlunosEnriquecidos = useMemo(() => {
    const lista: Array<{
      turma: TurmaListaPilotoDrive;
      nomeTurmaExibicao: string;
      turmaCodigo: string;
      horarioPadrao: string;
      aluno: any;
      infoBolsa: InfoBolsaAlunoCruzamento | null;
      tagsPresentes: TagObservacaoPiloto[];
    }> = [];

    for (const t of turmasPiloto) {
      const nomeTurma = obterNomeTurmaDaPlanilha(t.planilhaNome || t.turmaExibicao);
      const codigoTurma = extrairCodigoCanonicoTurma(t.planilhaNome || nomeTurma);
      const ehTarde = /\b(TARDE|VESPERTINO|13:00)\b/i.test(`${nomeTurma} ${t.horarios || ''}`);
      const horarioPadrao = t.horarios || (ehTarde ? '13:00 às 17:40' : '07:00 às 11:40');

      for (const a of t.alunos) {
        const infoBolsa = mapaBolsaPorNomeNormalizado.get(a.nomeNormalizado) || null;
        const tagsPresentes = tagsObsConfig.filter((tg) =>
          observacaoContemTag(a.observacoes || '', tg.sigla)
        );
        lista.push({
          turma: t,
          nomeTurmaExibicao: nomeTurma,
          turmaCodigo: codigoTurma,
          horarioPadrao,
          aluno: a,
          infoBolsa,
          tagsPresentes
        });
      }
    }
    return lista;
  }, [turmasPiloto, mapaBolsaPorNomeNormalizado, tagsObsConfig]);

  const alunosFiltradosProcurar = useMemo(() => {
    const q = termoProcurarAluno.trim().toUpperCase();
    return todosAlunosEnriquecidos
      .filter((item) => {
        // 1. Filtro por Ano / Série (ex: Todos do 1º Ano, Pré-Escola, AEE)
        if (filtroAnoSerie !== 'TODOS') {
          if (filtroAnoSerie === 'PRE' && !item.turmaCodigo.startsWith('PRE_')) return false;
          if (
            filtroAnoSerie === 'AEE' &&
            item.turmaCodigo !== 'AEE' &&
            !item.turmaCodigo.startsWith('AEE_')
          ) {
            return false;
          }
          if (
            filtroAnoSerie.startsWith('FUND_') &&
            !item.turmaCodigo.startsWith(filtroAnoSerie)
          ) {
            return false;
          }
        }

        // 2. Filtro por Sala / Turma específica
        if (filtroSalaEspecifica !== 'TODAS' && item.turma.idUnico !== filtroSalaEspecifica) {
          return false;
        }

        // 3. Filtro por Transporte / Peruas Escolares / Saída (@, TEG, TIO TIAGO, TIO ZEZINHO, etc.)
        if (filtroTransporteObs !== 'TODOS') {
          const obsUpper = String(item.aluno.observacoes || '').toUpperCase();
          if (filtroTransporteObs === 'TODAS_PERUAS') {
            const peruas = tagsObsConfig.filter((t) => t.categoria === 'PERUA');
            const usaAlgumaPerua =
              peruas.some((p) => observacaoContemTag(obsUpper, p.sigla)) ||
              /\b(TIO|TIA|PERUA)\b/i.test(obsUpper);
            if (!usaAlgumaPerua) return false;
          } else if (filtroTransporteObs === 'COM_DEFICIENCIA') {
            if (
              !/\b(AUTISTA|INTELECTUAL|MULTIPLA|MÚLTIPLA|DOWN|BAIXA\s*VISAO|SURDEZ|FISICA|DEFICIENCIA|TEA|TDAH)\b/i.test(
                obsUpper
              )
            ) {
              return false;
            }
          } else if (filtroTransporteObs.startsWith('TAG::')) {
            const siglaAlvo = filtroTransporteObs.replace('TAG::', '');
            if (!observacaoContemTag(obsUpper, siglaAlvo)) return false;
          }
        }

        // 4. Filtro por Situação / Bolsa Família
        if (filtroBolsaProcurar === 'BOLSA_FAMILIA' && !item.infoBolsa) return false;
        if (
          filtroBolsaProcurar === 'APENAS_ATIVOS' &&
          item.aluno.situacaoNormalizada !== 'ATIVO'
        ) {
          return false;
        }
        if (
          filtroBolsaProcurar === 'APENAS_MOVIMENTADOS' &&
          item.aluno.situacaoNormalizada === 'ATIVO'
        ) {
          return false;
        }

        // 5. Busca por texto livre
        if (!q) return true;
        return (
          item.aluno.nome.toUpperCase().includes(q) ||
          item.aluno.ra.toUpperCase().includes(q) ||
          item.aluno.rm.toUpperCase().includes(q) ||
          item.nomeTurmaExibicao.toUpperCase().includes(q) ||
          (item.infoBolsa?.nis || '').toUpperCase().includes(q) ||
          String(item.aluno.observacoes || '')
            .toUpperCase()
            .includes(q)
        );
      })
      .slice(0, 120);
  }, [
    todosAlunosEnriquecidos,
    termoProcurarAluno,
    filtroAnoSerie,
    filtroSalaEspecifica,
    filtroTransporteObs,
    filtroBolsaProcurar,
    tagsObsConfig
  ]);

  const turmaAtivaDetalhe = useMemo(() => {
    return (
      turmasPiloto.find((t) => t.idUnico === turmaSelecionadaConsulta) || turmasPiloto[0] || null
    );
  }, [turmasPiloto, turmaSelecionadaConsulta]);

  return (
    <div className="space-y-4 pb-10">
      {/* Barra de Sub-Abas do Módulo Lista Piloto */}
      <div className="bg-white rounded-xl border border-slate-200 p-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          <button
            onClick={() => setSubTab('conferencia')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              currentSubTab === 'conferencia'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            Conferência SED
            {resumo.salasComAlteracao.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold">
                {resumo.salasComAlteracao.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setSubTab('procurarAluno')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              currentSubTab === 'procurarAluno'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <UserSearch className="w-3.5 h-3.5" />
            Buscar Aluno
          </button>

          <button
            onClick={() => setSubTab('turmas')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              currentSubTab === 'turmas'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Turmas ({turmasPiloto.length})
          </button>

          <button
            onClick={() => setSubTab('quadroEscolar')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              currentSubTab === 'quadroEscolar'
                ? 'bg-[#1b365d] text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            Quadro Escolar
          </button>

          <button
            onClick={() => setSubTab('config')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              currentSubTab === 'config'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            Configurações
          </button>
        </div>

        {resumo.totalSelecionadasParaGravar > 0 && (
          <button
            onClick={solicitarAplicacaoTodasAsSalas}
            disabled={salvandoTodas}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition disabled:opacity-50"
          >
            {salvandoTodas ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            Aplicar Todas ({resumo.totalSelecionadasParaGravar})
          </button>
        )}
      </div>

      {/* Mensagem de sucesso após gravação */}
      {mensagemSucesso && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-emerald-900">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="text-xs font-semibold">{mensagemSucesso}</span>
          </div>
          <button
            onClick={() => setMensagemSucesso('')}
            className="text-emerald-700 hover:text-emerald-950 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ====================================================================
          SUB-ABA 1: CONFERÊNCIA SED × LISTAS PILOTO
      ==================================================================== */}
      {currentSubTab === 'conferencia' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Card 1: Pasta das Listas Piloto no Google Drive */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 text-xs font-bold">
                      1
                    </span>
                    <h2 className="text-sm font-bold text-slate-900">
                      Pasta das Listas Piloto (Drive)
                    </h2>
                  </div>
                  {pastaUrl && (
                    <a
                      href={pastaUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-2.5 py-1 rounded-lg"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Drive
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={pastaInput}
                    onChange={(e) => setPastaInput(e.target.value)}
                    placeholder="Link ou ID da pasta no Google Drive..."
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                  />
                  <button
                    onClick={() => carregarListasPilotoDoDrive(true)}
                    disabled={carregandoPiloto}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition disabled:opacity-50 shrink-0"
                  >
                    {carregandoPiloto ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    {turmasPiloto.length > 0 ? 'Sincronizar' : 'Conectar'}
                  </button>
                </div>

                {erroPiloto && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{erroPiloto}</span>
                  </div>
                )}
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                {turmasPiloto.length > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <strong>{turmasPiloto.length}</strong> planilhas •{' '}
                    {turmasPiloto.reduce((acc, t) => acc + t.totalAlunos, 0)} alunos
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">Nenhuma pasta conectada</span>
                )}

                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-indigo-700 bg-slate-100 hover:bg-indigo-50 px-2.5 py-1 rounded-lg cursor-pointer transition">
                  <FileText className="w-3.5 h-3.5" />
                  PDF Local
                  <input
                    type="file"
                    accept=".pdf"
                    multiple
                    onChange={handleUploadPdfListaPilotoTeste}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Card 2: Upload do Relatório PDF da SED (Alunos por Classe) */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 text-xs font-bold">
                      2
                    </span>
                    <h2 className="text-sm font-bold text-slate-900">
                      Relatório SED — Alunos por Classe
                    </h2>
                  </div>

                  <span
                    className="text-[11px] font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md"
                    title="Ao aplicar uma sala ou um aluno específico, você escolhe se deseja incluir matrícula suplementar (MS) e a data."
                  >
                    MS opcional ao aplicar
                  </span>
                </div>

                <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-dashed border-indigo-300 hover:border-indigo-500 bg-indigo-50/30 hover:bg-indigo-50/70 transition cursor-pointer">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                      {carregandoSed ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {arquivoSedNome || 'Selecionar PDF "Alunos por Classe" (SED)'}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {turmasSed.length > 0
                          ? `${turmasSed.length} turmas • ${dataRelatorioSed || 'Sem data'}`
                          : 'Compara automaticamente chegadas e movimentações'}
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-white border border-indigo-200 text-indigo-700 text-xs font-semibold shrink-0">
                    Selecionar
                  </span>
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={handleUploadPdfSed}
                    className="hidden"
                  />
                </label>

                {erroSed && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{erroSed}</span>
                  </div>
                )}
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                {turmasSed.length > 0 ? (
                  <span className="flex items-center gap-1.5 font-medium text-indigo-900 truncate">
                    <ClipboardCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span className="truncate">
                      {escolaSed ? `${escolaSed} • ` : ''}
                      <strong>{turmasSed.length}</strong> turmas •{' '}
                      <strong>{turmasSed.reduce((acc, t) => acc + t.alunos.length, 0)}</strong>{' '}
                      matrículas
                    </span>
                  </span>
                ) : (
                  <span className="text-slate-400">Nenhum PDF carregado</span>
                )}
              </div>
            </div>
          </div>

          {/* Painel de Resultados da Comparação */}
          {comparacoes.length > 0 && (
            <>
              {/* 4 Cards Executivos de Resumo */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div
                  onClick={() => setFiltroStatusSala('OK_SEM_ALTERACAO')}
                  className={`rounded-xl p-3.5 border transition cursor-pointer ${
                    filtroStatusSala === 'OK_SEM_ALTERACAO'
                      ? 'bg-emerald-50 border-emerald-400'
                      : 'bg-white border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                      Salas em Dia
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-emerald-700">
                    {resumo.salasOk.length}
                  </div>
                </div>

                <div
                  onClick={() => setFiltroStatusSala('COM_ALTERACOES')}
                  className={`rounded-xl p-3.5 border transition cursor-pointer ${
                    filtroStatusSala === 'COM_ALTERACOES'
                      ? 'bg-amber-50 border-amber-400'
                      : 'bg-white border-slate-200 hover:border-amber-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-amber-700">
                      Com Mudanças
                    </span>
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-amber-700">
                    {resumo.salasComAlteracao.length}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3.5 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-blue-700">
                      Alunos Novos
                    </span>
                    <UserPlus className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-blue-700">
                    {resumo.totalNovos}
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3.5 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-rose-700">
                      Movimentações
                    </span>
                    <UserMinus className="w-4 h-4 text-rose-600" />
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-rose-700">
                    {resumo.totalMovimentacoes}
                  </div>
                </div>
              </div>

              {/* Faixa Compacta das Salas 100% OK */}
              {resumo.salasOk.length > 0 && (
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="text-xs font-bold text-emerald-950">
                      Salas sem alterações ({resumo.salasOk.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {resumo.salasOk.map((sala) => (
                      <button
                        key={sala.idComparacao}
                        onClick={() => {
                          setFiltroStatusSala('TODAS');
                          setTurmaExpandidaCompleta(sala.idComparacao);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-900 text-xs font-semibold hover:bg-emerald-100 transition"
                      >
                        <span>{sala.nomeExibicao}</span>
                        <span className="text-[11px] text-emerald-600">
                          ({sala.turmaPiloto?.totalAtivos || sala.turmaSed?.resumoTopo.ativos || 0})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Barra de Filtros e Legenda de Direito de Imagem (IM) */}
              <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2.5">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => setFiltroStatusSala('COM_ALTERACOES')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        filtroStatusSala === 'COM_ALTERACOES'
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      Com Mudanças ({resumo.salasComAlteracao.length})
                    </button>
                    <button
                      onClick={() => setFiltroStatusSala('OK_SEM_ALTERACAO')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        filtroStatusSala === 'OK_SEM_ALTERACAO'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      Em Dia ({resumo.salasOk.length})
                    </button>
                    <button
                      onClick={() => setFiltroStatusSala('TODAS')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        filtroStatusSala === 'TODAS'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      Todas ({comparacoes.length})
                    </button>
                  </div>

                  <div className="relative min-w-[240px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={buscaTurmaOuAluno}
                      onChange={(e) => setBuscaTurmaOuAluno(e.target.value)}
                      placeholder="Filtrar turma, aluno ou RA..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:border-indigo-600 outline-none"
                    />
                  </div>
                </div>

                {/* Legenda compacta da coluna IM */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-slate-700 flex items-center gap-1">
                      <Camera className="w-3.5 h-3.5 text-indigo-600" />
                      IM:
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 font-medium">
                      P+UE
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 font-medium">
                      P = Público
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 font-medium">
                      UE = Interno
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-800 font-medium">
                      NÃO = Negado
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSubTab('config')}
                    className="text-indigo-600 hover:underline font-semibold"
                  >
                    Marcadores OBS
                  </button>
                </div>
              </div>

              {/* Lista de Salas e Mudanças para Conferência */}
              <div className="space-y-4">
                {comparacoesFiltradas.length === 0 ? (
                  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                    <div className="text-sm font-bold text-slate-800">
                      {filtroStatusSala === 'COM_ALTERACOES'
                        ? 'Nenhuma sala com alterações pendentes.'
                        : 'Nenhuma turma encontrada para o filtro.'}
                    </div>
                    {filtroStatusSala === 'COM_ALTERACOES' && (
                      <button
                        onClick={() => setFiltroStatusSala('TODAS')}
                        className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100"
                      >
                        Ver todas
                      </button>
                    )}
                  </div>
                ) : (
                  comparacoesFiltradas.map((comp) => {
                    const selecionadasCount = comp.mudancas.filter((m) => m.selecionada).length;
                    const extrasRemoverCount = (comp.extrasNaPiloto || []).filter(
                      (e) => e.selecionadaParaRemover
                    ).length;
                    const totalAcoesSala =
                      selecionadasCount +
                      extrasRemoverCount +
                      (comp.foraDeOrdemOuComEspacos &&
                      selecionadasCount === 0 &&
                      extrasRemoverCount === 0
                        ? 1
                        : 0);

                    return (
                      <div
                        key={comp.idComparacao}
                        className={`bg-white rounded-xl border overflow-hidden ${
                          comp.statusSala === 'COM_ALTERACOES'
                            ? 'border-amber-300'
                            : comp.statusSala === 'OK_SEM_ALTERACAO'
                            ? 'border-emerald-200'
                            : 'border-slate-200'
                        }`}
                      >
                        {/* Cabeçalho da Turma */}
                        <div
                          className={`px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 border-b ${
                            comp.statusSala === 'COM_ALTERACOES'
                              ? 'bg-amber-50/60 border-amber-200'
                              : comp.statusSala === 'OK_SEM_ALTERACAO'
                              ? 'bg-emerald-50/40 border-emerald-100'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2.5">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-base font-extrabold text-slate-900">
                                  {comp.turmaPiloto
                                    ? obterNomeTurmaDaPlanilha(comp.turmaPiloto.planilhaNome)
                                    : comp.nomeExibicao}
                                </span>

                                {comp.statusSala === 'OK_SEM_ALTERACAO' && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Em dia
                                  </span>
                                )}

                                {comp.statusSala === 'COM_ALTERACOES' && (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {comp.novosAlunosCount > 0 && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">
                                        <UserPlus className="w-3 h-3" />+{comp.novosAlunosCount}{' '}
                                        novo(s)
                                      </span>
                                    )}
                                    {comp.novasMovimentacoesCount > 0 && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[11px] font-bold">
                                        <UserMinus className="w-3 h-3" />
                                        {comp.novasMovimentacoesCount} mov.
                                      </span>
                                    )}
                                    {comp.divergenciasDadosCount > 0 && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[11px] font-bold">
                                        {comp.divergenciasDadosCount} RA/dados
                                      </span>
                                    )}
                                    {comp.duplicadosNaPilotoCount > 0 && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold">
                                        {comp.duplicadosNaPilotoCount} duplicado(s)
                                      </span>
                                    )}
                                    {comp.naoConstamNoSedCount > 0 && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[11px] font-bold">
                                        {comp.naoConstamNoSedCount} fora do SED
                                      </span>
                                    )}
                                    {comp.foraDeOrdemOuComEspacos && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[11px] font-bold">
                                        Organizar N°
                                      </span>
                                    )}
                                  </div>
                                )}

                                {comp.statusSala === 'SEM_PLANILHA_DRIVE' && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-semibold">
                                    Sem planilha no Drive
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                                {comp.turmaPiloto?.professora && (
                                  <span>
                                    Profª <strong>{comp.turmaPiloto.professora}</strong>
                                  </span>
                                )}
                                {comp.turmaSed && (
                                  <span>
                                    {comp.turmaPiloto?.professora ? '• ' : ''}SED:{' '}
                                    {comp.turmaSed.resumoTopo.ativos} ativos /{' '}
                                    {comp.turmaSed.alunos.length} total
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              onClick={() =>
                                setTurmaExpandidaCompleta(
                                  turmaExpandidaCompleta === comp.idComparacao
                                    ? null
                                    : comp.idComparacao
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {turmaExpandidaCompleta === comp.idComparacao
                                ? 'Ocultar Alunos'
                                : 'Ver Alunos'}
                            </button>

                            {comp.turmaPiloto?.planilhaUrl && (
                              <a
                                href={comp.turmaPiloto.planilhaUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200 hover:bg-indigo-50 text-indigo-700 text-xs font-semibold"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                Planilha
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}

                            {comp.turmaPiloto?.planilhaId && totalAcoesSala > 0 && (
                              <button
                                onClick={() => solicitarAplicacaoDaSala(comp)}
                                disabled={salvandoTurmaId === comp.idComparacao}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition disabled:opacity-50"
                              >
                                {salvandoTurmaId === comp.idComparacao ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Save className="w-3.5 h-3.5" />
                                )}
                                {selecionadasCount > 0 || extrasRemoverCount > 0
                                  ? `Aplicar e Organizar (${selecionadasCount + extrasRemoverCount})`
                                  : 'Organizar Planilha'}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Alerta de Organização, Duplicados e Linhas Excedentes na Lista Piloto */}
                        {(comp.foraDeOrdemOuComEspacos || (comp.extrasNaPiloto || []).length > 0) && (
                          <div className="px-4 py-3 bg-rose-50/50 border-b border-rose-200/70 space-y-2">
                            {comp.foraDeOrdemOuComEspacos && (
                              <div className="flex items-start gap-2 text-xs text-purple-900 bg-purple-50 border border-purple-200 rounded-lg px-3 py-2">
                                <AlertCircle className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                                <div>
                                  <span className="font-bold">Organização automática ativa: </span>
                                  <span>
                                    {comp.motivoOrganizacao}. Ao aplicar, todos os alunos serão
                                    alinhados em ordem crescente de N° a partir da primeira linha,
                                    sem espaços em branco e preservando RM, IM e observações.
                                  </span>
                                </div>
                              </div>
                            )}

                            {(comp.extrasNaPiloto || []).length > 0 && (
                              <div className="space-y-1.5">
                                <div className="text-[11px] font-bold uppercase tracking-wide text-rose-800">
                                  Registros excedentes / duplicados encontrados na Lista Piloto:
                                </div>
                                <div className="space-y-1">
                                  {comp.extrasNaPiloto.map((ex) => (
                                    <label
                                      key={ex.id}
                                      className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer ${
                                        ex.tipo === 'DUPLICADO_NA_PILOTO'
                                          ? 'bg-rose-50 border-rose-200 text-rose-950'
                                          : 'bg-orange-50/70 border-orange-200 text-orange-950'
                                      }`}
                                    >
                                      <div className="flex items-start gap-2 min-w-0">
                                        <input
                                          type="checkbox"
                                          checked={ex.selecionadaParaRemover}
                                          onChange={(e) =>
                                            alternarRemocaoExtraPiloto(
                                              comp.idComparacao,
                                              ex.id,
                                              e.target.checked
                                            )
                                          }
                                          className="w-4 h-4 mt-0.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                                        />
                                        <div className="min-w-0">
                                          <div className="flex flex-wrap items-center gap-1.5 font-bold">
                                            <span
                                              className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                                                ex.tipo === 'DUPLICADO_NA_PILOTO'
                                                  ? 'bg-rose-200 text-rose-900'
                                                  : 'bg-orange-200 text-orange-900'
                                              }`}
                                            >
                                              {ex.tipo === 'DUPLICADO_NA_PILOTO'
                                                ? 'DUPLICADO'
                                                : 'NÃO CONSTA NO SED'}
                                            </span>
                                            <span>
                                              Linha {ex.linhaPlanilha} • N° {ex.nr} • {ex.nome}
                                            </span>
                                            {ex.rm && (
                                              <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-slate-700">
                                                RM {ex.rm}
                                              </span>
                                            )}
                                            {ex.ra && (
                                              <span className="text-[11px] font-medium text-slate-600">
                                                RA {ex.ra}
                                              </span>
                                            )}
                                          </div>
                                          <div className="text-[11px] opacity-85 mt-0.5">
                                            {ex.motivo}
                                          </div>
                                        </div>
                                      </div>
                                      <span className="text-[11px] font-semibold shrink-0">
                                        {ex.selecionadaParaRemover
                                          ? 'Será removido ao aplicar'
                                          : 'Manter na planilha'}
                                      </span>
                                    </label>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Tabela de Mudanças Detectadas na Turma */}
                        {comp.mudancas.length > 0 && (
                          <div className="p-3 overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500 bg-slate-50/80">
                                  <th className="py-2 px-2 text-center w-9">Sel.</th>
                                  <th className="py-2 px-2.5">Tipo</th>
                                  <th className="py-2 px-2 text-center w-12">N°</th>
                                  <th className="py-2 px-2.5">Aluno / Nasc. / RA</th>
                                  <th className="py-2 px-2 w-24">RM</th>
                                  <th className="py-2 px-2 w-24">Sit.</th>
                                  <th className="py-2 px-2 w-24">Data Mov.</th>
                                  <th className="py-2 px-2 w-40">IM</th>
                                  <th className="py-2 px-2.5 min-w-[260px]">Observações</th>
                                  <th className="py-2 px-2 text-center w-24">Ação</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200 text-xs">
                                {comp.mudancas.map((m) => {
                                  const ehNovo = m.tipo === 'NOVO_ALUNO';
                                  const ehMov =
                                    m.tipo === 'NOVA_MOVIMENTACAO' ||
                                    m.tipo === 'ALTERACAO_SITUACAO';

                                  return (
                                    <tr
                                      key={m.id}
                                      className={
                                        ehNovo
                                          ? 'bg-blue-50/40 hover:bg-blue-50/70'
                                          : ehMov
                                          ? 'bg-amber-50/50 hover:bg-amber-50/80'
                                          : 'hover:bg-slate-50'
                                      }
                                    >
                                      <td className="py-3 px-2 text-center">
                                        <input
                                          type="checkbox"
                                          checked={m.selecionada}
                                          onChange={(e) =>
                                            atualizarCampoMudanca(
                                              comp.idComparacao,
                                              m.id,
                                              'selecionada',
                                              e.target.checked
                                            )
                                          }
                                          className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                                        />
                                      </td>

                                      <td className="py-3 px-3">
                                        <div className="space-y-1">
                                          {ehNovo ? (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 font-bold text-[11px]">
                                              <UserPlus className="w-3 h-3" />
                                              ALUNO NOVO (CHEGADA)
                                            </span>
                                          ) : ehMov ? (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-200 text-amber-950 font-bold text-[11px]">
                                              <UserMinus className="w-3 h-3" />
                                              {obterRotuloSituacao(m.situacaoSed)}
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 font-bold text-[11px]">
                                              ATUALIZAR DADOS
                                            </span>
                                          )}

                                          <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
                                            <span>
                                              Piloto:{' '}
                                              <strong>
                                                {ehNovo ? 'Não constava' : m.situacaoAtual || 'ATIVO'}
                                              </strong>
                                            </span>
                                            <ArrowRight className="w-3 h-3 text-slate-400" />
                                            <span>
                                              SED:{' '}
                                              <strong className="text-slate-900">
                                                {m.situacaoSed}
                                                {m.dataMovSedCurta
                                                  ? ` (${m.dataMovSedCurta})`
                                                  : ''}
                                              </strong>
                                            </span>
                                          </div>
                                        </div>
                                      </td>

                                      <td className="py-3 px-2 text-center font-extrabold text-sm text-slate-900">
                                        {m.nrAtual && m.nrAtual !== m.nr ? (
                                          <div className="flex flex-col items-center leading-tight">
                                            <span className="text-[10px] line-through text-slate-400 font-semibold">
                                              {m.nrAtual}
                                            </span>
                                            <span className="text-indigo-700">{m.nr}</span>
                                          </div>
                                        ) : (
                                          m.nr
                                        )}
                                      </td>

                                      <td className="py-3 px-3">
                                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                          <span>{m.nome}</span>
                                          <button
                                            onClick={() => copiarTexto(m.nome, `nome-${m.id}`)}
                                            className="text-slate-400 hover:text-indigo-600 p-0.5"
                                            title="Copiar nome do aluno"
                                          >
                                            <Copy className="w-3.5 h-3.5" />
                                          </button>
                                          {copiadoTexto === `nome-${m.id}` && (
                                            <span className="text-[10px] text-emerald-600 font-bold">
                                              Copiado!
                                            </span>
                                          )}
                                        </div>
                                        {m.nomeAtual &&
                                          normalizarNomeAluno(m.nomeAtual) !==
                                            normalizarNomeAluno(m.nome) && (
                                            <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-0.5 mt-1 inline-block">
                                              Planilha:{' '}
                                              <span className="line-through">{m.nomeAtual}</span> →
                                              SED: <strong>{m.nome}</strong>
                                            </div>
                                          )}
                                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 mt-0.5">
                                          <span>
                                            Nasc:{' '}
                                            {m.dataNascimentoAtual &&
                                            m.dataNascimentoAtual !== m.dataNascimentoGravar ? (
                                              <>
                                                <span className="line-through text-slate-400">
                                                  {m.dataNascimentoAtual}
                                                </span>{' '}
                                                →{' '}
                                                <strong className="text-amber-900">
                                                  {m.dataNascimentoGravar}
                                                </strong>
                                              </>
                                            ) : (
                                              <strong>{m.dataNascimentoSed}</strong>
                                            )}
                                          </span>
                                          <span className="inline-flex items-center gap-1">
                                            RA: <strong>{m.raFormatadoSed}</strong>
                                            <button
                                              onClick={() =>
                                                copiarTexto(m.raFormatadoSed, `ra-${m.id}`)
                                              }
                                              className="text-slate-400 hover:text-indigo-600"
                                              title="Copiar RA"
                                            >
                                              <Copy className="w-3 h-3" />
                                            </button>
                                            {copiadoTexto === `ra-${m.id}` && (
                                              <span className="text-[10px] text-emerald-600 font-bold">
                                                Copiado!
                                              </span>
                                            )}
                                          </span>
                                          {m.deficienciaSed && (
                                            <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 font-bold text-[10px]">
                                              {m.deficienciaSed}
                                            </span>
                                          )}
                                        </div>
                                        {m.descricaoMudanca && (
                                          <div className="text-[11px] text-indigo-700 font-medium mt-1">
                                            {m.descricaoMudanca}
                                          </div>
                                        )}
                                      </td>

                                      <td className="py-3 px-2">
                                        <input
                                          type="text"
                                          value={m.rmGravar}
                                          onChange={(e) =>
                                            atualizarCampoMudanca(
                                              comp.idComparacao,
                                              m.id,
                                              'rmGravar',
                                              e.target.value
                                            )
                                          }
                                          placeholder="Ex: 6535"
                                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:border-indigo-600 outline-none"
                                        />
                                      </td>

                                      <td className="py-3 px-2">
                                        <input
                                          type="text"
                                          value={m.situacaoGravar}
                                          onChange={(e) =>
                                            atualizarCampoMudanca(
                                              comp.idComparacao,
                                              m.id,
                                              'situacaoGravar',
                                              e.target.value.toUpperCase()
                                            )
                                          }
                                          placeholder="(Vazio = Ativo)"
                                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-center text-slate-900 focus:border-indigo-600 outline-none"
                                        />
                                      </td>

                                      <td className="py-3 px-2">
                                        <input
                                          type="text"
                                          value={m.dataMovGravar}
                                          onChange={(e) =>
                                            atualizarCampoMudanca(
                                              comp.idComparacao,
                                              m.id,
                                              'dataMovGravar',
                                              e.target.value
                                            )
                                          }
                                          placeholder="DD/MM"
                                          className="w-full px-2 py-1.5 rounded-lg border border-indigo-300 bg-white text-xs font-bold text-center text-indigo-950 focus:border-indigo-600 outline-none"
                                        />
                                      </td>

                                      {/* Coluna IM: Direito de Imagem */}
                                      <td className="py-3 px-2">
                                        <select
                                          value={m.direitoImagemGravar}
                                          onChange={(e) =>
                                            atualizarCampoMudanca(
                                              comp.idComparacao,
                                              m.id,
                                              'direitoImagemGravar',
                                              e.target.value
                                            )
                                          }
                                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:border-indigo-600 outline-none"
                                        >
                                          <option value="">(Em branco) Sem info</option>
                                          <option value="P+UE">P+UE (Público + UE)</option>
                                          <option value="P">P (Público)</option>
                                          <option value="UE">UE (Unidade Escolar)</option>
                                          <option value="NÃO">NÃO (Não autorizado)</option>
                                        </select>
                                      </td>

                                      {/* Coluna OBSERVAÇÕES com Checkboxes Acumulativos (@, TEG, Peruas Escolares) */}
                                      <td className="py-3 px-3 space-y-1.5">
                                        <input
                                          type="text"
                                          value={m.observacoesGravar}
                                          onChange={(e) =>
                                            atualizarCampoMudanca(
                                              comp.idComparacao,
                                              m.id,
                                              'observacoesGravar',
                                              e.target.value
                                            )
                                          }
                                          placeholder="Ex: MS: 06/11 | TIO TIAGO | @"
                                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-800 focus:border-indigo-600 outline-none"
                                        />
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          {tagsObsConfig.map((tag) => {
                                            const ativo = observacaoContemTag(
                                              m.observacoesGravar,
                                              tag.sigla
                                            );
                                            return (
                                              <label
                                                key={tag.id}
                                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold cursor-pointer select-none transition ${
                                                  ativo
                                                    ? tag.corClasse
                                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                                }`}
                                                title={`Incluir ou remover "${tag.sigla}" acumulativamente nas observações`}
                                              >
                                                <input
                                                  type="checkbox"
                                                  checked={ativo}
                                                  onChange={(e) => {
                                                    const novoObs = alternarTagNaObservacao(
                                                      m.observacoesGravar,
                                                      tag.sigla,
                                                      e.target.checked
                                                    );
                                                    atualizarCampoMudanca(
                                                      comp.idComparacao,
                                                      m.id,
                                                      'observacoesGravar',
                                                      novoObs
                                                    );
                                                  }}
                                                  className="w-3 h-3 rounded"
                                                />
                                                <span>{tag.sigla}</span>
                                              </label>
                                            );
                                          })}
                                        </div>
                                      </td>
                                      <td className="py-3 px-2 text-center align-middle">
                                        {comp.turmaPiloto?.planilhaId ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              solicitarAplicacaoAlunoEspecifico(comp, m)
                                            }
                                            disabled={
                                              salvandoMudancaId === m.id ||
                                              salvandoTurmaId === comp.idComparacao
                                            }
                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                                            title="Aplicar somente este aluno com opção de matrícula suplementar"
                                          >
                                            {salvandoMudancaId === m.id ? (
                                              <Loader2 className="w-3 h-3 animate-spin" />
                                            ) : (
                                              <Save className="w-3 h-3" />
                                            )}
                                            Aplicar
                                          </button>
                                        ) : (
                                          <span className="text-[10px] text-slate-400">—</span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* Expansão Opcional: Lista Completa da Turma */}
                        {turmaExpandidaCompleta === comp.idComparacao && (() => {
                          const mapaPareamento = mapearPareamentoTurmaPiloto(
                            comp.turmaSed,
                            comp.turmaPiloto
                          );
                          return (
                          <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                                <UserCheck className="w-4 h-4 text-indigo-600" />
                                Visão Completa da Turma —{' '}
                                {comp.turmaPiloto
                                  ? obterNomeTurmaDaPlanilha(comp.turmaPiloto.planilhaNome)
                                  : comp.nomeExibicao}
                              </h4>
                              <button
                                onClick={() => setTurmaExpandidaCompleta(null)}
                                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                              >
                                Fechar visão completa
                              </button>
                            </div>

                            <div className="overflow-x-auto bg-white rounded-xl border border-slate-200 max-h-96">
                              <table className="w-full text-left border-collapse text-xs">
                                <thead className="bg-slate-100 text-slate-600 font-bold sticky top-0">
                                  <tr>
                                    <th className="py-2 px-3 w-16">RM</th>
                                    <th className="py-2 px-2 w-16 text-center">N°</th>
                                    <th className="py-2 px-3">Nome do Aluno</th>
                                    <th className="py-2 px-2 text-center">Sit. Piloto</th>
                                    <th className="py-2 px-2 text-center">Data Mov. Piloto</th>
                                    <th className="py-2 px-2 text-center">Sit. SED</th>
                                    <th className="py-2 px-2 text-center">Data Mov. SED</th>
                                    <th className="py-2 px-3">RA</th>
                                    <th className="py-2 px-2 text-center">IM</th>
                                    <th className="py-2 px-3">Observações (Piloto)</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {(comp.turmaSed?.alunos || []).map((alSed, idxSed) => {
                                    const alPil = mapaPareamento.get(idxSed);
                                    const sitPil = alPil
                                      ? normalizarSituacaoEscolar(
                                          alPil.situacao || alPil.situacaoNormalizada
                                        )
                                      : '';
                                    const sitSed = normalizarSituacaoEscolar(
                                      alSed.situacao || alSed.situacaoNormalizada
                                    );
                                    const mudou =
                                      !alPil ||
                                      sitPil !== sitSed ||
                                      alPil.nr !== alSed.nr ||
                                      normalizarNomeAluno(alPil.nome) !== alSed.nomeNormalizado;

                                    return (
                                      <tr
                                        key={`${alSed.nr}-${alSed.raLimpo || idxSed}`}
                                        className={
                                          mudou
                                            ? 'bg-amber-50 font-semibold'
                                            : sitSed !== 'ATIVO'
                                            ? 'bg-slate-50/80 text-slate-600'
                                            : ''
                                        }
                                      >
                                        <td className="py-1.5 px-3">{alPil?.rm || '—'}</td>
                                        <td className="py-1.5 px-2 text-center font-bold">
                                          {alPil && alPil.nr !== alSed.nr ? (
                                            <span
                                              title={`N° na planilha: ${alPil.nr} → N° no SED: ${alSed.nr}`}
                                            >
                                              {alSed.nr}{' '}
                                              <span className="text-[10px] font-medium text-amber-800">
                                                (Pil. {alPil.nr})
                                              </span>
                                            </span>
                                          ) : (
                                            alSed.nr
                                          )}
                                        </td>
                                        <td className="py-1.5 px-3">{alSed.nome}</td>
                                        <td className="py-1.5 px-2 text-center">
                                          {alPil ? alPil.situacao || 'ATIVO' : 'NÃO CONSTAVA'}
                                        </td>
                                        <td className="py-1.5 px-2 text-center">
                                          {alPil?.dataMovimentacao || '—'}
                                        </td>
                                        <td className="py-1.5 px-2 text-center font-bold">
                                          {sitSed}
                                        </td>
                                        <td className="py-1.5 px-2 text-center">
                                          {alSed.dataMovimentacaoCurta || '—'}
                                        </td>
                                        <td className="py-1.5 px-3 font-mono text-[11px]">
                                          {alSed.raFormatado}
                                        </td>
                                        <td className="py-1.5 px-2 text-center font-semibold">
                                          {alPil?.direitoImagem || ''}
                                        </td>
                                        <td className="py-1.5 px-3 text-slate-600">
                                          {alPil?.observacoes || alSed.deficiencia || ''}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                          );
                        })()}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </>
      )}

      {/* ====================================================================
          SUB-ABA 2: PROCURAR E EDITAR ALUNO (COM FILTROS AVANÇADOS)
      ==================================================================== */}
      {currentSubTab === 'procurarAluno' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Filter className="w-4 h-4 text-indigo-600" />
                Buscar e Editar Alunos
              </h2>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 font-semibold">
                  {alunosFiltradosProcurar.length} aluno(s)
                </span>
                {(filtroAnoSerie !== 'TODOS' ||
                  filtroSalaEspecifica !== 'TODAS' ||
                  filtroTransporteObs !== 'TODOS' ||
                  filtroBolsaProcurar !== 'TODOS' ||
                  termoProcurarAluno) && (
                  <button
                    type="button"
                    onClick={() => {
                      setTermoProcurarAluno('');
                      setFiltroAnoSerie('TODOS');
                      setFiltroSalaEspecifica('TODAS');
                      setFiltroTransporteObs('TODOS');
                      setFiltroBolsaProcurar('TODOS');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>

            {/* Grade de Filtros Avançados */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <div className="lg:col-span-2 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={termoProcurarAluno}
                  onChange={(e) => setTermoProcurarAluno(e.target.value)}
                  placeholder="Nome, RA, RM, NIS ou observação..."
                  className="w-full pl-8 pr-3 py-2 text-xs font-medium rounded-lg border border-slate-300 focus:border-indigo-600 outline-none"
                />
              </div>

              <div>
                <select
                  value={filtroAnoSerie}
                  onChange={(e) => {
                    setFiltroAnoSerie(e.target.value);
                    setFiltroSalaEspecifica('TODAS');
                  }}
                  className="w-full px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800"
                >
                  <option value="TODOS">Série: Todas</option>
                  <option value="PRE">Pré-Escola / Infantil</option>
                  <option value="FUND_1">1° Ano</option>
                  <option value="FUND_2">2° Ano</option>
                  <option value="FUND_3">3° Ano</option>
                  <option value="FUND_4">4° Ano</option>
                  <option value="FUND_5">5° Ano</option>
                  <option value="AEE">AEE</option>
                </select>
              </div>

              <div>
                <select
                  value={filtroSalaEspecifica}
                  onChange={(e) => setFiltroSalaEspecifica(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800"
                >
                  <option value="TODAS">Turma: Todas ({turmasPiloto.length})</option>
                  {turmasPiloto.map((t) => (
                    <option key={t.idUnico} value={t.idUnico}>
                      {obterNomeTurmaDaPlanilha(t.planilhaNome)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <select
                  value={filtroTransporteObs}
                  onChange={(e) => setFiltroTransporteObs(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-semibold rounded-lg border border-indigo-200 bg-indigo-50/40 text-indigo-950"
                >
                  <option value="TODOS">Transporte / Obs: Todos</option>
                  <option value="TODAS_PERUAS">Peruas Escolares</option>
                  {tagsObsConfig.map((tag) => (
                    <option key={tag.id} value={`TAG::${tag.sigla}`}>
                      {tag.rotulo}
                    </option>
                  ))}
                  <option value="COM_DEFICIENCIA">Educação Especial / Deficiência</option>
                </select>
              </div>
            </div>

            {/* Atalhos Rápidos de Filtro em 1 Clique (Chips) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setFiltroTransporteObs(filtroTransporteObs === 'TAG::TEG' ? 'TODOS' : 'TAG::TEG')
                  }
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition ${
                    filtroTransporteObs === 'TAG::TEG'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  TEG
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setFiltroTransporteObs(
                      filtroTransporteObs === 'TODAS_PERUAS' ? 'TODOS' : 'TODAS_PERUAS'
                    )
                  }
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition ${
                    filtroTransporteObs === 'TODAS_PERUAS'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  Peruas
                </button>

                {tagsObsConfig
                  .filter((t) => t.sigla !== 'TEG')
                  .map((tag) => {
                    const valFiltro = `TAG::${tag.sigla}`;
                    const ativo = filtroTransporteObs === valFiltro;
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => setFiltroTransporteObs(ativo ? 'TODOS' : valFiltro)}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition ${
                          ativo
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {tag.sigla}
                      </button>
                    );
                  })}
              </div>

              <select
                value={filtroBolsaProcurar}
                onChange={(e) => setFiltroBolsaProcurar(e.target.value as any)}
                className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800"
              >
                <option value="TODOS">Situação: Todos</option>
                <option value="APENAS_ATIVOS">Ativos</option>
                <option value="APENAS_MOVIMENTADOS">Movimentados</option>
                <option value="BOLSA_FAMILIA">Bolsa Família</option>
              </select>
            </div>
          </div>

          {todosAlunosEnriquecidos.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              Conecte a pasta das Listas Piloto para consultar alunos.
            </div>
          ) : alunosFiltradosProcurar.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              Nenhum aluno encontrado para os filtros selecionados.
            </div>
          ) : (
            <div className="flex flex-col space-y-2.5">
              {alunosFiltradosProcurar.map((item, idx) => {
                const {
                  aluno,
                  turma,
                  nomeTurmaExibicao,
                  horarioPadrao,
                  infoBolsa,
                  tagsPresentes
                } = item;
                const ehAtivo = aluno.situacaoNormalizada === 'ATIVO';
                const cardKey = `${turma.idUnico}::${aluno.linhaPlanilha}::${aluno.nr}`;
                const estaEditando = alunoEmEdicaoKey === cardKey && formEdicaoAluno !== null;

                return (
                  <div
                    key={`${cardKey}-${idx}`}
                    className={`bg-white rounded-xl border p-3.5 transition space-y-2.5 ${
                      estaEditando
                        ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-extrabold text-slate-900">{aluno.nome}</h3>
                          <button
                            onClick={() =>
                              copiarTexto(aluno.nome, `ficha-nome-${turma.idUnico}-${aluno.nr}`)
                            }
                            className="text-slate-400 hover:text-indigo-600"
                            title="Copiar nome"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          {tagsPresentes.map((tg) => (
                            <span
                              key={tg.id}
                              className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${tg.corClasse}`}
                            >
                              {tg.sigla}
                            </span>
                          ))}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          <span>
                            Turma: <strong className="text-indigo-700">{nomeTurmaExibicao}</strong>
                          </span>
                          <span>Nº <strong>{aluno.nr}</strong></span>
                          <span>RM: <strong>{aluno.rm || '—'}</strong></span>
                          <span className="inline-flex items-center gap-1">
                            RA: <strong className="font-mono text-slate-800">{aluno.ra || '—'}</strong>
                            {aluno.ra && (
                              <button
                                onClick={() =>
                                  copiarTexto(aluno.ra, `ficha-ra-${turma.idUnico}-${aluno.nr}`)
                                }
                                className="text-slate-400 hover:text-indigo-600"
                                title="Copiar RA"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            )}
                          </span>
                          <span>Nasc.: <strong>{aluno.dataNascimento || '—'}</strong></span>
                          <span className="text-slate-400">({horarioPadrao})</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            ehAtivo
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-200 text-amber-950'
                          }`}
                        >
                          {ehAtivo
                            ? 'ATIVO'
                            : `${aluno.situacaoNormalizada}${
                                aluno.dataMovimentacao ? ` (${aluno.dataMovimentacao})` : ''
                              }`}
                        </span>

                        {infoBolsa && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                            <HeartHandshake className="w-3 h-3" />
                            Bolsa Família
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => abrirEdicaoDiretaAluno(turma, aluno)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                            estaEditando
                              ? 'bg-slate-800 text-white'
                              : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200'
                          }`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {estaEditando ? 'Fechar' : 'Editar'}
                        </button>
                      </div>
                    </div>

                    {aluno.observacoes && (
                      <div className="px-3 py-1.5 rounded-lg bg-purple-50 border border-purple-200 text-purple-900 text-xs font-semibold">
                        Observações na Lista Piloto: <strong>{aluno.observacoes}</strong>
                      </div>
                    )}

                    {/* PAINEL DE EDIÇÃO DIRETA NA LISTA PILOTO (RM, NOME, RA, SITUAÇÃO, IM E CHECKBOXES ACUMULATIVOS DE OBS) */}
                    {estaEditando && formEdicaoAluno && (
                      <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-4">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-indigo-950 flex items-center gap-1.5">
                            <Edit3 className="w-4 h-4 text-indigo-600" />
                            Editar Dados do Aluno na Planilha "{formEdicaoAluno.turmaExibicao}"
                          </h4>
                          <span className="text-[11px] text-indigo-700 font-medium">
                            Linha {formEdicaoAluno.linhaPlanilha} • Chamada Nº {formEdicaoAluno.nr}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3 text-xs">
                          <div className="md:col-span-2">
                            <label className="block font-bold text-slate-700 mb-1">
                              Nome do Aluno
                            </label>
                            <input
                              type="text"
                              value={formEdicaoAluno.nome}
                              onChange={(e) =>
                                setFormEdicaoAluno({ ...formEdicaoAluno, nome: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold"
                            />
                          </div>

                          <div>
                            <label className="block font-bold text-slate-700 mb-1">
                              RM (Escola)
                            </label>
                            <input
                              type="text"
                              value={formEdicaoAluno.rm}
                              onChange={(e) =>
                                setFormEdicaoAluno({ ...formEdicaoAluno, rm: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold"
                            />
                          </div>

                          <div>
                            <label className="block font-bold text-slate-700 mb-1">R.A.</label>
                            <input
                              type="text"
                              value={formEdicaoAluno.ra}
                              onChange={(e) =>
                                setFormEdicaoAluno({ ...formEdicaoAluno, ra: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono font-bold"
                            />
                          </div>

                          <div>
                            <label className="block font-bold text-slate-700 mb-1">
                              Nascimento
                            </label>
                            <input
                              type="text"
                              value={formEdicaoAluno.dataNascimento}
                              onChange={(e) =>
                                setFormEdicaoAluno({
                                  ...formEdicaoAluno,
                                  dataNascimento: e.target.value
                                })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold"
                            />
                          </div>

                          <div>
                            <label className="block font-bold text-slate-700 mb-1">
                              Direito Imagem (IM)
                            </label>
                            <select
                              value={formEdicaoAluno.direitoImagem}
                              onChange={(e) =>
                                setFormEdicaoAluno({
                                  ...formEdicaoAluno,
                                  direitoImagem: e.target.value
                                })
                              }
                              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-bold"
                            >
                              <option value="">(Em branco) Sem info</option>
                              <option value="P+UE">P+UE (Público + UE)</option>
                              <option value="P">P (Público)</option>
                              <option value="UE">UE (Unidade Escolar)</option>
                              <option value="NÃO">NÃO (Não autorizado)</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-6 gap-3 text-xs">
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">
                              Situação (SIT.)
                            </label>
                            <select
                              value={formEdicaoAluno.situacao.toUpperCase()}
                              onChange={(e) =>
                                setFormEdicaoAluno({
                                  ...formEdicaoAluno,
                                  situacao: e.target.value
                                })
                              }
                              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-bold"
                            >
                              <option value="">ATIVO (Em branco)</option>
                              <option value="TRAN">TRAN (Transferido)</option>
                              <option value="BXTR">BXTR (Baixa Transf.)</option>
                              <option value="REMA">REMA (Remanejado)</option>
                              <option value="NCOM">NCOM (Não Comparecido)</option>
                              <option value="CEDE">CEDE (Cessão Desist.)</option>
                              <option value="ABAN">ABAN (Abandono)</option>
                            </select>
                          </div>

                          <div>
                            <label className="block font-bold text-slate-700 mb-1">
                              Data Mov. / Chegada
                            </label>
                            <input
                              type="text"
                              value={formEdicaoAluno.dataMovimentacao}
                              onChange={(e) =>
                                setFormEdicaoAluno({
                                  ...formEdicaoAluno,
                                  dataMovimentacao: e.target.value
                                })
                              }
                              placeholder="DD/MM"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold"
                            />
                          </div>

                          <div className="md:col-span-4 space-y-2">
                            <label className="block font-bold text-slate-700">
                              Observações Acumulativas (Marque nos checkboxes ou digite abaixo):
                            </label>
                            <input
                              type="text"
                              value={formEdicaoAluno.observacoes}
                              onChange={(e) =>
                                setFormEdicaoAluno({
                                  ...formEdicaoAluno,
                                  observacoes: e.target.value
                                })
                              }
                              placeholder="Ex: TIO TIAGO | @ | TEG | MS: 16/09"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                            />

                            {/* Checkboxes Acumulativos (@, TEG, Tio Tiago, Tio Zezinho, etc.) */}
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              {tagsObsConfig.map((tag) => {
                                const marcado = observacaoContemTag(
                                  formEdicaoAluno.observacoes,
                                  tag.sigla
                                );
                                return (
                                  <label
                                    key={tag.id}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer select-none transition ${
                                      marcado
                                        ? tag.corClasse
                                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={marcado}
                                      onChange={(e) => {
                                        const novoTexto = alternarTagNaObservacao(
                                          formEdicaoAluno.observacoes,
                                          tag.sigla,
                                          e.target.checked
                                        );
                                        setFormEdicaoAluno({
                                          ...formEdicaoAluno,
                                          observacoes: novoTexto
                                        });
                                      }}
                                      className="w-3.5 h-3.5 rounded"
                                    />
                                    <span>{tag.rotulo}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-indigo-200/60">
                          <button
                            type="button"
                            onClick={() => {
                              setAlunoEmEdicaoKey(null);
                              setFormEdicaoAluno(null);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                          >
                            Cancelar
                          </button>

                          <button
                            type="button"
                            onClick={salvarEdicaoDiretaAlunoNoSheets}
                            disabled={salvandoEdicaoAluno}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition disabled:opacity-50"
                          >
                            {salvandoEdicaoAluno ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                            Salvar
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Dados do Bolsa Família quando o aluno é beneficiário */}
                    {infoBolsa && (
                      <div className="px-3 py-2 rounded-lg bg-emerald-50/80 border border-emerald-200 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-bold flex items-center gap-1">
                            <HeartHandshake className="w-3.5 h-3.5 text-emerald-600" />
                            Bolsa Família
                          </span>
                          {infoBolsa.responsavel && (
                            <span className="text-[11px] text-emerald-800">
                              Resp.: <strong>{infoBolsa.responsavel}</strong>
                            </span>
                          )}
                          {infoBolsa.frequenciaPercentual && (
                            <span className="text-[11px] text-emerald-800">
                              Freq.: <strong>{infoBolsa.frequenciaPercentual}</strong>
                            </span>
                          )}
                          {infoBolsa.statusCiclo && (
                            <span className="text-[11px] text-emerald-800">
                              <strong>{infoBolsa.statusCiclo}</strong>
                            </span>
                          )}
                        </div>
                        {infoBolsa.nis && (
                          <span className="font-mono font-bold bg-white px-2 py-0.5 rounded border border-emerald-200 text-[11px]">
                            NIS: {infoBolsa.nis}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Botões Rápidos para Emitir Declaração deste Aluno */}
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      {onAbrirDeclaracaoAluno && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium text-slate-400 mr-0.5">
                            Emitir:
                          </span>
                          <button
                            onClick={() =>
                              onAbrirDeclaracaoAluno('matricula', {
                                nome: aluno.nome,
                                ra: aluno.ra,
                                dataNascimento: aluno.dataNascimento,
                                turma: nomeTurmaExibicao
                              })
                            }
                            className="px-2 py-1 rounded-md bg-slate-100 hover:bg-amber-50 hover:text-amber-900 border border-slate-200 text-slate-700 text-[11px] font-semibold transition"
                          >
                            Matrícula
                          </button>

                          <button
                            onClick={() =>
                              onAbrirDeclaracaoAluno('transferencia', {
                                nome: aluno.nome,
                                ra: aluno.ra,
                                dataNascimento: aluno.dataNascimento,
                                turma: nomeTurmaExibicao
                              })
                            }
                            className="px-2 py-1 rounded-md bg-slate-100 hover:bg-amber-50 hover:text-amber-900 border border-slate-200 text-slate-700 text-[11px] font-semibold transition"
                          >
                            Transferência
                          </button>

                          <button
                            onClick={() =>
                              onAbrirDeclaracaoAluno('conclusao', {
                                nome: aluno.nome,
                                ra: aluno.ra,
                                dataNascimento: aluno.dataNascimento,
                                turma: nomeTurmaExibicao
                              })
                            }
                            className="px-2 py-1 rounded-md bg-slate-100 hover:bg-amber-50 hover:text-amber-900 border border-slate-200 text-slate-700 text-[11px] font-semibold transition"
                          >
                            Conclusão
                          </button>

                          <button
                            onClick={() =>
                              onAbrirDeclaracaoAluno('faltas', {
                                nome: aluno.nome,
                                ra: aluno.ra,
                                dataNascimento: aluno.dataNascimento,
                                turma: nomeTurmaExibicao
                              })
                            }
                            className="px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-[11px] font-semibold transition"
                          >
                            Frequência CRAS
                          </button>
                        </div>
                      )}

                      {turma.planilhaUrl && (
                        <a
                          href={turma.planilhaUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          Planilha
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          SUB-ABA 3: TURMAS & PLANILHAS DE LISTA PILOTO NO DRIVE
      ==================================================================== */}
      {currentSubTab === 'turmas' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Turmas Carregadas ({turmasPiloto.length})
              </h2>
              <button
                onClick={() => setSubTab('procurarAluno')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold"
              >
                <UserSearch className="w-3.5 h-3.5" />
                Buscar Aluno
              </button>
            </div>

            {turmasPiloto.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Nenhuma planilha carregada. Conecte a pasta do Drive em Conferência ou Configurações.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                {turmasPiloto.map((t) => {
                  const nomeTurmaPlanilha = obterNomeTurmaDaPlanilha(t.planilhaNome);
                  const selecionada = turmaAtivaDetalhe?.idUnico === t.idUnico;
                  return (
                    <button
                      key={t.idUnico}
                      onClick={() => setTurmaSelecionadaConsulta(t.idUnico)}
                      className={`p-2.5 rounded-lg border text-left transition ${
                        selecionada
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 hover:bg-indigo-50/60 border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="font-bold text-xs truncate" title={t.planilhaNome}>
                        {nomeTurmaPlanilha}
                      </div>
                      <div
                        className={`text-[11px] mt-0.5 ${
                          selecionada ? 'text-indigo-100' : 'text-slate-500'
                        }`}
                      >
                        {t.totalAtivos} ativos • {t.totalAlunos} total
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {turmaAtivaDetalhe && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {obterNomeTurmaDaPlanilha(turmaAtivaDetalhe.planilhaNome)}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {turmaAtivaDetalhe.professora ? `Profª ${turmaAtivaDetalhe.professora} • ` : ''}
                    {turmaAtivaDetalhe.totalAtivos} ativos de {turmaAtivaDetalhe.totalAlunos}{' '}
                    registros
                  </p>
                </div>
                {turmaAtivaDetalhe.planilhaUrl && (
                  <a
                    href={turmaAtivaDetalhe.planilhaUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Abrir Planilha
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 w-16">RM</th>
                      <th className="py-2.5 px-2 w-12 text-center">N°</th>
                      <th className="py-2.5 px-3">Nome do Aluno</th>
                      <th className="py-2.5 px-2 text-center">SIT.</th>
                      <th className="py-2.5 px-2 text-center">DATA MOV.</th>
                      <th className="py-2.5 px-2 text-center">NASC.</th>
                      <th className="py-2.5 px-3">RA</th>
                      <th className="py-2.5 px-2 text-center">IM (Direito Imagem)</th>
                      <th className="py-2.5 px-3">OBSERVAÇÕES</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {turmaAtivaDetalhe.alunos.map((al) => {
                      const infoIm = traduzirDireitoImagem(al.direitoImagem);
                      return (
                        <tr
                          key={`${al.linhaPlanilha}-${al.nr}`}
                          className={
                            al.situacaoNormalizada !== 'ATIVO' ? 'bg-amber-50/70 text-slate-700' : ''
                          }
                        >
                          <td className="py-2 px-3 font-medium">{al.rm || '—'}</td>
                          <td className="py-2 px-2 text-center font-bold">{al.nr}</td>
                          <td className="py-2 px-3 font-semibold text-slate-900">{al.nome}</td>
                          <td className="py-2 px-2 text-center font-bold text-amber-900">
                            {al.situacao || ''}
                          </td>
                          <td className="py-2 px-2 text-center">{al.dataMovimentacao || ''}</td>
                          <td className="py-2 px-2 text-center">{al.dataNascimento || ''}</td>
                          <td className="py-2 px-3 font-mono">{al.ra || ''}</td>
                          <td className="py-2 px-2 text-center">
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-bold ${infoIm.corClasse}`}
                              title={infoIm.rotulo}
                            >
                              {al.direitoImagem || 'Em branco'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-600">{al.observacoes || ''}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          SUB-ABA 3.5: QE - QUADRO ESCOLAR
      ==================================================================== */}
      {currentSubTab === 'quadroEscolar' && (
        <QuadroEscolarView
          turmasPiloto={turmasPiloto}
          escolaNome={escolaNome}
          anoReferencia={anoReferencia}
          carregandoPiloto={carregandoPiloto}
          onSincronizarDrive={() => carregarListasPilotoDoDrive(false, { blocking: true })}
          onSelecionarTurmaParaConsultar={(idUnico) => {
            setTurmaSelecionadaConsulta(idUnico);
            setSubTab('turmas');
          }}
        />
      )}

      {/* ====================================================================
          SUB-ABA 4: PASTA DO DRIVE, PERUAS ESCOLARES & CONFIGURAÇÕES
      ==================================================================== */}
      {currentSubTab === 'config' && (
        <div className="max-w-4xl space-y-4">
          {/* Card 1: Pasta do Drive */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              Pasta das Listas Piloto (Google Drive)
            </h2>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Link ou ID da Pasta
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={pastaInput}
                  onChange={(e) => setPastaInput(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-indigo-600 outline-none"
                />
                <button
                  onClick={() => carregarListasPilotoDoDrive(true)}
                  disabled={carregandoPiloto}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs disabled:opacity-50"
                >
                  {carregandoPiloto ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Salvar Pasta
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-1">
              <div className="text-xs font-semibold text-slate-700">
                Matrícula Suplementar (MS) opcional na aplicação
              </div>
              <p className="text-xs text-slate-500">
                Ao aplicar alterações de uma sala ou de um aluno específico, o sistema pergunta se
                deseja <strong>Aplicar somente as correções</strong> ou{' '}
                <strong>Aplicar com matrícula suplementar</strong> (com data editável
                pré-preenchida com hoje), preservando sempre RM, direito de imagem e observações.
              </p>
            </div>
          </div>

          {/* Card 2: Peruas Escolares e Marcadores */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bus className="w-4 h-4 text-amber-600" />
                Peruas Escolares e Marcadores de Observação
              </h2>

              <button
                type="button"
                onClick={handleRestaurarTagsPadrao}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Padrão
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {tagsObsConfig.map((tag) => (
                <div
                  key={tag.id}
                  className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded border text-xs font-bold ${tag.corClasse}`}
                      >
                        {tag.sigla}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-slate-400">
                        {tag.categoria}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">{tag.rotulo}</div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoverTag(tag.id)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    title="Remover marcador"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="p-3.5 rounded-lg bg-indigo-50/50 border border-indigo-200 space-y-2.5">
              <h3 className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-indigo-600" />
                Novo Marcador
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sigla (OBS) *</label>
                  <input
                    type="text"
                    value={novaTagSigla}
                    onChange={(e) => setNovaTagSigla(e.target.value)}
                    placeholder="Ex: TIO JOÃO"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold uppercase"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Categoria</label>
                  <select
                    value={novaTagCategoria}
                    onChange={(e) => setNovaTagCategoria(e.target.value as any)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
                  >
                    <option value="PERUA">Perua Escolar</option>
                    <option value="TRANSPORTE">Transporte</option>
                    <option value="SAIDA">Saída</option>
                    <option value="OUTRO">Outro</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Rótulo</label>
                  <input
                    type="text"
                    value={novaTagRotulo}
                    onChange={(e) => setNovaTagRotulo(e.target.value)}
                    placeholder="Ex: Perua Tio João"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={handleAdicionarNovaTag}
                    className="w-full px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {avisosPiloto.length > 0 && (
        <div className="bg-slate-100 border border-slate-200 rounded-xl p-3 text-xs text-slate-600 space-y-1">
          {avisosPiloto.map((av, idx) => (
            <div key={idx}>• {av}</div>
          ))}
        </div>
      )}

      {/* Modal de Escolha: Somente Correções vs Com Matrícula Suplementar */}
      {modalAplicacaoMs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 bg-slate-50/70">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {modalAplicacaoMs.titulo}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">{modalAplicacaoMs.subtitulo}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalAplicacaoMs(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition ${
                  modalAplicacaoMs.modo === 'SOMENTE_CORRECOES'
                    ? 'border-indigo-600 bg-indigo-50/60'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="modoAplicacaoMs"
                  checked={modalAplicacaoMs.modo === 'SOMENTE_CORRECOES'}
                  onChange={() =>
                    setModalAplicacaoMs((prev) =>
                      prev ? { ...prev, modo: 'SOMENTE_CORRECOES' } : null
                    )
                  }
                  className="mt-1 w-4 h-4 text-indigo-600"
                />
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-slate-900">
                    Aplicar somente as correções
                  </div>
                  <p className="text-xs text-slate-600">
                    Atualiza nome, número, RA, nascimento, movimentações e dados divergentes{' '}
                    <strong>sem incluir matrícula suplementar (MS)</strong> nem alterar sua data.
                    RM, direito de imagem e observações são sempre preservados.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition ${
                  modalAplicacaoMs.modo === 'COM_MATRICULA_SUPLEMENTAR'
                    ? 'border-emerald-600 bg-emerald-50/60'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="modoAplicacaoMs"
                  checked={modalAplicacaoMs.modo === 'COM_MATRICULA_SUPLEMENTAR'}
                  onChange={() =>
                    setModalAplicacaoMs((prev) =>
                      prev ? { ...prev, modo: 'COM_MATRICULA_SUPLEMENTAR' } : null
                    )
                  }
                  className="mt-1 w-4 h-4 text-emerald-600"
                />
                <div className="flex-1 space-y-2">
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-slate-900">
                      Aplicar com matrícula suplementar
                    </div>
                    <p className="text-xs text-slate-600">
                      {modalAplicacaoMs.escopo === 'ALUNO' ? (
                        <>
                          Grava a data informada em <strong>Data Mov.</strong> e registra{' '}
                          <strong>MS: DD/MM</strong> nas observações deste aluno ativo (
                          {modalAplicacaoMs.qtdAtivosElegiveisMs} elegível), preservando RM, direito
                          de imagem e demais observações.
                        </>
                      ) : (
                        <>
                          Grava a data informada em <strong>Data Mov.</strong> e registra{' '}
                          <strong>MS: DD/MM</strong> nas observações dos alunos novos ativos (
                          {modalAplicacaoMs.qtdAtivosElegiveisMs} aluno(s) novo(s) ativo(s)),
                          preservando RM, direito de imagem e observações dos demais alunos.
                        </>
                      )}
                    </p>
                  </div>

                  {modalAplicacaoMs.modo === 'COM_MATRICULA_SUPLEMENTAR' && (
                    <div className="pt-1 flex items-center gap-2">
                      <span className="text-xs font-bold text-emerald-900">
                        Data da matrícula suplementar:
                      </span>
                      <input
                        type="text"
                        value={modalAplicacaoMs.dataMs}
                        onChange={(e) =>
                          setModalAplicacaoMs((prev) =>
                            prev ? { ...prev, dataMs: e.target.value } : null
                          )
                        }
                        placeholder="DD/MM"
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-emerald-400 bg-white text-xs font-bold text-center text-slate-900 focus:border-emerald-600 outline-none"
                      />
                    </div>
                  )}
                </div>
              </label>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalAplicacaoMs(null)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarModalAplicacaoMs}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Confirmar e Aplicar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
