import { ArrowLeft, Mail, Phone } from 'lucide-react'
import { Link, useParams } from 'react-router'
import PageHeader from '../../components/layout/PageHeader'
import Avatar from '../../components/ui/Avatar'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'
import { formatarTelefone } from '../../lib/formatters'
import { useConsulta } from '../../lib/useConsulta'
import { DIAS_SEMANA, formatarHorasSemana, minutosPorSemana } from './horarios'
import { listarAusencias, listarDisponibilidades, obterProfissional } from './profissionaisApi'

function formatarData(data: string) {
  const [ano, mes, dia] = data.split('-')
  return `${dia}/${mes}/${ano}`
}

/** Detalhes de um profissional: rota /app/profissionais/:id */
function ProfissionalDetalhePage() {
  const { id } = useParams()
  const profissionalId = Number(id)

  const profissional = useConsulta(obterProfissional, profissionalId)
  const horarios = useConsulta(listarDisponibilidades, profissionalId)
  const ausencias = useConsulta(listarAusencias, profissionalId)

  const dados = profissional.dados
  const titulo = dados?.nome ?? 'Profissional'

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <PageHeader
        breadcrumb={[
          { label: 'Workspace', to: '/app' },
          { label: 'Profissionais', to: '/app/profissionais' },
          { label: titulo },
        ]}
        title={titulo}
        description="Contato, serviços, horários de trabalho e folgas."
        actions={
          <Link
            to="/app/profissionais"
            className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-brand"
          >
            <ArrowLeft aria-hidden="true" size={15} strokeWidth={1.6} />
            Voltar para a lista
          </Link>
        }
      />

      {profissional.carregando && !dados ? (
        <Card className="px-6 py-16 text-center text-sm text-muted" aria-busy="true">
          Carregando profissional…
        </Card>
      ) : profissional.erro || !dados ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <p className="text-sm font-medium text-ink">Não foi possível carregar este profissional</p>
          <p className="max-w-sm text-xs text-muted">{profissional.erro?.message ?? 'Profissional não encontrado.'}</p>
          <Button variant="secondary" size="sm" onClick={profissional.recarregar}>
            Tentar de novo
          </Button>
        </Card>
      ) : (
        <>
          <Card className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <Avatar name={dados.nome} />
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="flex items-center gap-2 text-ink">
                  <Mail aria-hidden="true" size={14} strokeWidth={1.6} className="text-muted" />
                  {dados.email}
                </span>
                <span className="flex items-center gap-2 text-muted">
                  <Phone aria-hidden="true" size={14} strokeWidth={1.6} />
                  {dados.telefone ? formatarTelefone(dados.telefone) : 'Telefone não informado'}
                </span>
              </div>
            </div>
            <StatusBadge tone={dados.ativo ? 'success' : 'neutral'}>{dados.ativo ? 'Ativo' : 'Inativo'}</StatusBadge>
          </Card>

          <section aria-labelledby="titulo-servicos">
            <Card className="p-6">
              <h2 id="titulo-servicos" className="mb-3 text-sm font-semibold text-ink">
                Serviços que atende
              </h2>
              {dados.servicos.length === 0 ? (
                <p className="text-sm text-muted">Nenhum serviço vinculado.</p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {dados.servicos.map((servico) => (
                    <li key={servico.id} className="rounded-full border border-line px-3 py-1 text-xs text-ink">
                      {servico.nome}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <section aria-labelledby="titulo-horarios">
              <Card className="h-full p-6">
                <h2 id="titulo-horarios" className="mb-1 text-sm font-semibold text-ink">
                  Horários de trabalho
                </h2>
                {horarios.dados && <p className="mb-3 text-xs text-muted">{formatarHorasSemana(minutosPorSemana(horarios.dados))}</p>}
                {horarios.carregando && !horarios.dados ? (
                  <p className="text-sm text-muted">Carregando…</p>
                ) : horarios.erro ? (
                  <p role="alert" className="text-sm text-danger">{horarios.erro.message}</p>
                ) : !horarios.dados?.length ? (
                  <p className="text-sm text-muted">Nenhum horário cadastrado.</p>
                ) : (
                  <ul className="flex flex-col gap-1.5 text-sm">
                    {horarios.dados.map((item) => (
                      <li key={`${item.diaSemana}-${item.horaInicio}`} className="flex justify-between gap-4">
                        <span className="text-ink">{DIAS_SEMANA.find((dia) => dia.valor === item.diaSemana)?.nome}</span>
                        <span className="text-muted tabular-nums">
                          {item.horaInicio} às {item.horaFim}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </section>

            <section aria-labelledby="titulo-folgas">
              <Card className="h-full p-6">
                <h2 id="titulo-folgas" className="mb-3 text-sm font-semibold text-ink">
                  Folgas e férias
                </h2>
                {ausencias.carregando && !ausencias.dados ? (
                  <p className="text-sm text-muted">Carregando…</p>
                ) : ausencias.erro ? (
                  <p role="alert" className="text-sm text-danger">{ausencias.erro.message}</p>
                ) : !ausencias.dados?.length ? (
                  <p className="text-sm text-muted">Nenhuma folga ou férias cadastrada.</p>
                ) : (
                  <ul className="flex flex-col gap-2 text-sm">
                    {ausencias.dados.map((item) => (
                      <li key={item.id} className="flex flex-col">
                        <span className="text-ink tabular-nums">
                          {formatarData(item.dataInicio)} a {formatarData(item.dataFim)}
                        </span>
                        <span className="text-xs text-muted">{item.motivo}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

export default ProfissionalDetalhePage
