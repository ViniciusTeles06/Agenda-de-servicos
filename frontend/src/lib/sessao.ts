export interface Usuario {
  id: number
  nome: string
  email: string
}

export interface Sessao {
  token: string
  usuario: Usuario
}

/** Por que a sessao terminou: o usuario clicou em Sair ou a API recusou o token (401). */
export type MotivoEncerramento = 'saiu' | 'expirou'

/** Evento disparado sempre que a sessao muda. O SessaoProvider escuta e repassa para o reducer. */
export type MudancaSessao =
  | { tipo: 'ENTROU'; sessao: Sessao }
  | { tipo: 'SAIU' }
  | { tipo: 'EXPIROU' }

const CHAVE = 'servicehub:sessao'
export const EVENTO_SESSAO = 'servicehub:sessao'

export function obterSessao(): Sessao | null {
  try {
    const texto = window.localStorage.getItem(CHAVE)
    return texto ? (JSON.parse(texto) as Sessao) : null
  } catch {
    return null
  }
}

function avisar(mudanca: MudancaSessao) {
  window.dispatchEvent(new CustomEvent<MudancaSessao>(EVENTO_SESSAO, { detail: mudanca }))
}

export function salvarSessao(sessao: Sessao) {
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify(sessao))
  } catch {
    // sem localStorage a sessao vale so enquanto a aba estiver aberta
  }

  avisar({ tipo: 'ENTROU', sessao })
}

export function encerrarSessao(motivo: MotivoEncerramento = 'saiu') {
  try {
    window.localStorage.removeItem(CHAVE)
  } catch {
    // nada a remover
  }

  avisar(motivo === 'expirou' ? { tipo: 'EXPIROU' } : { tipo: 'SAIU' })
}

/** Chave usada no localStorage, para sincronizar abas diferentes. */
export const CHAVE_SESSAO = CHAVE
