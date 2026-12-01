import {
  ApiError,
  apiAtiva,
  esperar,
  lerArmazenado,
  montarQuery,
  normalizarTexto,
  paginar,
  requisicao,
  salvarArmazenado,
} from '../../lib/api'
import type { Pagina } from '../../lib/api'
import { registrarAtividade } from '../atividades/atividadesApi'
import { CHAVE_PROFISSIONAIS, nomesDosServicos } from '../servicos/servicosApi'
import { normalizarHora, ordenarIntervalos } from './horarios'
import type { AusenciaProfissional, AusenciaProfissionalEntrada, Disponibilidade, FiltrosProfissional, Profissional, ProfissionalEntrada } from './types'

interface ProfissionalSalvo {
  id: number
  nome: string
  email: string
  telefone: string | null
  ativo: boolean
  servicoIds: number[]
}

const iniciais: ProfissionalSalvo[] = [
  { id: 1, nome: 'Ana Souza', email: 'ana.souza@exemplo.com', telefone: '82999990001', ativo: true, servicoIds: [1, 3] },
  { id: 2, nome: 'Bruno Lima', email: 'bruno.lima@exemplo.com', telefone: '82999990002', ativo: true, servicoIds: [1, 2] },
  { id: 3, nome: 'Carla Mendes', email: 'carla.mendes@exemplo.com', telefone: '82999990003', ativo: true, servicoIds: [4, 5] },
  { id: 4, nome: 'Diego Santos', email: 'diego.santos@exemplo.com', telefone: '82999990004', ativo: false, servicoIds: [2] },
]

const CHAVE_DISPONIBILIDADES = 'servicehub:disponibilidades'
const CHAVE_AUSENCIAS = 'servicehub:ausencias-profissionais'

function expediente(dias: number[], faixas: [string, string][]) {
  return dias.flatMap((diaSemana) => faixas.map(([horaInicio, horaFim]) => ({ diaSemana, horaInicio, horaFim })))
}

const diasUteis = [1, 2, 3, 4, 5]
const manhaETarde: [string, string][] = [
  ['08:00', '12:00'],
  ['14:00', '18:00'],
]

const disponibilidadesIniciais: Record<number, Disponibilidade[]> = {
  1: expediente(diasUteis, manhaETarde),
  2: expediente(diasUteis, manhaETarde),
  3: expediente(diasUteis, manhaETarde),
  4: expediente([6], [['08:00', '14:00']]),
}

let disponibilidades = lerArmazenado<Record<number, Disponibilidade[]>>(CHAVE_DISPONIBILIDADES, disponibilidadesIniciais)
let ausencias = lerArmazenado<AusenciaProfissional[]>(CHAVE_AUSENCIAS, [])

let profissionais = lerArmazenado<ProfissionalSalvo[]>(CHAVE_PROFISSIONAIS, iniciais)
salvarArmazenado(CHAVE_PROFISSIONAIS, profissionais)

function salvar(lista: ProfissionalSalvo[]) {
  profissionais = lista
  salvarArmazenado(CHAVE_PROFISSIONAIS, lista)
}

function paraResposta(item: ProfissionalSalvo): Profissional {
  const { servicoIds, ...resto } = item
  return { ...resto, servicos: nomesDosServicos(servicoIds) }
}

function buscarPorId(id: number) {
  const profissional = profissionais.find((item) => item.id === id)
  if (!profissional) throw new ApiError(404, 'Profissional não encontrado.')
  return profissional
}

function garantirEmailUnico(email: string, ignorarId?: number) {
  const repetido = profissionais.some((item) => item.id !== ignorarId && item.email.toLowerCase() === email.toLowerCase())
  if (repetido) throw new ApiError(409, 'Já existe um profissional com esse e-mail.')
}

// ------------------------------- API real -------------------------------

interface ProfissionalDaApi {
  id: number
  nome: string
  email: string
  telefone: string | null
  ativo: boolean
  servicos: { id: number; nome: string }[]
}

function profissionalDaApi(p: ProfissionalDaApi): Profissional {
  return { ...p, servicos: p.servicos.map((s) => ({ id: s.id, nome: s.nome })) }
}

function corpoProfissional(dados: ProfissionalEntrada) {
  return JSON.stringify({ nome: dados.nome, email: dados.email, telefone: dados.telefone || null })
}

