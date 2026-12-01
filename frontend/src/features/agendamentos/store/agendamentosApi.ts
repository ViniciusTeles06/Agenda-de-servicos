/**
 * Conversa com a API real do back-end (/api/agendamentos, /api/clientes, /api/profissionais, /api/servicos).
 * Converte os formatos do back para os tipos usados nas telas de Agendamentos e Calendario.
 */
import { montarQuery, requisicao } from '../../../lib/api'
import type { Pagina } from '../../../lib/api'
import type { Agendamento, Catalogos, Cliente, DadosAgendamento, Profissional, Servico, StatusAgendamento } from '../types'

type StatusDaApi = 'AGENDADO' | 'CONFIRMADO' | 'CONCLUIDO' | 'CANCELADO'

interface AgendamentoDaApi {
  id: number
  clienteId: number
  profissionalId: number
  servicoId: number
  /** Ex.: 2026-12-01T09:00:00 (horario local) */
  inicio: string
  fim: string
  status: StatusDaApi
}

interface ServicoDaApi {
  id: number
  nome: string
  duracaoMinutos: number
  ativo: boolean
}

interface ProfissionalDaApi {
  id: number
  nome: string
  ativo: boolean
  servicos: { id: number }[]
}

interface ClienteDaApi {
  id: number
  nome: string
  email: string
}

interface DisponibilidadeDaApi {
  /** 1 = segunda ... 7 = domingo */
  diaSemana: number
  horaInicio: string
  horaFim: string
}

const STATUS_DA_API: Record<StatusDaApi, StatusAgendamento> = {
  AGENDADO: 'aguardando',
  CONFIRMADO: 'confirmado',
  CONCLUIDO: 'confirmado',
  CANCELADO: 'cancelado',
}

function minutos(texto: string) {
  return texto.slice(11, 16) || texto.slice(0, 5)
}

function paraAgendamento(a: AgendamentoDaApi): Agendamento {
  const inicio = new Date(a.inicio)
  const fim = new Date(a.fim)
  return {
    id: String(a.id),
    clienteId: String(a.clienteId),
    profissionalId: String(a.profissionalId),
    servicoId: String(a.servicoId),
    data: a.inicio.slice(0, 10),
    hora: minutos(a.inicio),
    duracaoMin: Math.max(1, Math.round((fim.getTime() - inicio.getTime()) / 60000)),
    status: STATUS_DA_API[a.status],
  }
}

/** O back pagina no maximo 100 por vez: busca todas as paginas. */
async function buscarTodasAsPaginas<T>(caminho: string, parametros: Record<string, string | number | undefined>) {
  const itens: T[] = []
  for (let pagina = 0; pagina < 50; pagina += 1) {
    const resposta = await requisicao<Pagina<T>>(`${caminho}${montarQuery({ ...parametros, page: pagina, size: 100 })}`)
    itens.push(...resposta.content)
    if (pagina + 1 >= resposta.totalPages) break
  }
  return itens
}

/** Converte as janelas de atendimento do back (1..7) no expediente usado na tela (dias 0..6 do JS). */
function expedienteDe(lista: DisponibilidadeDaApi[]): Profissional['expediente'] {
  if (lista.length === 0) return { inicio: '00:00', fim: '00:00', diasSemana: [] }
  const inicios = lista.map((d) => d.horaInicio.slice(0, 5)).sort()
  const fins = lista.map((d) => d.horaFim.slice(0, 5)).sort()
  const dias = Array.from(new Set(lista.map((d) => d.diaSemana % 7)))
  return { inicio: inicios[0] ?? '00:00', fim: fins[fins.length - 1] ?? '00:00', diasSemana: dias }
}

export async function carregarDaApi(): Promise<{ catalogos: Catalogos; agendamentos: Agendamento[] }> {
  const [servicosApi, profissionaisApi, clientesApi, agendamentosApi] = await Promise.all([
    requisicao<ServicoDaApi[]>('/api/servicos'),
    requisicao<ProfissionalDaApi[]>('/api/profissionais'),
    buscarTodasAsPaginas<ClienteDaApi>('/api/clientes', { sort: 'nome,asc' }),
    buscarTodasAsPaginas<AgendamentoDaApi>('/api/agendamentos', { sort: 'inicio,desc' }),
  ])

  const disponibilidades = await Promise.all(
    profissionaisApi.map((p) => requisicao<DisponibilidadeDaApi[]>(`/api/profissionais/${p.id}/disponibilidades`)),
  )

  const servicos: Servico[] = servicosApi.map((s) => ({ id: String(s.id), nome: s.nome, duracaoMin: s.duracaoMinutos }))
  const clientes: Cliente[] = clientesApi.map((c) => ({ id: String(c.id), nome: c.nome, email: c.email }))
  const profissionais: Profissional[] = profissionaisApi.map((p, i) => ({
    id: String(p.id),
    nome: p.nome,
    servicosIds: p.servicos.map((s) => String(s.id)),
    expediente: expedienteDe(disponibilidades[i] ?? []),
  }))

  return { catalogos: { clientes, profissionais, servicos }, agendamentos: agendamentosApi.map(paraAgendamento) }
}

function corpo(dados: DadosAgendamento) {
  return JSON.stringify({
    clienteId: Number(dados.clienteId),
    profissionalId: Number(dados.profissionalId),
    servicoId: Number(dados.servicoId),
    inicio: `${dados.data}T${dados.hora}:00`,
  })
}

export async function criarNaApi(dados: DadosAgendamento) {
  return paraAgendamento(await requisicao<AgendamentoDaApi>('/api/agendamentos', { method: 'POST', body: corpo(dados) }))
}

export async function atualizarNaApi(id: string, dados: DadosAgendamento) {
  return paraAgendamento(await requisicao<AgendamentoDaApi>(`/api/agendamentos/${id}`, { method: 'PUT', body: corpo(dados) }))
}

export async function mudarStatusNaApi(id: string, acao: 'confirmar' | 'cancelar') {
  return paraAgendamento(await requisicao<AgendamentoDaApi>(`/api/agendamentos/${id}/${acao}`, { method: 'PATCH' }))
}
