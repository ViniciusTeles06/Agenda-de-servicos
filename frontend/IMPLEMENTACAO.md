# Implementações do frontend

Este documento resume as alterações de categorias de serviços e de folgas e férias de profissionais, com os contratos usados para integração com a API.

## Serviços e categorias

- O formulário de serviço exige uma categoria e envia seu `categoriaId` ao cadastrar ou editar.
- A listagem combina o filtro de categoria com a busca e o status do serviço.
- A janela de categorias permite listar, criar, editar e excluir categorias. Uma categoria vinculada a um serviço não pode ser excluída; a API responde com conflito nesse caso.
- O frontend usa `GET/POST /api/categorias-servicos` e `PUT/DELETE /api/categorias-servicos/{id}`. O módulo de serviços usa o `categoriaId` nos filtros e nos dados enviados à API.
- No modo de demonstração, as categorias e os vínculos ficam no armazenamento local do navegador.

## Folgas e férias

- Cada profissional tem o botão **Folgas e férias**, que abre um modal no padrão visual de `HorariosModal.tsx`.
- O modal lista os períodos já cadastrados e permite adicionar um período com data de início, data de término e motivo.
- O frontend integra com `GET /api/profissionais/{id}/ausencias` e `POST /api/profissionais/{id}/ausencias`. No modo de demonstração, os dados ficam no armazenamento local.

## Para apresentar

“No frontend, ampliei o módulo de serviços para organizar cada serviço em uma categoria e facilitar a busca com um filtro. Também adicionei, na tela de profissionais, um modal para consultar e cadastrar folgas e férias. As duas funcionalidades seguem o padrão visual do sistema e enviam os dados à API; no modo de demonstração, usam armazenamento local.”
