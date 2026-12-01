# ServiceHub · Agenda de Serviços

Sistema web para negócios que trabalham com hora marcada (salões, barbearias, clínicas de estética e afins). Reúne em um só lugar os serviços oferecidos, a equipe, os clientes, a agenda e o financeiro, e impede que dois atendimentos ocupem o mesmo horário.

Projeto acadêmico desenvolvido em grupo no curso de Ciência da Computação da UNINASSAU.

**Acesse online:** https://servicehub-seven-blush.vercel.app

> O site publicado roda em modo demonstração. Entre com qualquer e-mail e senha válidos para explorar o painel.

## Funcionalidades

| Módulo | O que faz |
| --- | --- |
| Agendamentos | Lista com filtros por status e data, criação, confirmação, conclusão e cancelamento |
| Calendário | Agenda em visão de semana e de mês, com os horários livres e ocupados |
| Serviços | Cadastro com duração, status ativo/inativo e organização por categorias |
| Profissionais | Cadastro, serviços que cada um atende, horários de trabalho e folgas/férias |
| Clientes | Cadastro com busca e endereço preenchido automaticamente pelo CEP |
| Pagamentos | Registro, confirmação e estorno, com resumo do que foi recebido, pendente e estornado |
| Atividades | Histórico das últimas ações feitas no sistema |
| Workspace | Painel inicial com o resumo do dia e configurações do negócio |
| Acesso | Landing page, login e cadastro de conta |

## Tecnologias

**Front-end:** React 19, TypeScript, Vite, Tailwind CSS 4, React Router, Motion e Lucide.

**Back-end** (repositório separado): Java 21, Spring Boot 3, Spring Data JPA, PostgreSQL, Flyway e Swagger.

## Repositórios do projeto

| Parte | Repositório |
| --- | --- |
| Front-end (este) | [ViniciusTeles06/Agenda-de-servicos](https://github.com/ViniciusTeles06/Agenda-de-servicos) |
| Back-end | [lfernandonassau/MBF202602007](https://github.com/lfernandonassau/MBF202602007) |
| Mobile | [ViniciusTeles06/servicehub-mobile](https://github.com/ViniciusTeles06/servicehub-mobile) |

## Como rodar

Pré-requisito: [Node.js](https://nodejs.org) 20 ou mais recente.

```bash
git clone https://github.com/ViniciusTeles06/Agenda-de-servicos.git
cd Agenda-de-servicos/frontend
npm install
npm run dev
```

Depois abra http://localhost:5173 no navegador.

Por padrão o sistema roda em **modo demonstração**: os dados são de exemplo e ficam salvos no próprio navegador, então dá para usar tudo sem o back-end. Qualquer e-mail e senha válidos entram no painel.

Para ligar no back-end, veja a seção [Conectando ao back-end](frontend/README.md#conectando-ao-back-end) no README do front-end.

## Estrutura

```
Agenda-de-servicos/
└── frontend/
    ├── public/            ícones e favicon
    └── src/
        ├── components/    layout (topo, menus) e componentes de interface reutilizáveis
        ├── features/      uma pasta por módulo (agendamentos, clientes, pagamentos...)
        └── lib/           acesso à API, formatação, datas e hooks compartilhados
```

## Equipe

| Integrante | Responsabilidade no front-end |
| --- | --- |
| [Vinicius Teles](https://github.com/ViniciusTeles06) | Estrutura do projeto, layout, acesso, serviços, profissionais e workspace |
| [Heitor Luiz](https://github.com/heitorsiu) | Agendamentos e calendário |
| [Saul Saldanha de Moura](https://github.com/SaulSaldanhadeMoura-spec) | Landing page e configurações do negócio |
| [Farlysson Katzenberg](https://github.com/ziborge) | Clientes |
| [Manoel Davi de Moura](https://github.com/DaviMoura-giithub) | Categorias de serviços e folgas/férias dos profissionais |
| [Maria Clara Lourenço](https://github.com/mariaclarals) | Pagamentos |

## Status

Front-end com todos os módulos concluídos. Integração completa com o back-end em andamento.
