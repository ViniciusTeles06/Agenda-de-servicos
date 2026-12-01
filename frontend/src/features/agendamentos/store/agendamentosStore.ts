/**
 * Armazenamento em memória dos agendamentos, compartilhado por Agendamentos e Calendário.
 *
 * - Vive no módulo (não em um Provider): assim as duas telas enxergam os mesmos dados mesmo sem
 *   nenhuma alteração em App.tsx/rotas e mesmo trocando de página durante a sessão.
 * - Os dados NÃO são persistidos (nenhum armazenamento do navegador, banco de dados ou rede):
 *   recarregar a página volta aos dados demonstrativos.
 * - Com a API ligada (VITE_API_MODULOS com "agendamentos"), os dados vêm do back-end e cada ação é
 *   validada na tela e depois gravada na API. Se a API recusar (ex.: conflito de horário), a mudança
 *   é desfeita e a mensagem da API aparece em um aviso.
 */
import { ApiError, apiAtiva } from '../../../lib/api';
import { catalogosDemo, criarAgendamentosDemo } from '../dados/dadosDemo';
import { registrarAtividade } from '../../atividades/atividadesApi';
import { atualizarNaApi, carregarDaApi, criarNaApi, mudarStatusNaApi } from './agendamentosApi';
import type {
  Agendamento,
  AgendamentoDetalhado,
  Catalogos,
  DadosAgendamento,
  ErrosAgendamento,
  ResultadoOperacao,
  StatusAgendamento,
} from '../types';
import { horaParaMin, minParaHora } from '../utils/datas';
import { montarIndiceBusca } from '../utils/filtros';
import { validarAgendamento } from '../utils/regras';

export interface EstadoAgendamentos {
  readonly agendamentos: readonly Agendamento[];
  readonly detalhados: readonly AgendamentoDetalhado[];
  readonly proximoNumero: number;
  readonly catalogos: Catalogos;
}

export interface ResultadoLote {
  alterados: number;
  /** Já estavam no status pedido. */
  ignorados: number;
  /** Não puderam mudar (ex.: horário ocupado ao reabrir). */
  falhas: number;
}

const usarApi = apiAtiva('agendamentos');

let catalogos: Catalogos = usarApi ? { clientes: [], profissionais: [], servicos: [] } : catalogosDemo;
let clientesPorId = new Map(catalogos.clientes.map((c) => [c.id, c] as const));
let profissionaisPorId = new Map(catalogos.profissionais.map((p) => [p.id, p] as const));
let servicosPorId = new Map(catalogos.servicos.map((s) => [s.id, s] as const));

function trocarCatalogos(novos: Catalogos): void {
  catalogos = novos;
  clientesPorId = new Map(novos.clientes.map((c) => [c.id, c] as const));
  profissionaisPorId = new Map(novos.profissionais.map((p) => [p.id, p] as const));
  servicosPorId = new Map(novos.servicos.map((s) => [s.id, s] as const));
}

function detalhar(ag: Agendamento): AgendamentoDetalhado | null {
  const cliente = clientesPorId.get(ag.clienteId);
  const profissional = profissionaisPorId.get(ag.profissionalId);
  const servico = servicosPorId.get(ag.servicoId);
  if (!cliente || !profissional || !servico) return null;
  const inicioMin = horaParaMin(ag.hora);
  const fimMin = inicioMin + ag.duracaoMin;
  return {
    ...ag,
    cliente,
    profissional,
    servico,
    inicioMin,
    fimMin,
    horaFim: minParaHora(fimMin),
    chave: `${ag.data}T${ag.hora}`,
    indiceBusca: montarIndiceBusca({
      clienteNome: cliente.nome,
      clienteEmail: cliente.email,
      servicoNome: servico.nome,
      profissionalNome: profissional.nome,
      data: ag.data,
      hora: ag.hora,
    }),
  };
}

function montarEstado(agendamentos: readonly Agendamento[], proximoNumero: number): EstadoAgendamentos {
  const detalhados: AgendamentoDetalhado[] = [];
  for (const ag of agendamentos) {
    const d = detalhar(ag);
    if (d) detalhados.push(d);
  }
  return { agendamentos, detalhados, proximoNumero, catalogos };
}

const iniciais = usarApi ? [] : criarAgendamentosDemo();
let estado: EstadoAgendamentos = montarEstado(iniciais, iniciais.length + 1);
const ouvintes = new Set<() => void>();
const ouvintesDeFalha = new Set<(mensagem: string) => void>();

