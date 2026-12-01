import { createContext, useContext } from 'react'
import type { Sessao } from './sessao'

export interface EstadoSessao {
  sessao: Sessao | null
  /** true quando a API recusou o token e o usuario precisa entrar de novo. */
  expirou: boolean
}

export type AcaoSessao =
  | { tipo: 'ENTROU'; sessao: Sessao }
  | { tipo: 'SAIU' }
  | { tipo: 'EXPIROU' }
  | { tipo: 'SINCRONIZOU'; sessao: Sessao | null }

export function sessaoReducer(estado: EstadoSessao, acao: AcaoSessao): EstadoSessao {
  switch (acao.tipo) {
    case 'ENTROU':
      return { sessao: acao.sessao, expirou: false }
    case 'SAIU':
      return { sessao: null, expirou: false }
    case 'EXPIROU':
      return { sessao: null, expirou: estado.sessao !== null || estado.expirou }
    case 'SINCRONIZOU':
      return { sessao: acao.sessao, expirou: acao.sessao ? false : estado.expirou }
  }
}

export interface ValorSessao {
  estado: EstadoSessao
  iniciar: (sessao: Sessao) => void
  sair: () => void
}

export const SessaoContext = createContext<ValorSessao | null>(null)

export function useSessaoContexto() {
  const valor = useContext(SessaoContext)
  if (!valor) throw new Error('useSessaoContexto precisa estar dentro do SessaoProvider.')
  return valor
}

/** Usuario logado, ou null. */
export function useSessao() {
  return useSessaoContexto().estado.sessao
}
