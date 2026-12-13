
# Radiadores Pinheiro — Frontend

Interface web do sistema de gestão operacional da oficina Radiadores Pinheiro.

## Tecnologias

- React 19 + Vite 8
- TypeScript
- Tailwind CSS v3
- Recharts
- Axios
- React Router DOM
- TanStack Query (cache de dados da API)

## Pré-requisitos

- Node.js 22.22.2+ (linha 22), 24.15+ (linha 24), ou 26+, compatível com as ferramentas de teste
- npm

## Instalação
```bash
git clone https://github.com/BryanPinheiro77/Radiadores-pinheiro-frontend
cd Radiadores-pinheiro-frontend
npm install --legacy-peer-deps
```

## Configuração

Crie um arquivo `.env` na raiz do projeto:
```env
VITE_API_URL=http://localhost:8080
```

Em produção aponta para a URL do backend no Railway.

## Rodando localmente
```bash
npm run dev
```

Acessa em `http://localhost:5173`

## Build para produção
```bash
npm run build
```

## Cache e atualização dos dados

Dashboard, produtos, vendas, despesas, relatórios e categorias usam TanStack Query.
Os dados ficam em memória durante a navegação: por **1 minuto**, retornar a uma
consulta já carregada não faz outra requisição. Depois disso, voltar à tela,
à janela ou à conexão pode buscar uma versão atualizada em segundo plano,
mantendo os dados anteriores visíveis. Consultas sem uso são removidas após
**15 minutos**. Recarregar a página começa um cache novo.

As chaves separam páginas, ordenação, busca, categoria e período. A busca por
descrição de despesas continua limitada à página carregada e não faz outra
requisição. Os filtros de período e categoria são aplicados pelo botão Filtrar.

Gravações bem-sucedidas invalidam os dados relacionados automaticamente:

| Alteração | Consultas invalidadas |
|---|---|
| Produto | Produtos (incluindo catálogo de vendas), dashboard, relatórios |
| Venda | Vendas, produtos, dashboard, relatórios |
| Despesa | Despesas, dashboard, relatórios |
| Categoria de produto | Categorias, produtos, vendas, dashboard, relatórios |
| Categoria de despesa | Categorias de despesas, despesas, dashboard, relatórios |

As consultas visíveis são atualizadas; as demais serão revalidadas ao abrir a
tela. Requisições antigas são canceladas antes da invalidação, para não substituir
dados novos por uma resposta anterior à gravação. Falhas de gravação preservam o
cache. Em vendas, o catálogo completo de produtos só é carregado ao abrir Nova
venda e pode ser reutilizado ao reabrir o formulário.

O cache é limpo no login, logout, expiração do token e quando outra aba altera a
sessão. Os dados da API não são persistidos no armazenamento do navegador.
Não há atualização em tempo real entre usuários: a revalidação em segundo plano
é o mecanismo para buscar alterações feitas fora desta aba.

Todos os cards do dashboard continuam vindo da mesma requisição de resumo.
O backend pode reaproveitar separadamente receitas, despesas, análise de vendas
e estoque: a invalidação do resumo no frontend não exige recalcular cada grupo
no banco. Ao criar uma venda, a listagem de despesas no frontend permanece no
cache e o backend preserva seu bloco de despesas.

A tela de relatórios usa uma única requisição a `/api/reports/summary`, em vez
de quatro chamadas separadas. O relatório é gerado ao clicar em Gerar relatório;
repetir o mesmo período enquanto o resultado está recente reutiliza os dados.
Períodos diferentes têm chaves distintas. Alterações relacionadas invalidam os
relatórios e revalidam o relatório visível em segundo plano. Ao mudar de período,
o conteúdo anterior permanece visível enquanto a nova consulta termina.

O endpoint consolidado precisa estar publicado no backend antes do deploy desta
versão do frontend. Os endpoints anteriores continuam disponíveis no backend.

## Carregamento das telas

Dashboard, produtos, vendas, despesas, reposição e relatórios exibem skeletons
com o formato de seus cards e listas enquanto aguardam dados pela primeira vez.
Eles não exibem valores financeiros zerados como se já fossem resultados.
As atualizações em segundo plano mantêm o conteúdo já carregado visível.

Os skeletons possuem indicação acessível de carregamento e só animam quando o
navegador não sinaliza preferência por movimento reduzido. Eles não fazem
requisições adicionais e não introduzem um tempo mínimo de espera.

## Verificação

```bash
npm test
npm run lint
npm run build
```

Os testes usam uma API simulada e verificam navegação com reaproveitamento de
dados, filtros e paginação, carregamento sob demanda do catálogo, revalidação ao
retornar à janela, falhas, invalidação após gravações e isolamento entre sessões.

## Deploy

O projeto é hospedado na **Vercel**. O deploy é automático a cada push na branch `main`.

## Estrutura do projeto
```
src/
├── api/
│   └── axios.ts          # Instância do Axios com interceptor JWT
├── assets/
│   └── logo-radiadores.jpg
├── components/
│   └── layout/
│       ├── Layout.tsx    # Layout base com sidebar
│       └── Sidebar.tsx   # Navegação lateral
├── pages/
│   ├── Login.tsx         # Autenticação
│   ├── Dashboard.tsx     # Painel principal com gráficos
│   ├── Produtos.tsx      # Gestão de estoque
│   ├── Vendas.tsx        # Registro de vendas e serviços
│   ├── Despesas.tsx      # Controle de despesas
│   ├── Reposicao.tsx     # Pedidos de reposição com PDF
│   ├── Precificacao.tsx  # Calculadora de precificação
│   └── Relatorios.tsx    # Relatórios com filtros e gráficos
├── routes/
│   └── PrivateRoute.tsx  # Proteção de rotas autenticadas
├── types/
│   └── index.ts          # Interfaces TypeScript
└── App.tsx               # Rotas da aplicação
```

## Funcionalidades

- **Login** com autenticação JWT
- **Dashboard** com indicadores do mês, gráfico de faturamento vs despesas e saldo acumulado
- **Produtos** com busca por nome, filtro por categoria e controle de estoque mínimo
- **Vendas** com suporte a produtos e serviços, desconto em R$ ou %, custo de serviço opcional
- **Despesas** com filtro por período, categoria e descrição, suporte a despesas únicas, recorrentes e parceladas
- **Reposição de estoque** com sugestões automáticas, pedidos manuais e geração de PDF
- **Precificação** com cálculo de markup e margem
- **Relatórios** com filtros por período, gráficos por produto e categoria

## Variáveis de ambiente

| Variável | Descrição |
|----------|-----------|
| `VITE_API_URL` | URL base da API backend |

---

## 👥 Time

- **Bryan Pinheiro** — [@BryanPinheiro77](https://github.com/BryanPinheiro77)
- **Luiz Fernando** — [@LuizFernandoReisFranca](https://github.com/luizfernandoreisfranca)

---

## ⚖️ Licença

Este projeto está licenciado sob a [MIT License](LICENSE).