function publicar(proximo: EstadoAgendamentos): void {
  estado = proximo;
  ouvintes.forEach((avisar) => avisar());
}

function avisarFalha(erro: unknown): void {
  const mensagem = erro instanceof ApiError ? erro.message : 'Não foi possível falar com a API. Tente de novo.';
  ouvintesDeFalha.forEach((avisar) => avisar(mensagem));
}

/** Troca um agendamento da lista (ou remove, se substituto for null) e republica. */
function trocar(id: string, substituto: Agendamento | null): void {
  const lista = substituto
    ? estado.agendamentos.map((a) => (a.id === id ? substituto : a))
    : estado.agendamentos.filter((a) => a.id !== id);
  publicar(montarEstado(lista, estado.proximoNumero));
}

let carregamento: Promise<void> | null = null;

/** Busca clientes, profissionais, serviços e agendamentos na API (uma vez, ou de novo ao recarregar). */
function carregar(): Promise<void> {
  carregamento = carregarDaApi()
    .then(({ catalogos: novos, agendamentos }) => {
      trocarCatalogos(novos);
      publicar(montarEstado(agendamentos, estado.proximoNumero));
    })
    .catch((erro: unknown) => {
      carregamento = null;
      avisarFalha(erro);
    });
  return carregamento;
}

/** Grava na API depois da validação da tela. Se a API recusar, desfaz a mudança local e avisa. */
function sincronizar(chamada: Promise<Agendamento>, idLocal: string, anterior: Agendamento | null, atividade: string): void {
  chamada
    .then((salvo) => {
      trocar(idLocal, salvo);
      registrarAtividade('agendamento', atividade);
    })
    .catch((erro: unknown) => {
      trocar(idLocal, anterior);
      avisarFalha(erro);
    });
}

/** Reabrir um cancelado exige que o horário ainda esteja livre. */
function errosAoReabrir(atual: Agendamento, lista: readonly Agendamento[], agora: Date): ErrosAgendamento {
  return validarAgendamento(atual, {
    agendamentos: lista,
    catalogos,
    agora,
    original: atual,
  });
}

function mensagemReabrir(erros: ErrosAgendamento): string {
  return `Não foi possível reabrir: ${erros.hora ?? erros.data ?? erros.servicoId ?? 'o horário não está mais disponível'}`;
}