/** Deixa os servicos vinculados no back iguais aos escolhidos no formulario. */
async function sincronizarServicos(id: number, atuais: number[], desejados: number[]) {
  const adicionar = desejados.filter((s) => !atuais.includes(s))
  const remover = atuais.filter((s) => !desejados.includes(s))
  for (const servicoId of adicionar) await requisicao(`/api/profissionais/${id}/servicos/${servicoId}`, { method: 'PUT' })
  for (const servicoId of remover) await requisicao(`/api/profissionais/${id}/servicos/${servicoId}`, { method: 'DELETE' })
  return profissionalDaApi(await requisicao<ProfissionalDaApi>(`/api/profissionais/${id}`))
}

export async function listarProfissionais(filtros: FiltrosProfissional): Promise<Pagina<Profissional>> {
  if (apiAtiva('profissionais')) {
    const query = montarQuery({ ativo: filtros.status === 'todos' ? undefined : filtros.status === 'ativos' })
    const lista = (await requisicao<ProfissionalDaApi[]>(`/api/profissionais${query}`)).map(profissionalDaApi)
    const termo = normalizarTexto(filtros.busca)
    const filtrados = lista
      .filter((item) => !termo || normalizarTexto(`${item.nome} ${item.email} ${item.servicos.map((s) => s.nome).join(' ')}`).includes(termo))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    return paginar(filtrados, filtros.pagina, filtros.tamanho)
  }

  await esperar()
  const termo = normalizarTexto(filtros.busca)

  const filtrados = profissionais
    .map(paraResposta)
    .filter((item) => filtros.status === 'todos' || item.ativo === (filtros.status === 'ativos'))
    .filter((item) => {
      if (!termo) return true
      const texto = `${item.nome} ${item.email} ${item.servicos.map((servico) => servico.nome).join(' ')}`
      return normalizarTexto(texto).includes(termo)
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

  return paginar(filtrados, filtros.pagina, filtros.tamanho)
}

export async function obterProfissional(id: number): Promise<Profissional> {
  if (apiAtiva('profissionais')) return profissionalDaApi(await requisicao<ProfissionalDaApi>(`/api/profissionais/${id}`))

  await esperar()
  return paraResposta(buscarPorId(id))
}

export async function criarProfissional(dados: ProfissionalEntrada): Promise<Profissional> {
  if (apiAtiva('profissionais')) {
    const criado = await requisicao<ProfissionalDaApi>('/api/profissionais', { method: 'POST', body: corpoProfissional(dados) })
    if (!dados.ativo) await requisicao(`/api/profissionais/${criado.id}/desativar`, { method: 'PATCH' })
    return sincronizarServicos(criado.id, criado.servicos.map((s) => s.id), dados.servicoIds)
  }

  await esperar(500)
  garantirEmailUnico(dados.email)
  const id = Math.max(0, ...profissionais.map((item) => item.id)) + 1
  const novo: ProfissionalSalvo = { ...dados, id }
  salvar([...profissionais, novo])
  registrarAtividade('profissional', `${novo.nome} entrou na equipe`)
  return paraResposta(novo)
}

export async function atualizarProfissional(id: number, dados: ProfissionalEntrada): Promise<Profissional> {
  if (apiAtiva('profissionais')) {
    const atualizado = await requisicao<ProfissionalDaApi>(`/api/profissionais/${id}`, { method: 'PUT', body: corpoProfissional(dados) })
    if (atualizado.ativo !== dados.ativo) await requisicao(`/api/profissionais/${id}/${dados.ativo ? 'ativar' : 'desativar'}`, { method: 'PATCH' })
    return sincronizarServicos(id, atualizado.servicos.map((s) => s.id), dados.servicoIds)
  }

  await esperar(500)
  buscarPorId(id)
  garantirEmailUnico(dados.email, id)
  const atualizado: ProfissionalSalvo = { ...dados, id }
  salvar(profissionais.map((item) => (item.id === id ? atualizado : item)))
  registrarAtividade('profissional', `Dados de ${atualizado.nome} atualizados`)
  return paraResposta(atualizado)
}

export async function alterarStatusProfissional(id: number, ativo: boolean): Promise<Profissional> {
  if (apiAtiva('profissionais')) {
    return profissionalDaApi(await requisicao<ProfissionalDaApi>(`/api/profissionais/${id}/${ativo ? 'ativar' : 'desativar'}`, { method: 'PATCH' }))
  }

  await esperar(300)
  const atualizado: ProfissionalSalvo = { ...buscarPorId(id), ativo }
  salvar(profissionais.map((item) => (item.id === id ? atualizado : item)))
  registrarAtividade('profissional', `${atualizado.nome} foi ${ativo ? 'ativado' : 'desativado'}`)
  return paraResposta(atualizado)
}

export async function excluirProfissional(id: number): Promise<void> {
  if (apiAtiva('profissionais')) {
    throw new ApiError(405, 'A API não permite excluir profissionais. Desative o profissional para tirá-lo da agenda.')
  }

  await esperar(500)
  const removido = buscarPorId(id)
  salvar(profissionais.filter((item) => item.id !== id))
  registrarAtividade('profissional', `${removido.nome} foi removido da equipe`)
  const restantes = { ...disponibilidades }
  delete restantes[id]
  disponibilidades = restantes
  salvarArmazenado(CHAVE_DISPONIBILIDADES, restantes)
  ausencias = ausencias.filter((item) => item.profissionalId !== id)
  salvarArmazenado(CHAVE_AUSENCIAS, ausencias)
}

export async function listarDisponibilidades(profissionalId: number): Promise<Disponibilidade[]> {
  if (apiAtiva('profissionais')) {
    const lista = await requisicao<Disponibilidade[]>(`/api/profissionais/${profissionalId}/disponibilidades`)
    return ordenarIntervalos(
      lista.map((item) => ({ ...item, horaInicio: normalizarHora(item.horaInicio), horaFim: normalizarHora(item.horaFim) })),
    )
  }

  await esperar()
  buscarPorId(profissionalId)
  return ordenarIntervalos(disponibilidades[profissionalId] ?? [])
}

export async function salvarDisponibilidades(profissionalId: number, lista: Disponibilidade[]): Promise<Disponibilidade[]> {
  const ordenada = ordenarIntervalos(lista)

  if (apiAtiva('profissionais')) {
    // O back guarda cada janela separada: apaga as antigas e cadastra as novas
    const antigas = await requisicao<{ id: number }[]>(`/api/profissionais/${profissionalId}/disponibilidades`)
    for (const janela of antigas) {
      await requisicao(`/api/profissionais/${profissionalId}/disponibilidades/${janela.id}`, { method: 'DELETE' })
    }
    for (const janela of ordenada) {
      await requisicao(`/api/profissionais/${profissionalId}/disponibilidades`, {
        method: 'POST',
        body: JSON.stringify({ diaSemana: janela.diaSemana, horaInicio: janela.horaInicio, horaFim: janela.horaFim }),
      })
    }
    return ordenada
  }

  await esperar(500)
  const profissional = buscarPorId(profissionalId)
  disponibilidades = { ...disponibilidades, [profissionalId]: ordenada }
  salvarArmazenado(CHAVE_DISPONIBILIDADES, disponibilidades)
  registrarAtividade('profissional', `Horários de ${profissional.nome} atualizados`)
  return ordenada
}

export async function listarAusencias(profissionalId: number): Promise<AusenciaProfissional[]> {
  if (apiAtiva('profissionais')) {
    try {
      return await requisicao<AusenciaProfissional[]>(`/api/profissionais/${profissionalId}/ausencias`)
    } catch {
      return [] // o back ainda nao tem folgas/ferias
    }
  }
  await esperar()
  buscarPorId(profissionalId)
  return ausencias.filter((item) => item.profissionalId === profissionalId).sort((a, b) => a.dataInicio.localeCompare(b.dataInicio))
}

export async function criarAusencia(profissionalId: number, dados: AusenciaProfissionalEntrada): Promise<AusenciaProfissional> {
  if (apiAtiva('profissionais')) return requisicao<AusenciaProfissional>(`/api/profissionais/${profissionalId}/ausencias`, {
    method: 'POST', body: JSON.stringify(dados),
  })
  await esperar(350)
  const profissional = buscarPorId(profissionalId)
  const nova: AusenciaProfissional = { ...dados, profissionalId, id: Math.max(0, ...ausencias.map((item) => item.id)) + 1 }
  ausencias = [...ausencias, nova].sort((a, b) => a.dataInicio.localeCompare(b.dataInicio))
  salvarArmazenado(CHAVE_AUSENCIAS, ausencias)
  registrarAtividade('profissional', `Folga ou férias cadastradas para ${profissional.nome}`)
  return nova
}
