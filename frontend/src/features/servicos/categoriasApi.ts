import { ApiError, apiAtiva, esperar, lerArmazenado, normalizarTexto, requisicao, salvarArmazenado } from '../../lib/api'
import type { CategoriaServico, CategoriaServicoEntrada } from './types'

const CHAVE = 'servicehub:categorias-servico'
const CHAVE_SERVICOS = 'servicehub:servicos'
const usarApi = apiAtiva('servicos')

const iniciais: CategoriaServico[] = [
  { id: 1, nome: 'Cabelo', descricao: 'Cortes, coloração e tratamentos capilares' },
  { id: 2, nome: 'Barba', descricao: 'Aparar e modelar a barba' },
  { id: 3, nome: 'Unhas', descricao: 'Manicure e pedicure' },
  { id: 4, nome: 'Estética', descricao: 'Cuidados com a pele e bem-estar' },
]

let categorias = lerArmazenado<CategoriaServico[]>(CHAVE, iniciais)

function salvar(lista: CategoriaServico[]) {
  categorias = lista
  salvarArmazenado(CHAVE, lista)
}

export async function listarCategorias(): Promise<CategoriaServico[]> {
  if (usarApi) {
    try {
      return await requisicao<CategoriaServico[]>('/api/categorias-servicos')
    } catch {
      // O back ainda nao tem o modulo de categorias
      return [{ id: 0, nome: 'Geral', descricao: null }]
    }
  }
  await esperar(120)
  return [...categorias].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

export async function criarCategoria(dados: CategoriaServicoEntrada): Promise<CategoriaServico> {
  if (usarApi) return requisicao<CategoriaServico>('/api/categorias-servicos', {
    method: 'POST', body: JSON.stringify(dados),
  })
  await esperar(250)
  if (categorias.some((item) => normalizarTexto(item.nome) === normalizarTexto(dados.nome))) {
    throw new ApiError(409, 'Já existe uma categoria com esse nome.')
  }
  const nova = { ...dados, id: Math.max(0, ...categorias.map((item) => item.id)) + 1 }
  salvar([...categorias, nova])
  return nova
}

export async function atualizarCategoria(id: number, dados: CategoriaServicoEntrada): Promise<CategoriaServico> {
  if (usarApi) return requisicao<CategoriaServico>('/api/categorias-servicos/' + id, {
    method: 'PUT', body: JSON.stringify(dados),
  })
  await esperar(250)
  const repetida = categorias.some((item) => item.id !== id && normalizarTexto(item.nome) === normalizarTexto(dados.nome))
  if (repetida) throw new ApiError(409, 'Já existe uma categoria com esse nome.')
  const atual = categorias.find((item) => item.id === id)
  if (!atual) throw new ApiError(404, 'Categoria não encontrada.')
  const atualizada = { ...atual, ...dados }
  salvar(categorias.map((item) => (item.id === id ? atualizada : item)))
  const servicos = lerArmazenado<{ id: number; categoriaId?: number; categoriaNome?: string }[]>(CHAVE_SERVICOS, [])
  salvarArmazenado(CHAVE_SERVICOS, servicos.map((item) => item.categoriaId === id ? { ...item, categoriaNome: atualizada.nome } : item))
  return atualizada
}

export async function excluirCategoria(id: number): Promise<void> {
  if (usarApi) return requisicao<void>('/api/categorias-servicos/' + id, { method: 'DELETE' })
  await esperar(250)
  const servicos = lerArmazenado<{ categoriaId?: number }[]>(CHAVE_SERVICOS, [])
  if (servicos.some((item) => item.categoriaId === id)) throw new ApiError(409, 'Esta categoria está vinculada a serviços.')
  salvar(categorias.filter((item) => item.id !== id))
}
