import { useState } from 'react'
import type { FormEvent } from 'react'
import { Pencil, Plus, Tags, Trash2 } from 'lucide-react'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import IconButton from '../../components/ui/IconButton'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Textarea from '../../components/ui/Textarea'
import { ApiError } from '../../lib/api'
import { useConsulta } from '../../lib/useConsulta'
import { useToast } from '../../components/ui/toast/toastContext'
import { atualizarCategoria, criarCategoria, excluirCategoria, listarCategorias } from './categoriasApi'
import type { CategoriaServico, CategoriaServicoEntrada } from './types'

interface Props { open: boolean; onClose: () => void; onSaved: () => void }

function CategoriasServicoModal({ open, onClose, onSaved }: Props) {
  const toast = useToast()
  const consulta = useConsulta(listarCategorias, null)
  const categorias = consulta.dados ?? []
  const [editando, setEditando] = useState<CategoriaServico | null>(null)
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [excluir, setExcluir] = useState<CategoriaServico | null>(null)

  function iniciarEdicao(categoria: CategoriaServico) {
    setEditando(categoria); setNome(categoria.nome); setDescricao(categoria.descricao ?? ''); setErro('')
  }
  function limparFormulario() { setEditando(null); setNome(''); setDescricao(''); setErro('') }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (nome.trim().length < 2) { setErro('Informe pelo menos 2 caracteres para o nome.'); return }
    if (nome.trim().length > 100 || descricao.length > 500) { setErro('Use até 100 caracteres no nome e 500 na descrição.'); return }
    setSalvando(true); setErro('')
    const dados: CategoriaServicoEntrada = { nome: nome.trim(), descricao: descricao.trim() || null }
    try {
      const salva = editando ? await atualizarCategoria(editando.id, dados) : await criarCategoria(dados)
      consulta.recarregar()
      toast({ title: editando ? 'Categoria atualizada' : 'Categoria criada', description: salva.nome })
      limparFormulario(); onSaved()
    } catch (falha) {
      if (falha instanceof ApiError && falha.status === 409) setErro(falha.message)
      else setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar a categoria.')
    } finally { setSalvando(false) }
  }

  async function confirmarExclusao() {
    if (!excluir) return
    setSalvando(true); setErro('')
    try {
      await excluirCategoria(excluir.id)
      consulta.recarregar()
      toast({ title: 'Categoria excluída', description: excluir.nome })
      if (editando?.id === excluir.id) limparFormulario()
      setExcluir(null); onSaved()
    } catch (falha) {
      setErro(falha instanceof ApiError && falha.status === 409 ? falha.message : falha instanceof Error ? falha.message : 'Não foi possível excluir a categoria.')
      setExcluir(null)
    } finally { setSalvando(false) }
  }

  return (
    <>
    <Modal open={open} onClose={onClose} closeDisabled={salvando} title="Categorias de serviços"
      description="Organize os serviços em grupos, como Cabelo, Unhas ou Estética." width="lg">
      <div className="grid gap-6 md:grid-cols-2">
        <section aria-label="Categorias cadastradas">
          <h3 className="mb-3 text-[13px] font-medium text-ink">Categorias cadastradas</h3>
          {consulta.carregando ? <p className="text-xs text-muted">Carregando categorias…</p> : categorias.length === 0 ? (
            <p className="text-xs text-muted">Nenhuma categoria cadastrada.</p>
          ) : <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
            {categorias.map((categoria) => <li key={categoria.id} className="flex items-start justify-between gap-3 px-3.5 py-3">
              <div className="flex min-w-0 gap-2.5"><Tags size={15} className="mt-0.5 shrink-0 text-brand" />
                <div className="min-w-0"><p className="truncate text-xs font-medium text-ink">{categoria.nome}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{categoria.descricao || 'Sem descrição'}</p></div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button variant="ghost" size="sm" icon={<Pencil size={14} />} onClick={() => iniciarEdicao(categoria)}>Editar</Button>
                <IconButton label={`Excluir categoria ${categoria.nome}`} tone="danger" icon={<Trash2 size={15} />} onClick={() => setExcluir(categoria)} />
              </div>
            </li>)}
          </ul>}
        </section>
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-lg border border-line p-4">
          <h3 className="text-[13px] font-medium text-ink">{editando ? 'Editar categoria' : 'Nova categoria'}</h3>
          {(erro || consulta.erro) && <p role="alert" className="text-xs text-danger">{erro || consulta.erro?.message}</p>}
          <Input label="Nome" placeholder="Ex.: Cabelo" value={nome} maxLength={100} onChange={(event) => setNome(event.target.value)} data-autofocus />
          <Textarea label="Descrição" placeholder="Quais serviços pertencem à categoria?" value={descricao} maxLength={500} onChange={(event) => setDescricao(event.target.value)} />
          <div className="flex flex-wrap justify-end gap-2">
            {editando && <Button variant="secondary" size="sm" onClick={limparFormulario}>Cancelar edição</Button>}
            <Button type="submit" size="sm" icon={<Plus size={15} />} loading={salvando}>{editando ? 'Salvar categoria' : 'Criar categoria'}</Button>
          </div>
        </form>
      </div>
    </Modal>
    <ConfirmDialog open={Boolean(excluir)} title="Excluir categoria?" description={excluir ? `A categoria “${excluir.nome}” será removida. Não é possível excluir categorias que ainda tenham serviços vinculados.` : ''} confirmLabel="Excluir categoria" onConfirm={confirmarExclusao} onClose={() => setExcluir(null)} />
    </>
  )
}
export default CategoriasServicoModal
