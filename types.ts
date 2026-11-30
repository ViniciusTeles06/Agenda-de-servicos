export type MetodoPagamento = 'pix' | 'cartao_credito' | 'cartao_debito' | 'dinheiro'
export type StatusPagamento = 'pago' | 'pendente' | 'estornado'

export interface Pagamento {
  id: number
  clienteNome: string
  servicoNome: string
  metodo: MetodoPagamento
  valor: number
  status: StatusPagamento
  observacao: string | null
  criadoEm: string
}

export interface PagamentoEntrada {
  clienteNome: string
  servicoNome: string
  metodo: MetodoPagamento
  valor: number
  status: Exclude<StatusPagamento, 'estornado'>
  observacao: string | null
}

export type FiltroStatus = StatusPagamento | 'todos'
export type FiltroMetodo = MetodoPagamento | 'todos'

export interface FiltrosPagamento {
  busca: string
  status: FiltroStatus
  metodo: FiltroMetodo
  pagina: number
  tamanho: number
}

export interface ResumoPagamentos {
  recebidoNoMes: number
  pendente: number
  estornado: number
  ticketMedio: number
  totalPagos: number
}

export const rotulosMetodo: Record<MetodoPagamento, string> = {
  pix: 'Pix',
  cartao_credito: 'Cartão de crédito',
  cartao_debito: 'Cartão de débito',
  dinheiro: 'Dinheiro',
}

export const rotulosStatus: Record<StatusPagamento, string> = {
  pago: 'Pago',
  pendente: 'Pendente',
  estornado: 'Estornado',
}
