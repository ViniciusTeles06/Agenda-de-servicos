import { useSyncExternalStore } from 'react';
import { agendamentosStore } from '../store/agendamentosStore';
import type { AgendamentoDetalhado, Catalogos } from '../types';

const obterDetalhados = (): readonly AgendamentoDetalhado[] => agendamentosStore.obterEstado().detalhados;

/** Lista (sempre atualizada) de agendamentos já cruzados com cliente, profissional e serviço. */
export function useAgendamentosDetalhados(): readonly AgendamentoDetalhado[] {
  return useSyncExternalStore(agendamentosStore.assinar, obterDetalhados, obterDetalhados);
}

const obterCatalogos = (): Catalogos => agendamentosStore.obterEstado().catalogos;

/** Clientes, profissionais e serviços (da API quando ela está ligada; senão, dados demonstrativos). */
export function useCatalogos(): Catalogos {
  return useSyncExternalStore(agendamentosStore.assinar, obterCatalogos, obterCatalogos);
}