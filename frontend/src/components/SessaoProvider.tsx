import { useCallback, useEffect, useMemo, useReducer } from 'react'
import type { ReactNode } from 'react'
import { CHAVE_SESSAO, EVENTO_SESSAO, encerrarSessao, obterSessao, salvarSessao } from '../lib/sessao'
import type { MudancaSessao, Sessao } from '../lib/sessao'
import { SessaoContext, sessaoReducer } from '../lib/sessaoContext'

/** Guarda a sessao com useReducer e entrega para o app inteiro pela Context API. */
function SessaoProvider({ children }: { children: ReactNode }) {
  const [estado, dispatch] = useReducer(sessaoReducer, undefined, () => ({
    sessao: obterSessao(),
    expirou: false,
  }))

  useEffect(() => {
    // Mudancas feitas por qualquer parte do app (login, botao Sair, 401 da API)
    const aoMudar = (evento: Event) => dispatch((evento as CustomEvent<MudancaSessao>).detail)

    // Login ou logout feito em outra aba do navegador
    const aoMudarOutraAba = (evento: StorageEvent) => {
      if (evento.key === CHAVE_SESSAO) dispatch({ tipo: 'SINCRONIZOU', sessao: obterSessao() })
    }

    window.addEventListener(EVENTO_SESSAO, aoMudar)
    window.addEventListener('storage', aoMudarOutraAba)

    return () => {
      window.removeEventListener(EVENTO_SESSAO, aoMudar)
      window.removeEventListener('storage', aoMudarOutraAba)
    }
  }, [])

  const iniciar = useCallback((sessao: Sessao) => salvarSessao(sessao), [])
  const sair = useCallback(() => encerrarSessao('saiu'), [])
  const valor = useMemo(() => ({ estado, iniciar, sair }), [estado, iniciar, sair])

  return <SessaoContext.Provider value={valor}>{children}</SessaoContext.Provider>
}

export default SessaoProvider
