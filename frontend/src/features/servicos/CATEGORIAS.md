# Categorias de serviços

O campo Categoria do formulário envia `categoriaId` junto com nome, descrição e duração. A listagem permite combinar busca, status e categoria antes de paginar.

O botão **Categorias** abre a tela de criação, edição e exclusão. A exclusão só é aceita quando nenhum serviço usa a categoria.

No modo API, o frontend usa `GET/POST /api/categorias-servicos`, `PUT/DELETE /api/categorias-servicos/{id}`. No modo de demonstração, categorias e vínculos ficam no armazenamento local.
