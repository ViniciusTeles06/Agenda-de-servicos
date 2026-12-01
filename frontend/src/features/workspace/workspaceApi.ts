import { apiAtiva, esperar, lerArmazenado, montarQuery, requisicao } from '../../lib/api'
import type { Pagina } from '../../lib/api'
import { paraDataIso, somarDias } from '../../lib/datas'
import { CHAVE_PROFISSIONAIS, nomesDosServicos, servicosAtivos } from '../servicos/servicosApi'
import type { ContagemStatus, ProximoAtendimento, ResumoWorkspace, StatusAgendamento } from './types'

const clientes = [
  'Mariana Alves',
  'Pedro Henrique',
  'Juliana Costa',
  'Rafael Torres',
  'Beatriz Lopes',
  'Lucas Ferreira',
  'Camila Rocha',
  'Thiago Nunes',
  'Larissa Melo',
  'Gustavo Pires',
]

function sorteio(semente: string) {
  let estado = 0
  for (const letra of semente) estado = (estado * 31 + letra.charCodeAt(0)) >>> 0

  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0
    let t = estado
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function inteiro(aleatorio: () => number, minimo: number, maximo: number) {
  return minimo + Math.floor(aleatorio() * (maximo - minimo + 1))
}

function totalDoDia(data: Date) {
  const aleatorio = sorteio(paraDataIso(data))
  const diaSemana = data.getDay()
  if (diaSemana === 0) return 0
  if (diaSemana === 6) return inteiro(aleatorio, 4, 8)
  return inteiro(aleatorio, 7, 15)
}

function contagem(data: Date): ContagemStatus {
  const total = totalDoDia(data)
  const aleatorio = sorteio(`status-${paraDataIso(data)}`)
  const cancelados = Math.min(total, inteiro(aleatorio, 0, 2))
  const aguardando = Math.min(total - cancelados, inteiro(aleatorio, 1, 3))
  return { total, confirmados: total - cancelados - aguardando, aguardando, cancelados }
}

function inicioDaSemana(data: Date) {
  const diaSemana = data.getDay() === 0 ? 7 : data.getDay()
  return somarDias(data, 1 - diaSemana)
}

function gerarProximos(agora: Date): ProximoAtendimento[] {
  const ativos = new Set(servicosAtivos().map((servico) => servico.id))
  const profissionais = lerArmazenado<{ nome: string; ativo: boolean; servicoIds: number[] }[]>(CHAVE_PROFISSIONAIS, [])
    .filter((item) => item.ativo)
    .map((item) => ({
      nome: item.nome,
      servicos: nomesDosServicos(item.servicoIds).filter((servico) => ativos.has(servico.id)),
    }))
    .filter((item) => item.servicos.length > 0)

  if (profissionais.length === 0) return []

  const aleatorio = sorteio(`proximos-${paraDataIso(agora)}`)
  const inicio = new Date(agora)
  inicio.setSeconds(0, 0)
  inicio.setMinutes(inicio.getMinutes() < 30 ? 30 : 60)

  if (inicio.getHours() >= 18 || inicio.getHours() < 8) {
    if (inicio.getHours() >= 18) inicio.setDate(inicio.getDate() + 1)
    inicio.setHours(8, 0, 0, 0)
  }

  const lista: ProximoAtendimento[] = []
  const atual = new Date(inicio)

  for (let indice = 0; indice < 5; indice += 1) {
    const profissional = profissionais[inteiro(aleatorio, 0, profissionais.length - 1)]
    const servico = profissional.servicos[inteiro(aleatorio, 0, profissional.servicos.length - 1)]
    const status: StatusAgendamento = aleatorio() < 0.75 ? 'confirmado' : 'aguardando'

    lista.push({
      id: indice + 1,
      inicio: atual.toISOString(),
      duracaoMinutos: [30, 45, 60][inteiro(aleatorio, 0, 2)],
      clienteNome: clientes[inteiro(aleatorio, 0, clientes.length - 1)],
      servicoNome: servico.nome,
      profissionalNome: profissional.nome,
      status,
    })

    atual.setMinutes(atual.getMinutes() + [30, 30, 60, 90][inteiro(aleatorio, 0, 3)])
  }

  return lista
}

// ---------------- Resumo calculado com os agendamentos reais da API ----------------

interface AgendamentoDaApi {
  id: number
  clienteNome: string
  profissionalNome: string
  servicoId: number
  servicoNome: string
  inicio: string
  fim: string
  status: 'AGENDADO' | 'CONFIRMADO' | 'CONCLUIDO' | 'CANCELADO'
}

const STATUS: Record<AgendamentoDaApi['status'], StatusAgendamento> = {
  AGENDADO: 'aguardando',
  CONFIRMADO: 'confirmado',
  CONCLUIDO: 'confirmado',
  CANCELADO: 'cancelado',
}

function contar(lista: AgendamentoDaApi[]): ContagemStatus {
  const status = lista.map((a) => STATUS[a.status])
  return {
    total: lista.length,
    confirmados: status.filter((s) => s === 'confirmado').length,
    aguardando: status.filter((s) => s === 'aguardando').length,
    cancelados: status.filter((s) => s === 'cancelado').length,
  }
}

async function resumoDaApi(data: string): Promise<ResumoWorkspace> {
  const todos: AgendamentoDaApi[] = []
  for (let pagina = 0; pagina < 50; pagina += 1) {
    const resposta = await requisicao<Pagina<AgendamentoDaApi>>(`/api/agendamentos${montarQuery({ page: pagina, size: 100, sort: 'inicio,asc' })}`)
    todos.push(...resposta.content)
    if (pagina + 1 >= resposta.totalPages) break
  }

  const doDia = (dia: string) => todos.filter((a) => a.inicio.slice(0, 10) === dia)
  const hoje = new Date(`${data}T12:00:00`)
  const segunda = inicioDaSemana(hoje)

  const porServico = new Map<number, { id: number; nome: string; total: number }>()
  for (const a of todos) {
    if (a.status === 'CANCELADO') continue
    const atual = porServico.get(a.servicoId) ?? { id: a.servicoId, nome: a.servicoNome, total: 0 }
    porServico.set(a.servicoId, { ...atual, total: atual.total + 1 })
  }

  const agora = Date.now()
  const proximos: ProximoAtendimento[] = todos
    .filter((a) => a.status !== 'CANCELADO' && a.status !== 'CONCLUIDO' && new Date(a.fim).getTime() >= agora)
    .slice(0, 5)
    .map((a) => ({
      id: a.id,
      inicio: new Date(a.inicio).toISOString(),
      duracaoMinutos: Math.round((new Date(a.fim).getTime() - new Date(a.inicio).getTime()) / 60000),
      clienteNome: a.clienteNome,
      servicoNome: a.servicoNome,
      profissionalNome: a.profissionalNome,
      status: STATUS[a.status],
    }))

  return {
    hoje: contar(doDia(data)),
    ontem: contar(doDia(paraDataIso(somarDias(hoje, -1)))),
    semana: Array.from({ length: 7 }, (_, indice) => {
      const dia = paraDataIso(somarDias(segunda, indice))
      return { data: dia, total: doDia(dia).filter((a) => a.status !== 'CANCELADO').length }
    }),
    servicosMaisAgendados: [...porServico.values()].sort((a, b) => b.total - a.total).slice(0, 5),
    proximos,
  }
}

export async function buscarResumo(data: string): Promise<ResumoWorkspace> {
  if (apiAtiva('relatorios')) {
    return requisicao(`/api/relatorios/resumo${montarQuery({ data })}`)
  }
  if (apiAtiva('agendamentos')) return resumoDaApi(data)

  await esperar(450)
  const agora = new Date()
  const hoje = new Date(`${data}T12:00:00`)
  const segunda = inicioDaSemana(hoje)
  const aleatorio = sorteio(`servicos-${data}`)

  const servicosMaisAgendados = servicosAtivos()
    .map((servico) => ({ ...servico, total: inteiro(aleatorio, 2, 26) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)

  return {
    hoje: contagem(hoje),
    ontem: contagem(somarDias(hoje, -1)),
    semana: Array.from({ length: 7 }, (_, indice) => {
      const dia = somarDias(segunda, indice)
      return { data: paraDataIso(dia), total: totalDoDia(dia) }
    }),
    servicosMaisAgendados,
    proximos: gerarProximos(agora),
  }
}