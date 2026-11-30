import { ApiError, esperar, lerArmazenado, normalizarTexto, paginar, salvarArmazenado } from '../../lib/api'
import type { Pagina } from '../../lib/api'
import type { FiltrosPagamento, Pagamento, PagamentoEntrada, ResumoPagamentos, StatusPagamento } from './types'
import { rotulosMetodo } from './types'

const CHAVE = 'servicehub:pagamentos'
const DIA = 24 * 60 * 60 * 1000

function diasAtras(dias: number, hora = 10) {
  const data = new Date(Date.now() - dias * DIA)
  data.setHours(hora, 0, 0, 0)
  return data.toISOString()
}

function iniciais(): Pagamento[] {
  const modelo: [string, string, Pagamento['metodo'], number, StatusPagamento, number][] = [
    ['Mariana Alves', 'Corte de cabelo', 'pix', 60, 'pago', 0],
    ['Pedro Henrique', 'Barba', 'cartao_debito', 40, 'pendente', 0],
    ['Juliana Costa', 'Coloração', 'cartao_credito', 220, 'pago', 1],
    ['Rafael Torres', 'Corte de cabelo', 'dinheiro', 60, 'pago', 2],
    ['Beatriz Lopes', 'Manicure', 'pix', 55, 'pago', 3],
    ['Lucas Ferreira', 'Massagem relaxante', 'cartao_credito', 150, 'pendente', 4],
    ['Juliana Costa', 'Escova modeladora', 'pix', 80, 'estornado', 5],
    ['Mariana Alves', 'Hidratação capilar', 'cartao_debito', 120, 'pago', 6],
    ['Pedro Henrique', 'Corte de cabelo', 'pix', 60, 'pago', 8],
    ['Beatriz Lopes', 'Design de sobrancelha', 'dinheiro', 45, 'pago', 10],
  ]

  return modelo.map(([clienteNome, servicoNome, metodo, valor, status, dias], indice) => ({
    id: modelo.length - indice,
    clienteNome,
    servicoNome,
    metodo,
    valor,
    status,
    observacao: null,
    criadoEm: diasAtras(dias, 9 + (indice % 8)),
  }))
}

let pagamentos = lerArmazenado<Pagamento[]>(CHAVE, iniciais())

function salvar(lista: Pagamento[]) {
  pagamentos = lista
  salvarArmazenado(CHAVE, lista)
}

function buscarPorId(id: number) {
  const pagamento = pagamentos.find((item) => item.id === id)
  if (!pagamento) throw new ApiError(404, 'Pagamento não encontrado.')
  return pagamento
}

export async function listarPagamentos(filtros: FiltrosPagamento): Promise<Pagina<Pagamento>> {
  await esperar()
  const termo = normalizarTexto(filtros.busca)

  const filtrados = pagamentos
    .filter((item) => filtros.status === 'todos' || item.status === filtros.status)
    .filter((item) => filtros.metodo === 'todos' || item.metodo === filtros.metodo)
    .filter(
      (item) =>
        !termo || normalizarTexto(`${item.clienteNome} ${item.servicoNome} ${rotulosMetodo[item.metodo]}`).includes(termo),
    )
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))

  return paginar(filtrados, filtros.pagina, filtros.tamanho)
}

export async function obterResumo(): Promise<ResumoPagamentos> {
  await esperar(200)
  const agora = new Date()
  const doMes = (item: Pagamento) => {
    const data = new Date(item.criadoEm)
    return data.getMonth() === agora.getMonth() && data.getFullYear() === agora.getFullYear()
  }
  const soma = (lista: Pagamento[]) => lista.reduce((total, item) => total + item.valor, 0)

  const pagos = pagamentos.filter((item) => item.status === 'pago')
  const pagosNoMes = pagos.filter(doMes)

  return {
    recebidoNoMes: soma(pagosNoMes),
    pendente: soma(pagamentos.filter((item) => item.status === 'pendente')),
    estornado: soma(pagamentos.filter((item) => item.status === 'estornado' && doMes(item))),
    ticketMedio: pagosNoMes.length ? soma(pagosNoMes) / pagosNoMes.length : 0,
    totalPagos: pagosNoMes.length,
  }
}

export async function registrarPagamento(dados: PagamentoEntrada): Promise<Pagamento> {
  await esperar(450)
  const id = Math.max(0, ...pagamentos.map((item) => item.id)) + 1
  const novo: Pagamento = { ...dados, id, criadoEm: new Date().toISOString() }
  salvar([novo, ...pagamentos])
  return novo
}

export async function alterarStatusPagamento(id: number, status: StatusPagamento): Promise<Pagamento> {
  await esperar(300)
  const atual = buscarPorId(id)

  if (atual.status === 'estornado') throw new ApiError(409, 'Pagamentos estornados não podem ser alterados.')
  if (status === 'estornado' && atual.status !== 'pago') {
    throw new ApiError(409, 'Só é possível estornar pagamentos já recebidos.')
  }

  const atualizado: Pagamento = { ...atual, status }
  salvar(pagamentos.map((item) => (item.id === id ? atualizado : item)))
  return atualizado
}

export async function excluirPagamento(id: number): Promise<void> {
  await esperar(400)
  const atual = buscarPorId(id)
  if (atual.status === 'pago') throw new ApiError(409, 'Pagamentos recebidos não podem ser excluídos. Faça o estorno.')
  salvar(pagamentos.filter((item) => item.id !== id))
}
