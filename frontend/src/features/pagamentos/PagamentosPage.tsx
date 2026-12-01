import { useState } from 'react'
import { BadgeCheck, Plus, RotateCcw, Search, Trash2, Undo2 } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import PageHeader from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import IconButton from '../../components/ui/IconButton'
import Input from '../../components/ui/Input'
import Pagination from '../../components/ui/Pagination'
import SegmentedControl from '../../components/ui/SegmentedControl'
import StatusBadge from '../../components/ui/StatusBadge'
import type { StatusTone } from '../../components/ui/StatusBadge'
import { useToast } from '../../components/ui/toast/toastContext'
import { formatarMoeda, pluralizar } from '../../lib/formatters'
import { useConsulta } from '../../lib/useConsulta'
import { useDebounce } from '../../lib/useDebounce'
import PagamentoFormModal from './PagamentoFormModal'
import { alterarStatusPagamento, excluirPagamento, listarPagamentos, obterResumo } from './pagamentosApi'
import type { FiltroMetodo, FiltroStatus, MetodoPagamento, Pagamento, StatusPagamento } from './types'
import { rotulosMetodo, rotulosStatus } from './types'

const TAMANHO_PAGINA = 8
const iconProps = { size: 16, strokeWidth: 1.6 }

const opcoesStatus: { value: FiltroStatus; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'pago', label: 'Pagos' },
  { value: 'pendente', label: 'Pendentes' },
  { value: 'estornado', label: 'Estornados' },
]

const tomDoStatus: Record<StatusPagamento, StatusTone> = {
  pago: 'success',
  pendente: 'warning',
  estornado: 'neutral',
}

const formatadorData = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

function formatarData(iso: string) {
  return formatadorData.format(new Date(iso)).replace('.', '')
}

interface ResumoCartaoProps {
  titulo: string
  valor: string
  detalhe: string
  ponto: string
  carregando: boolean
}

function ResumoCartao({ titulo, valor, detalhe, ponto, carregando }: ResumoCartaoProps) {
  return (
    <Card className="flex flex-col gap-4 p-5">
      <p className="flex items-center gap-2 text-xs text-muted">
        <span aria-hidden="true" className={`size-1.5 rounded-full ${ponto}`} />
        {titulo}
      </p>
      {carregando ? (
        <span aria-hidden="true" className="h-[30px] w-32 animate-pulse rounded bg-[#EEF0ED]" />
      ) : (
        <span className="text-[26px] leading-none font-semibold tracking-[-1px] text-ink tabular-nums">{valor}</span>
      )}
      <p className="text-xs text-placeholder">{detalhe}</p>
    </Card>
  )
}

interface AcoesProps {
  pagamento: Pagamento
  alterando: boolean
  onConfirmar: () => void
  onEstornar: () => void
  onExcluir: () => void
}

function Acoes({ pagamento, alterando, onConfirmar, onEstornar, onExcluir }: AcoesProps) {
  const { status, clienteNome } = pagamento

  return (
    <div className="flex items-center justify-end gap-0.5">
      {status === 'pendente' && (
        <IconButton
          label={`Confirmar recebimento de ${clienteNome}`}
          icon={<BadgeCheck {...iconProps} />}
          disabled={alterando}
          onClick={onConfirmar}
        />
      )}
      {status === 'pago' && (
        <IconButton label={`Estornar pagamento de ${clienteNome}`} icon={<Undo2 {...iconProps} />} onClick={onEstornar} />
      )}
      {status !== 'pago' && (
        <IconButton label={`Excluir pagamento de ${clienteNome}`} tone="danger" icon={<Trash2 {...iconProps} />} onClick={onExcluir} />
      )}
    </div>
  )
}

function Valor({ pagamento }: { pagamento: Pagamento }) {
  return (
    <span className={`font-medium tabular-nums ${pagamento.status === 'estornado' ? 'text-placeholder line-through' : 'text-ink'}`}>
      {formatarMoeda(pagamento.valor)}
    </span>
  )
}

