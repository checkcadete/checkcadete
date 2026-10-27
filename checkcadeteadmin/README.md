# Check Cadete Admin

Painel administrativo para gestão de cadetes, desenvolvido com Next.js 16, React 19 e TypeScript.

## Arquitetura

```
┌─────────────────────────────────────────────────────────┐
│                      Frontend                           │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐      │
│  │   Pages     │  │ Components  │  │   Hooks     │      │
│  │  (Routes)   │  │   (UI)      │  │ (Logica)    │      │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘      │
│         │                │                │             │
│         └────────────────┼────────────────┘             │
│                          │                              │
│                    ┌─────▼─────┐                        │
│                    │    Lib    │                        │
│                    │ (Helpers) │                        │
│                    └─────┬─────┘                        │
│                          │                              │
└──────────────────────────┼──────────────────────────────┘
                           │
                    ┌──────▼──────┐
                    │     API     │
                    │  (Backend)  │
                    └─────────────┘
```

## Pre-requisitos

- [Node.js](https://nodejs.org/) >= 18.17
- [npm](https://www.npmjs.com/) >= 9.0
- [Git](https://git-scm.com/)
- [VS Code](https://code.visualstudio.com/) (recomendado)

## Instalacao

1. Clone o repositorio:

```bash
git clone https://github.com/seu-usuario/checkcadeteadmin.git
cd checkcadeteadmin
```

2. Instale as dependencias:

```bash
npm install
```

3. Configure as variaveis de ambiente:

```bash
cp .env.example .env.local
```

4. Edite `.env.local` com suas configuracoes.

5. Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

Acesse [http://localhost:3002](http://localhost:3002).

## Scripts Disponiveis

| Comando                | Descricao                          |
| ---------------------- | ---------------------------------- |
| `npm run dev`          | Inicia servidor de desenvolvimento |
| `npm run build`        | Gera build de producao             |
| `npm run start`        | Executa aplicacao em producao      |
| `npm run lint`         | Verifica codigo com ESLint         |
| `npm run lint:fix`     | Corrige problemas automaticamente  |
| `npm run format`       | Formata todo o codigo              |
| `npm run format:check` | Verifica formatacao                |
| `npm run type-check`   | Verifica tipos TypeScript          |
| `npm run validate`     | Executa todas as verificacoes      |
| `npm run clean`        | Limpa cache do Next.js             |
| `npm run clean:all`    | Limpa tudo (node_modules + .next)  |

## Estrutura de Diretorios

```
checkcadeteadmin/
├── .husky/                 # Git Hooks
│   ├── pre-commit          # Verifica commits
│   └── commit-msg          # Valida mensagem
├── .vscode/                # Configuracoes VS Code
│   ├── settings.json       # Configuracoes do editor
│   ├── extensions.json     # Extensoes recomendadas
│   ├── launch.json         # Configuracoes de debug
│   └── tasks.json          # Tarefas do editor
├── public/                 # Arquivos estaticos
├── src/
│   ├── app/                # Rotas Next.js (App Router)
│   │   ├── layout.tsx      # Layout principal
│   │   └── page.tsx        # Pagina inicial
│   ├── assets/             # Assets do projeto
│   │   └── styles/         # Estilos globais
│   ├── components/         # Componentes React
│   ├── hooks/              # Hooks customizados
│   ├── lib/                # Bibliotecas utilitarias
│   │   └── env.ts          # Validacao de variaveis
│   ├── types/              # Definicoes de tipos
│   │   └── global.d.ts     # Tipos globais
│   └── utils/              # Funcoes utilitarias
├── .env.example            # Template de variaveis
├── .env.development        # Variaveis de desenvolvimento
├── .env.production         # Variaveis de producao
├── commitlint.config.cjs   # Configuracao Commitlint
├── eslint.config.mjs       # Configuracao ESLint
├── next.config.ts          # Configuracao Next.js
├── postcss.config.mjs      # Configuracao PostCSS
├── prettier.config.js      # Configuracao Prettier
├── tailwind.config.ts      # Configuracao Tailwind
└── tsconfig.json           # Configuracao TypeScript
```

## Convencao de Commits

Utilizamos [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

Tipos permitidos:
  feat      Nova funcionalidade
  fix       Correcao de bug
  docs      Documentacao
  style     Estilo de codigo
  refactor  Refatoracao
  perf      Performance
  test      Testes
  build     Build/dependencias
  ci        CI/CD
  chore     Outras alteracoes
  revert    Reverter commit

Exemplos:
  feat(auth): criar tela de login
  fix(users): corrigir paginacao
  refactor(table): melhorar DataTable
  docs: atualizar README
  test(button): adicionar testes
```

## Convencao de Branches

```
main          # Producao
develop       # Desenvolvimento
feature/*     # Novas funcionalidades
fix/*         # Correcoes de bugs
hotfix/*      # Correcoes urgentes
release/*     # Preparacao para release
```

## Variaveis de Ambiente

| Variavel               | Obrigatoria | Descricao             |
| ---------------------- | ----------- | --------------------- |
| `NEXT_PUBLIC_API_URL`  | Sim         | URL da API backend    |
| `NEXT_PUBLIC_APP_NAME` | Sim         | Nome da aplicacao     |
| `AUTH_SECRET`          | Nao         | Chave para sessoes    |
| `DATABASE_URL`         | Nao         | URL do banco de dados |

> **Nota:** Variaveis com prefixo `NEXT_PUBLIC_` sao acessiveis no navegador.
> Variaveis sem prefixo sao apenas server-side.

## Padroes de Desenvolvimento

### Componentes

- Utilizar componentes funcionais com hooks
- Seguir o padrao de arquivos: `ComponentName/index.tsx`
- Exportar componentes como default

### Estilos

- Utilizar Tailwind CSS para estilizacao
- Manter classes utilitarias organizadas
- Utilizar Prettier com plugin do Tailwind

### Tipos

- Definir interfaces/types em `src/types/`
- Utilizar TypeScript em todos os arquivos
- Manter `strict: true` no tsconfig

### Git Hooks

- **pre-commit:** Executa lint-staged (ESLint + Prettier)
- **commit-msg:** Valida mensagem com Commitlint

## Ferramentas

| Ferramenta   | Versao | Proposito                   |
| ------------ | ------ | --------------------------- |
| Next.js      | 16.x   | Framework React             |
| React        | 19.x   | Biblioteca UI               |
| TypeScript   | 5.x    | Tipagem estatica            |
| Tailwind CSS | 4.x    | CSS utilitario              |
| ESLint       | 9.x    | Linting                     |
| Prettier     | 3.x    | Formatacao                  |
| Husky        | 9.x    | Git Hooks                   |
| lint-staged  | 17.x   | Verificacao em staged files |
| Commitlint   | 21.x   | Validacao de commits        |

## Links Uteis

- [Next.js Documentation](https://nextjs.org/docs)
- [React Documentation](https://react.dev)
- [TypeScript Documentation](https://www.typescriptlang.org/docs/)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [Conventional Commits](https://www.conventionalcommits.org/)
- [ESLint Documentation](https://eslint.org/docs/)
- [Prettier Documentation](https://prettier.io/docs/en/)

## Equipe

| Nome | Papel |
| ---- | ----- |
|      |       |

## Licenca

Este projeto e privado e nao pode ser compartilhado externamente.
