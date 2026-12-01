export interface CategoriaServico {
  id: number
  nome: string
  descricao: string | null
}

export interface CategoriaServicoEntrada {
  nome: string
  descricao: string | null
}

export interface Servico {
  id: number
  nome: string
  descricao: string | null
  duracaoMinutos: number
  ativo: boolean
  totalProfissionais: number | null
  categoriaId: number
  categoriaNome: string
}

export interface ServicoEntrada {
  nome: string
  descricao: string | null
  duracaoMinutos: number
  ativo: boolean
  categoriaId: number
}

export type FiltroStatus = 'todos' | 'ativos' | 'inativos'

export interface FiltrosServico {
  busca: string
  status: FiltroStatus
  categoriaId: number | null
  pagina: number
  tamanho: number
}
