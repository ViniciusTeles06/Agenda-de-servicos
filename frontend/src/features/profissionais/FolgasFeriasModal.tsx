import { useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarOff, Plus } from 'lucide-react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Textarea from '../../components/ui/Textarea'
import { useConsulta } from '../../lib/useConsulta'
import { criarAusencia, listarAusencias } from './profissionaisApi'
import type { Profissional } from './types'

interface Props { open: boolean; profissional: Profissional | null; onClose: () => void; onSaved: () => void }

function dataLegivel(valor: string) {
  const [ano, mes, dia] = valor.split('-').map(Number)
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(ano, mes - 1, dia)))
}

function FolgasFeriasModal({ open, profissional, onClose, onSaved }: Props) {
  const profissionalId = profissional?.id ?? 0
  const consulta = useConsulta(listarAusencias, profissionalId)
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErro('')
    if (!dataInicio || !dataFim) { setErro('Informe as datas de início e término.'); return }
    if (dataFim < dataInicio) { setErro('A data de término deve ser igual ou posterior à data de início.'); return }
    if (!motivo.trim()) { setErro('Informe o motivo do período.'); return }
    if (!profissional) return

    setSalvando(true)
    try {
      await criarAusencia(profissional.id, { dataInicio, dataFim, motivo: motivo.trim() })
      setDataInicio(''); setDataFim(''); setMotivo('')
      consulta.recarregar()
      onSaved()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível cadastrar o período.')
    } finally { setSalvando(false) }
  }

  const primeiroNome = profissional?.nome.split(' ')[0] ?? ''

  return <Modal
    open={open}
    onClose={onClose}
    closeDisabled={salvando}
    title={`Folgas e férias de ${primeiroNome}`}
    description="Consulte os períodos cadastrados e registre quando essa pessoa não estará disponível."
    footer={<><Button variant="secondary" onClick={onClose} disabled={salvando}>Fechar</Button><Button type="submit" form="ausencia-form" loading={salvando}><Plus size={15} />Adicionar período</Button></>}
  >
    <div className="flex flex-col gap-5">
      {erro && <p role="alert" className="rounded-md border border-[#F1C9CA] bg-[#FBEDED] px-3.5 py-2.5 text-xs leading-snug text-danger">{erro}</p>}
      <section aria-labelledby="ausencias-cadastradas" className="flex flex-col gap-3">
        <h3 id="ausencias-cadastradas" className="text-[13px] font-medium text-ink">Períodos cadastrados</h3>
        {consulta.erro ? <div className="rounded-lg bg-surface-soft px-4 py-5 text-center"><p className="mb-3 text-xs text-danger">Não foi possível carregar as folgas e férias</p><p className="mb-3 text-xs text-muted">{consulta.erro.message}</p><Button variant="secondary" size="sm" onClick={consulta.recarregar}>Tentar de novo</Button></div> : consulta.carregando && !consulta.dados ? <div aria-hidden="true" className="flex flex-col gap-2"><span className="h-14 animate-pulse rounded-lg bg-surface-soft" /><span className="h-14 animate-pulse rounded-lg bg-surface-soft" /></div> : (consulta.dados ?? []).length === 0 ? <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line px-4 py-6 text-center"><CalendarOff size={19} className="text-muted" /><p className="text-xs text-muted">Nenhuma folga ou férias cadastrada.</p></div> : <ul className="flex max-h-52 flex-col gap-2 overflow-y-auto">{(consulta.dados ?? []).map((item) => <li key={item.id} className="rounded-lg border border-line px-4 py-3"><p className="text-xs font-medium text-ink">{dataLegivel(item.dataInicio)} até {dataLegivel(item.dataFim)}</p><p className="mt-1 text-xs leading-relaxed text-muted">{item.motivo}</p></li>)}</ul>}
      </section>
      <form id="ausencia-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4 border-t border-line pt-4">
        <h3 className="text-[13px] font-medium text-ink">Adicionar novo período</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Data de início" type="date" value={dataInicio} onChange={(event) => setDataInicio(event.target.value)} />
          <Input label="Data de término" type="date" min={dataInicio || undefined} value={dataFim} onChange={(event) => setDataFim(event.target.value)} />
        </div>
        <Textarea label="Motivo" placeholder="Ex.: Férias, folga ou compromisso pessoal" value={motivo} maxLength={250} onChange={(event) => setMotivo(event.target.value)} />
      </form>
    </div>
  </Modal>
}

export default FolgasFeriasModal
