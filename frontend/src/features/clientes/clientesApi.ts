import { ApiError, apiAtiva, esperar, lerArmazenado, montarQuery, normalizarTexto, paginar, requisicao, salvarArmazenado } from '../../lib/api'
import type { Pagina } from '../../lib/api'
import type { Cliente, ClienteEntrada, EnderecoCliente, FiltrosCliente } from './types'

const CHAVE_CLIENTES = 'servicehub:clientes'

const iniciais: Cliente[] = [
  {
    id: 1,
    nome: 'Mariana Alves',
    email: 'mariana.alves@exemplo.com',
    telefone: '82999990011',
    endereco: { cep: '57035090', rua: 'Rua Deputado José Lages', numero: '420', complemento: 'Apto. 402', bairro: 'Ponta Verde', cidade: 'Maceió', uf: 'AL' },
  },
  {
    id: 2,
    nome: 'Pedro Henrique',
    email: 'pedro.henrique@exemplo.com',
    telefone: '82999990012',
    endereco: { cep: '57036120', rua: 'Avenida Álvaro Otacílio', numero: '690', complemento: '', bairro: 'Jatiúca', cidade: 'Maceió', uf: 'AL' },
  },
  {
    id: 3,
    nome: 'Juliana Costa',
    email: 'juliana.costa@exemplo.com',
    telefone: '82999990013',
    endereco: { cep: '57052010', rua: 'Rua do Comércio', numero: '85', complemento: '', bairro: 'Farol', cidade: 'Maceió', uf: 'AL' },
  },
]

let clientes = lerArmazenado<Cliente[]>(CHAVE_CLIENTES, iniciais)
salvarArmazenado(CHAVE_CLIENTES, clientes)

function salvar(lista: Cliente[]) {
  clientes = lista
  salvarArmazenado(CHAVE_CLIENTES, lista)
}

function buscarPorId(id: number) {
  const cliente = clientes.find((item) => item.id === id)
  if (!cliente) throw new ApiError(404, 'Cliente não encontrado.')
  return cliente
}

function garantirEmailUnico(email: string, ignorarId?: number) {
  const repetido = clientes.some((item) => item.id !== ignorarId && item.email.toLowerCase() === email.toLowerCase())
  if (repetido) throw new ApiError(409, 'Já existe um cliente com esse e-mail.')
}


// ------------------------------- API real -------------------------------
// Cliente: /api/clientes  |  Endereco (modulo separado no back): /api/clientes/{id}/endereco

interface ClienteDaApi {
  id: number
  nome: string
  email: string
  telefone: string | null
}

interface EnderecoDaApi {
  cep: string
  logradouro: string | null
  numero: string | null
  complemento: string | null
  bairro: string | null
  cidade: string
  uf: string
}

const ENDERECO_VAZIO: EnderecoCliente = { cep: '', rua: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' }

function enderecoDaApi(e: EnderecoDaApi): EnderecoCliente {
  return {
    cep: e.cep,
    rua: e.logradouro ?? '',
    numero: e.numero ?? '',
    complemento: e.complemento ?? '',
    bairro: e.bairro ?? '',
    cidade: e.cidade,
    uf: e.uf,
  }
}

async function buscarEndereco(clienteId: number): Promise<EnderecoCliente> {
  try {
    return enderecoDaApi(await requisicao<EnderecoDaApi>(`/api/clientes/${clienteId}/endereco`))
  } catch {
    // Sem endereco cadastrado (404) ou falha so no endereco: a lista de clientes aparece mesmo assim
    return ENDERECO_VAZIO
  }
}

async function salvarEnderecoNaApi(clienteId: number, endereco: EnderecoCliente): Promise<EnderecoCliente> {
  if (!endereco.cep.trim()) return ENDERECO_VAZIO
  const salvo = await requisicao<EnderecoDaApi>(`/api/clientes/${clienteId}/endereco`, {
    method: 'PUT',
    body: JSON.stringify({
      cep: endereco.cep,
      numero: endereco.numero || null,
      complemento: endereco.complemento || null,
      logradouro: endereco.rua || null,
      bairro: endereco.bairro || null,
      cidade: endereco.cidade || null,
      uf: endereco.uf || null,
    }),
  })
  return enderecoDaApi(salvo)
}

function corpoDoCliente(dados: ClienteEntrada) {
  return JSON.stringify({ nome: dados.nome, email: dados.email, telefone: dados.telefone || null })
}

async function listarNaApi(filtros: FiltrosCliente): Promise<Pagina<Cliente>> {
  const query = montarQuery({ nome: filtros.busca, page: filtros.pagina, size: filtros.tamanho, sort: 'nome,asc' })
  const pagina = await requisicao<Pagina<ClienteDaApi>>(`/api/clientes${query}`)
  const content = await Promise.all(
    pagina.content.map(async (cliente) => ({ ...cliente, endereco: await buscarEndereco(cliente.id) })),
  )
  return { ...pagina, content }
}

async function criarNaApi(dados: ClienteEntrada): Promise<Cliente> {
  const criado = await requisicao<ClienteDaApi>('/api/clientes', { method: 'POST', body: corpoDoCliente(dados) })
  return { ...criado, endereco: await salvarEnderecoNaApi(criado.id, dados.endereco) }
}

async function atualizarNaApi(id: number, dados: ClienteEntrada): Promise<Cliente> {
  const atualizado = await requisicao<ClienteDaApi>(`/api/clientes/${id}`, { method: 'PUT', body: corpoDoCliente(dados) })
  return { ...atualizado, endereco: await salvarEnderecoNaApi(id, dados.endereco) }
}

// ------------------------- Funcoes usadas pelas telas -------------------------

export async function listarClientes(filtros: FiltrosCliente): Promise<Pagina<Cliente>> {
  if (apiAtiva('clientes')) return listarNaApi(filtros)
  await esperar()
  const termo = normalizarTexto(filtros.busca)
  const filtrados = clientes
    .filter((cliente) => !termo || normalizarTexto(`${cliente.nome} ${cliente.email} ${cliente.telefone ?? ''} ${cliente.endereco.cidade}`).includes(termo))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

  return paginar(filtrados, filtros.pagina, filtros.tamanho)
}

export async function criarCliente(dados: ClienteEntrada): Promise<Cliente> {
  if (apiAtiva('clientes')) return criarNaApi(dados)
  await esperar(450)
  garantirEmailUnico(dados.email)
  const novo = { ...dados, id: Math.max(0, ...clientes.map((item) => item.id)) + 1 }
  salvar([...clientes, novo])
  return novo
}

export async function atualizarCliente(id: number, dados: ClienteEntrada): Promise<Cliente> {
  if (apiAtiva('clientes')) return atualizarNaApi(id, dados)
  await esperar(450)
  buscarPorId(id)
  garantirEmailUnico(dados.email, id)
  const atualizado = { ...dados, id }
  salvar(clientes.map((item) => (item.id === id ? atualizado : item)))
  return atualizado
}

export async function excluirCliente(id: number) {
  if (apiAtiva('clientes')) return requisicao<void>(`/api/clientes/${id}`, { method: 'DELETE' })
  await esperar(350)
  buscarPorId(id)
  salvar(clientes.filter((item) => item.id !== id))
}
