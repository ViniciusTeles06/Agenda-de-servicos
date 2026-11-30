import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Textarea from '../../components/ui/Textarea'
import { listarClientes } from '../clientes/clientesApi'
import { servicosAtivos } from '../servicos/servicosApi'
import { registrarPagamento } from './pagamentosApi'
import type { MetodoPagamento, Pagamento, PagamentoEntrada } from './types'
import { rotulosMetodo } from './types'

interface PagamentoFormModalProps {
  open: boolean
  onClose: () => void
  onSaved: (pagamento: Pagamento) => void
}

type Campo = 'cliente' | 'servico' | 'valor'
type Erros = Partial<Record<Campo, string>>

const metodos = Object.keys(rotulosMetodo) as MetodoPagamento[]
const selectClasse =
  'h-[38px] w-full rounded-md border border-line bg-surface px-3 text-xs text-ink outline-none transition-[border-color,box-shadow] duration-200 hover:border-[#D3D9D4] focus:border-brand focus:shadow-[0_0_0_4px_rgba(19,71,161,0.14)]'

function lerValor(texto: string) {
  return Number(texto.replace(/\./g, '').replace(',', '.'))
}

function validar(cliente: string, servico: string, valor: string): Erros {
  const erros: Erros = {}
  const numero = lerValor(valor)

  if (!cliente) erros.cliente = 'Selecione o cliente.'
  if (!servico) erros.servico = 'Selecione o serviço.'
  if (!valor.trim()) erros.valor = 'Informe o valor.'
  else if (!Number.isFinite(numero) || numero <= 0) erros.valor = 'Informe um valor maior que zero.'
  else if (numero > 100000) erros.valor = 'O valor máximo é R$ 100.000,00.'

  return erros
}

function PagamentoFormModal({ open, onClose, onSaved }: PagamentoFormModalProps) {
  const idCliente = useId()
  const idServico = useId()
  const [clientes, setClientes] = useState<string[]>([])
  const servicos = servicosAtivos().map((item) => item.nome)

  const [cliente, setCliente] = useState('')
  const [servico, setServico] = useState('')
  const [valor, setValor] = useState('')
  const [metodo, setMetodo] = useState<MetodoPagamento>('pix')
  const [recebido, setRecebido] = useState(true)
  const [observacao, setObservacao] = useState('')
  const [erros, setErros] = useState<Erros>({})
  const [erroGeral, setErroGeral] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    let ativo = true
    listarClientes({ busca: '', pagina: 0, tamanho: 500 }).then(
      (pagina) => {
        if (ativo) setClientes(pagina.content.map((item) => item.nome))
      },
      () => undefined,
    )
    return () => {
      ativo = false
    }
  }, [])

  function revalidar(proximo: { cliente: string; servico: string; valor: string }) {
    if (enviado) setErros(validar(proximo.cliente, proximo.servico, proximo.valor))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setEnviado(true)
    setErroGeral('')

    const encontrados = validar(cliente, servico, valor)
    setErros(encontrados)
    if (Object.keys(encontrados).length > 0) return

    const dados: PagamentoEntrada = {
      clienteNome: cliente,
      servicoNome: servico,
      metodo,
      valor: Math.round(lerValor(valor) * 100) / 100,
      status: recebido ? 'pago' : 'pendente',
      observacao: observacao.trim() || null,
    }

    setSalvando(true)

    try {
      onSaved(await registrarPagamento(dados))
    } catch (falha) {
      setSalvando(false)
      setErroGeral(falha instanceof Error ? falha.message : 'Não foi possível registrar. Tente de novo.')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      closeDisabled={salvando}
      title="Registrar pagamento"
      description="Lance um recebimento ou deixe como pendente para confirmar depois."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={salvando}>
            Cancelar
          </Button>
          <Button type="submit" form="pagamento-form" loading={salvando}>
            Registrar pagamento
          </Button>
        </>
      }
    >
      <form id="pagamento-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        {erroGeral && (
          <p role="alert" className="rounded-md border border-[#F1C9CA] bg-[#FBEDED] px-3.5 py-2.5 text-xs leading-snug text-danger">
            {erroGeral}
          </p>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={idCliente} className="text-[13px] leading-none font-medium text-ink">
              Cliente
            </label>
            <select
              id={idCliente}
              value={cliente}
              aria-invalid={erros.cliente ? true : undefined}
              onChange={(event) => {
                setCliente(event.target.value)
                revalidar({ cliente: event.target.value, servico, valor })
              }}
              className={selectClasse}
              data-autofocus
            >
              <option value="">Selecione</option>
              {clientes.map((nome) => (
                <option key={nome} value={nome}>
                  {nome}
                </option>
              ))}
            </select>
            {erros.cliente && <p className="text-xs leading-snug text-danger">{erros.cliente}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={idServico} className="text-[13px] leading-none font-medium text-ink">
              Serviço
            </label>
            <select
              id={idServico}
              value={servico}
              aria-invalid={erros.servico ? true : undefined}
              onChange={(event) => {
                setServico(event.target.value)
                revalidar({ cliente, servico: event.target.value, valor })
              }}
              className={selectClasse}
            >
              <option value="">Selecione</option>
              {servicos.map((nome) => (
                <option key={nome} value={nome}>
                  {nome}
                </option>
              ))}
            </select>
            {erros.servico && <p className="text-xs leading-snug text-danger">{erros.servico}</p>}
          </div>
        </div>

        <Input
          label="Valor (R$)"
          placeholder="0,00"
          inputMode="decimal"
          value={valor}
          error={erros.valor}
          onChange={(event) => {
            const limpo = event.target.value.replace(/[^\d.,]/g, '')
            setValor(limpo)
            revalidar({ cliente, servico, valor: limpo })
          }}
          containerClassName="max-w-[200px]"
        />

        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-2.5 text-[13px] leading-none font-medium text-ink">Forma de pagamento</legend>
          <div className="flex flex-wrap gap-2">
            {metodos.map((item) => {
              const selecionado = metodo === item

              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={selecionado}
                  onClick={() => setMetodo(item)}
                  className={`h-8 rounded-full border px-3 text-xs transition-colors duration-200 ${
                    selecionado
                      ? 'border-brand bg-[#EDF2FA] font-medium text-brand'
                      : 'border-line text-muted hover:border-[#D3D9D4] hover:text-ink'
                  }`}
                >
                  {rotulosMetodo[item]}
                </button>
              )
            })}
          </div>
        </fieldset>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line px-4 py-3.5">
          <input
            type="checkbox"
            checked={recebido}
            onChange={(event) => setRecebido(event.target.checked)}
            className="mt-0.5 size-4 accent-[#1347A1]"
          />
          <span>
            <span className="block text-[13px] leading-none font-medium text-ink">Pagamento já recebido</span>
            <span className="mt-1.5 block text-xs leading-snug text-muted">
              Desmarque para registrar como pendente e confirmar o recebimento depois.
            </span>
          </span>
        </label>

        <Textarea
          label="Observação"
          placeholder="Opcional"
          value={observacao}
          maxLength={200}
          onChange={(event) => setObservacao(event.target.value)}
        />
      </form>
    </Modal>
  )
}

export default PagamentoFormModal