export const agendamentosStore = {
  obterEstado(): EstadoAgendamentos {
    return estado;
  },

  assinar(ouvinte: () => void): () => void {
    if (usarApi && !carregamento) void carregar();
    ouvintes.add(ouvinte);
    return () => {
      ouvintes.delete(ouvinte);
    };
  },

  /** Avisos de erro vindos da API (a tela mostra como toast). */
  aoFalhar(ouvinte: (mensagem: string) => void): () => void {
    ouvintesDeFalha.add(ouvinte);
    return () => {
      ouvintesDeFalha.delete(ouvinte);
    };
  },

  /** Busca tudo de novo na API. */
  recarregar(): Promise<void> {
    return usarApi ? carregar() : Promise.resolve();
  },

  /** Cria um agendamento (nasce como "aguardando"). Revalida tudo antes de gravar. */
  criar(dados: DadosAgendamento, agora: Date = new Date()): ResultadoOperacao<Agendamento> {
    const erros = validarAgendamento(dados, { agendamentos: estado.agendamentos, catalogos, agora });
    if (Object.keys(erros).length > 0) return { ok: false, erros };
    const servico = servicosPorId.get(dados.servicoId);
    if (!servico) return { ok: false, erros: { servicoId: 'Serviço não encontrado. Selecione outro.' } };

    const novo: Agendamento = {
      id: `ag-${String(estado.proximoNumero).padStart(3, '0')}`,
      clienteId: dados.clienteId,
      profissionalId: dados.profissionalId,
      servicoId: dados.servicoId,
      data: dados.data,
      hora: dados.hora,
      duracaoMin: servico.duracaoMin,
      status: 'aguardando',
    };
    publicar(montarEstado(estado.agendamentos.concat(novo), estado.proximoNumero + 1));
    if (usarApi) sincronizar(criarNaApi(dados), novo.id, null, `Novo agendamento de ${clientesPorId.get(dados.clienteId)?.nome ?? 'cliente'}`);
    return { ok: true, dados: novo };
  },

  /** Edita cliente, profissional, serviço, data e horário (o status é preservado). */
  atualizar(id: string, dados: DadosAgendamento, agora: Date = new Date()): ResultadoOperacao<Agendamento> {
    const original = estado.agendamentos.find((a) => a.id === id);
    if (!original) return { ok: false, erros: { geral: 'Agendamento não encontrado.' } };
    const erros = validarAgendamento(dados, { agendamentos: estado.agendamentos, catalogos, agora, original });
    if (Object.keys(erros).length > 0) return { ok: false, erros };
    const servico = servicosPorId.get(dados.servicoId);
    if (!servico) return { ok: false, erros: { servicoId: 'Serviço não encontrado. Selecione outro.' } };

    const atualizado: Agendamento = {
      ...original,
      clienteId: dados.clienteId,
      profissionalId: dados.profissionalId,
      servicoId: dados.servicoId,
      data: dados.data,
      hora: dados.hora,
      duracaoMin: servico.duracaoMin,
    };
    publicar(montarEstado(estado.agendamentos.map((a) => (a.id === id ? atualizado : a)), estado.proximoNumero));
    if (usarApi) sincronizar(atualizarNaApi(id, dados), id, original, `Agendamento de ${clientesPorId.get(dados.clienteId)?.nome ?? 'cliente'} atualizado`);
    return { ok: true, dados: atualizado };
  },

  alterarStatus(id: string, status: StatusAgendamento, agora: Date = new Date()): ResultadoOperacao<Agendamento> {
    const atual = estado.agendamentos.find((a) => a.id === id);
    if (!atual) return { ok: false, erros: { geral: 'Agendamento não encontrado.' } };
    if (atual.status === status) return { ok: true, dados: atual };
    if (usarApi && status === 'aguardando') {
      return { ok: false, erros: { geral: 'A API não permite reabrir um agendamento cancelado. Crie um novo agendamento.' } };
    }
    if (atual.status === 'cancelado') {
      const erros = errosAoReabrir(atual, estado.agendamentos, agora);
      if (Object.keys(erros).length > 0) return { ok: false, erros: { geral: mensagemReabrir(erros) } };
    }
    const atualizado: Agendamento = { ...atual, status };
    publicar(montarEstado(estado.agendamentos.map((a) => (a.id === id ? atualizado : a)), estado.proximoNumero));
    if (usarApi) {
      const nome = clientesPorId.get(atual.clienteId)?.nome ?? 'cliente';
      sincronizar(mudarStatusNaApi(id, status === 'cancelado' ? 'cancelar' : 'confirmar'), id, atual, `Agendamento de ${nome} ${status === 'cancelado' ? 'cancelado' : 'confirmado'}`);
    }
    return { ok: true, dados: atualizado };
  },

  alterarStatusEmLote(ids: readonly string[], status: StatusAgendamento, agora: Date = new Date()): ResultadoLote {
    if (usarApi) {
      const resultado: ResultadoLote = { alterados: 0, ignorados: 0, falhas: 0 };
      for (const id of Array.from(new Set(ids))) {
        const atual = estado.agendamentos.find((a) => a.id === id);
        if (atual?.status === status) {
          resultado.ignorados += 1;
          continue;
        }
        const r = agendamentosStore.alterarStatus(id, status, agora);
        if (r.ok) resultado.alterados += 1;
        else resultado.falhas += 1;
      }
      return resultado;
    }
    let lista = estado.agendamentos.slice();
    const resultado: ResultadoLote = { alterados: 0, ignorados: 0, falhas: 0 };
    for (const id of Array.from(new Set(ids))) {
      const indice = lista.findIndex((a) => a.id === id);
      const atual = indice >= 0 ? lista[indice] : undefined;
      if (!atual) {
        resultado.falhas += 1;
        continue;
      }
      if (atual.status === status) {
        resultado.ignorados += 1;
        continue;
      }
      if (atual.status === 'cancelado' && Object.keys(errosAoReabrir(atual, lista, agora)).length > 0) {
        resultado.falhas += 1;
        continue;
      }
      lista = lista.map((a, i) => (i === indice ? { ...a, status } : a));
      resultado.alterados += 1;
    }
    if (resultado.alterados > 0) publicar(montarEstado(lista, estado.proximoNumero));
    return resultado;
  },
};