function LinhasCarregando() {
  return (
    <div aria-hidden="true" className="flex flex-col">
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex items-center gap-6 border-b border-line px-6 py-[18px] last:border-b-0">
          <div className="flex flex-1 flex-col gap-2">
            <span className="h-3 w-40 animate-pulse rounded bg-[#EEF0ED]" />
            <span className="h-2.5 w-56 max-w-full animate-pulse rounded bg-[#F3F4F1]" />
          </div>
          <span className="hidden h-3 w-24 animate-pulse rounded bg-[#EEF0ED] md:block" />
          <span className="hidden h-3 w-16 animate-pulse rounded bg-[#EEF0ED] md:block" />
          <span className="h-[23px] w-20 animate-pulse rounded-full bg-[#EEF0ED]" />
        </div>
      ))}
    </div>
  )
}

function PagamentosPage() {
  const reduceMotion = useReducedMotion()
  const toast = useToast()

  const [busca, setBusca] = useState('')
  const [status, setStatus] = useState<FiltroStatus>('todos')
  const [metodo, setMetodo] = useState<FiltroMetodo>('todos')
  const [pagina, setPagina] = useState(0)
  const buscaAtrasada = useDebounce(busca.trim(), 300)

  const { dados, erro, carregando, recarregar } = useConsulta(listarPagamentos, {
    busca: buscaAtrasada,
    status,
    metodo,
    pagina,
    tamanho: TAMANHO_PAGINA,
  })
  const resumo = useConsulta(obterResumo, undefined)

  const [formulario, setFormulario] = useState({ open: false, chave: 0 })
  const [estorno, setEstorno] = useState<{ open: boolean; pagamento: Pagamento | null; chave: number }>({
    open: false,
    pagamento: null,
    chave: 0,
  })
  const [exclusao, setExclusao] = useState<{ open: boolean; pagamento: Pagamento | null; chave: number }>({
    open: false,
    pagamento: null,
    chave: 0,
  })
  const [alterandoId, setAlterandoId] = useState<number | null>(null)

  const pagamentos = dados?.content ?? []
  const filtrando = buscaAtrasada !== '' || status !== 'todos' || metodo !== 'todos'
  const primeiraCarga = carregando && !dados

  function atualizarTudo() {
    recarregar()
    resumo.recarregar()
  }

  function limparFiltros() {
    setBusca('')
    setStatus('todos')
    setMetodo('todos')
    setPagina(0)
  }

  function handleRegistrado(pagamento: Pagamento) {
    setFormulario((atual) => ({ ...atual, open: false }))
    toast({
      title: pagamento.status === 'pago' ? 'Pagamento registrado' : 'Pagamento pendente registrado',
      description: `${pagamento.clienteNome} · ${formatarMoeda(pagamento.valor)}`,
    })
    atualizarTudo()
  }

  async function handleConfirmar(pagamento: Pagamento) {
    setAlterandoId(pagamento.id)

    try {
      await alterarStatusPagamento(pagamento.id, 'pago')
      toast({ title: 'Recebimento confirmado', description: `${pagamento.clienteNome} · ${formatarMoeda(pagamento.valor)}` })
      atualizarTudo()
    } catch (falha) {
      toast({
        tone: 'error',
        title: 'Não foi possível confirmar',
        description: falha instanceof Error ? falha.message : undefined,
      })
    } finally {
      setAlterandoId(null)
    }
  }

  async function handleEstornar() {
    const pagamento = estorno.pagamento
    if (!pagamento) return

    await alterarStatusPagamento(pagamento.id, 'estornado')
    setEstorno((atual) => ({ ...atual, open: false }))
    toast({ title: 'Pagamento estornado', description: `${pagamento.clienteNome} · ${formatarMoeda(pagamento.valor)}` })
    atualizarTudo()
  }

  async function handleExcluir() {
    const pagamento = exclusao.pagamento
    if (!pagamento) return

    await excluirPagamento(pagamento.id)
    setExclusao((atual) => ({ ...atual, open: false }))
    toast({ title: 'Pagamento excluído', description: pagamento.clienteNome })

    if (pagamentos.length === 1 && pagina > 0) setPagina(pagina - 1)
    resumo.recarregar()
    recarregar()
  }

  const animacaoLinha = (index: number) =>
    reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 6 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.28, delay: index * 0.035, ease: [0.22, 1, 0.36, 1] as const },
        }

  const acoes = (pagamento: Pagamento) => (
    <Acoes
      pagamento={pagamento}
      alterando={alterandoId === pagamento.id}
      onConfirmar={() => handleConfirmar(pagamento)}
      onEstornar={() => setEstorno((atual) => ({ open: true, pagamento, chave: atual.chave + 1 }))}
      onExcluir={() => setExclusao((atual) => ({ open: true, pagamento, chave: atual.chave + 1 }))}
    />
  )

  const dadosResumo = resumo.dados
  const carregandoResumo = !dadosResumo

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Workspace', to: '/app' }, { label: 'Pagamentos' }]}
        title="Pagamentos"
        description="Acompanhe o que entrou, o que está pendente e o que foi estornado."
        actions={
          <Button icon={<Plus {...iconProps} />} iconHover="rotate" onClick={() => setFormulario((atual) => ({ open: true, chave: atual.chave + 1 }))}>
            Registrar pagamento
          </Button>
        }
      />

      <section aria-label="Resumo financeiro" className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ResumoCartao
          titulo="Recebido no mês"
          valor={formatarMoeda(dadosResumo?.recebidoNoMes ?? 0)}
          detalhe={pluralizar(dadosResumo?.totalPagos ?? 0, 'pagamento', 'pagamentos')}
          ponto="bg-success"
          carregando={carregandoResumo}
        />
        <ResumoCartao
          titulo="A receber"
          valor={formatarMoeda(dadosResumo?.pendente ?? 0)}
          detalhe="Pagamentos pendentes"
          ponto="bg-warning"
          carregando={carregandoResumo}
        />
        <ResumoCartao
          titulo="Ticket médio"
          valor={formatarMoeda(dadosResumo?.ticketMedio ?? 0)}
          detalhe="Média por pagamento no mês"
          ponto="bg-brand"
          carregando={carregandoResumo}
        />
        <ResumoCartao
          titulo="Estornado no mês"
          valor={formatarMoeda(dadosResumo?.estornado ?? 0)}
          detalhe="Valores devolvidos"
          ponto="bg-placeholder"
          carregando={carregandoResumo}
        />
      </section>

      <Card className="mt-6 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between lg:px-6">
          <div className="flex w-full flex-col gap-3 sm:flex-row lg:max-w-[560px]">
            <Input
              type="search"
              placeholder="Buscar por cliente ou serviço"
              aria-label="Buscar pagamentos"
              icon={<Search {...iconProps} />}
              value={busca}
              onChange={(event) => {
                setBusca(event.target.value)
                setPagina(0)
              }}
              containerClassName="w-full sm:max-w-[300px]"
            />

            <select
              aria-label="Filtrar por forma de pagamento"
              value={metodo}
              onChange={(event) => {
                setMetodo(event.target.value as FiltroMetodo)
                setPagina(0)
              }}
              className="h-[38px] rounded-md border border-line bg-surface px-3 text-xs text-ink outline-none transition-[border-color,box-shadow] duration-200 hover:border-[#D3D9D4] focus:border-brand focus:shadow-[0_0_0_4px_rgba(19,71,161,0.14)]"
            >
              <option value="todos">Todas as formas</option>
              {(Object.keys(rotulosMetodo) as MetodoPagamento[]).map((item) => (
                <option key={item} value={item}>
                  {rotulosMetodo[item]}
                </option>
              ))}
            </select>
          </div>

          <div className="max-w-full overflow-x-auto">
            <SegmentedControl
              label="Filtrar por status"
              options={opcoesStatus}
              value={status}
              onChange={(valor) => {
                setStatus(valor)
                setPagina(0)
              }}
            />
          </div>
        </div>

        <div aria-busy={carregando} className={`transition-opacity duration-200 ${carregando && dados ? 'opacity-60' : ''}`}>
          {primeiraCarga ? (
            <LinhasCarregando />
          ) : erro && !dados ? (
            <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
              <p className="text-sm font-medium text-ink">Não foi possível carregar os pagamentos</p>
              <p className="max-w-sm text-xs text-muted">{erro.message}</p>
              <Button variant="secondary" size="sm" icon={<RotateCcw {...iconProps} />} onClick={atualizarTudo}>
                Tentar de novo
              </Button>
            </div>
          ) : pagamentos.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
              <p className="text-sm font-medium text-ink">
                {filtrando ? 'Nenhum pagamento encontrado' : 'Nenhum pagamento registrado'}
              </p>
              <p className="max-w-sm text-xs text-muted">
                {filtrando
                  ? 'Tente outro termo ou mude os filtros.'
                  : 'Registre o primeiro pagamento para acompanhar o seu caixa.'}
              </p>
              {filtrando ? (
                <Button variant="secondary" size="sm" onClick={limparFiltros}>
                  Limpar filtros
                </Button>
              ) : (
                <Button size="sm" icon={<Plus {...iconProps} />} onClick={() => setFormulario((atual) => ({ open: true, chave: atual.chave + 1 }))}>
                  Registrar pagamento
                </Button>
              )}
            </div>
          ) : (
            <>
              <table className="hidden w-full text-left md:table">
                <thead>
                  <tr className="border-b border-line bg-surface-soft text-xs text-muted">
                    <th scope="col" className="px-6 py-3 font-normal">Cliente</th>
                    <th scope="col" className="px-4 py-3 font-normal">Forma</th>
                    <th scope="col" className="px-4 py-3 font-normal">Data</th>
                    <th scope="col" className="px-4 py-3 text-right font-normal">Valor</th>
                    <th scope="col" className="px-4 py-3 font-normal">Status</th>
                    <th scope="col" className="px-6 py-3 text-right font-normal">
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pagamentos.map((pagamento, index) => (
                    <motion.tr
                      key={pagamento.id}
                      {...animacaoLinha(index)}
                      className="border-b border-line text-[13px] text-ink transition-colors duration-150 last:border-b-0 hover:bg-surface-soft"
                    >
                      <td className="max-w-0 px-6 py-3.5">
                        <p className="truncate font-medium">{pagamento.clienteNome}</p>
                        <p className="mt-1 truncate text-xs text-muted">{pagamento.servicoNome}</p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">{rotulosMetodo[pagamento.metodo]}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-muted tabular-nums">{formatarData(pagamento.criadoEm)}</td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <Valor pagamento={pagamento} />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge tone={tomDoStatus[pagamento.status]}>{rotulosStatus[pagamento.status]}</StatusBadge>
                      </td>
                      <td className="w-[1%] px-6 py-3.5">{acoes(pagamento)}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>

              <ul className="flex flex-col md:hidden">
                {pagamentos.map((pagamento, index) => (
                  <motion.li key={pagamento.id} {...animacaoLinha(index)} className="border-b border-line px-4 py-4 last:border-b-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-ink">{pagamento.clienteNome}</p>
                        <p className="mt-1 truncate text-xs text-muted">{pagamento.servicoNome}</p>
                      </div>
                      <div className="text-[13px]">
                        <Valor pagamento={pagamento} />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted">
                        <StatusBadge tone={tomDoStatus[pagamento.status]}>{rotulosStatus[pagamento.status]}</StatusBadge>
                        <span>{rotulosMetodo[pagamento.metodo]}</span>
                        <span className="tabular-nums">{formatarData(pagamento.criadoEm)}</span>
                      </div>
                      {acoes(pagamento)}
                    </div>
                  </motion.li>
                ))}
              </ul>
            </>
          )}
        </div>

        {dados && pagamentos.length > 0 && (
          <div className="border-t border-line px-4 py-3 sm:px-6">
            <Pagination
              page={dados.number}
              totalPages={dados.totalPages}
              totalItems={dados.totalElements}
              pageSize={dados.size}
              onChange={setPagina}
            />
          </div>
        )}
      </Card>

      <PagamentoFormModal
        key={`novo-${formulario.chave}`}
        open={formulario.open}
        onClose={() => setFormulario((atual) => ({ ...atual, open: false }))}
        onSaved={handleRegistrado}
      />

      <ConfirmDialog
        key={`estorno-${estorno.chave}`}
        open={estorno.open}
        title="Estornar pagamento?"
        description={
          estorno.pagamento
            ? `O valor de ${formatarMoeda(estorno.pagamento.valor)} de ${estorno.pagamento.clienteNome} deixará de contar como recebido. Essa ação não pode ser desfeita.`
            : ''
        }
        confirmLabel="Estornar"
        onConfirm={handleEstornar}
        onClose={() => setEstorno((atual) => ({ ...atual, open: false }))}
      />

      <ConfirmDialog
        key={`excluir-${exclusao.chave}`}
        open={exclusao.open}
        title="Excluir pagamento?"
        description={
          exclusao.pagamento
            ? `O registro de ${exclusao.pagamento.clienteNome} (${formatarMoeda(exclusao.pagamento.valor)}) será removido de vez.`
            : ''
        }
        confirmLabel="Excluir pagamento"
        onConfirm={handleExcluir}
        onClose={() => setExclusao((atual) => ({ ...atual, open: false }))}
      />
    </>
  )
}

export default PagamentosPage
