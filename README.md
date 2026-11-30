# Cortex LMS — Etapa 1 (Frontend em Modo de Demonstração)

> **AVISO:** `MODO DE DEMONSTRAÇÃO - DADOS NÃO PERSISTIDOS NO BACKEND`  
> Este repositório contém exclusivamente a **Etapa 1 (Frontend)** da plataforma educacional **Cortex**, construída com **React 19**, **TypeScript**, **Astryx Design System (`@astryxdesign/theme-gothic`)** e **StyleX**.  
> Não há conexão, cliente, chaves ou variáveis do Supabase nesta etapa. Toda a futura integração com Supabase está documentada em [docs/ETAPA_2_BACKEND_SUPABASE_PLANEJAMENTO.md](docs/ETAPA_2_BACKEND_SUPABASE_PLANEJAMENTO.md) e marcada como `PLANEJADO PARA A ETAPA 2 - NÃO IMPLEMENTADO`.

## Tecnologias Utilizadas

- **React 19** + **TypeScript** + **Vite**
- **React Router v7** (roteamento SPA + `vercel.json` pronto para preview na Vercel)
- **Astryx Design System** (`@astryxdesign/core`, `@astryxdesign/theme-gothic`, `@astryxdesign/cli`)
- **StyleX** (`@stylexjs/stylex` + `@stylexjs/unplugin`)
- **Vitest** + **Testing Library** (testes unitários e de integração)

## Arquitetura de Serviços Desacoplada

Todas as páginas e componentes consomem exclusivamente **contratos TypeScript** (`src/services/contracts/`) via `src/services/service-registry.ts`:

```text
Página / Componente -> Hook / Contexto -> Contrato (src/services/contracts) -> Mock*Service (Etapa 1)
```

O `localStorage` (`cortex_demo_state_v1`) é utilizado **somente como persistência temporária de demonstração**, totalmente isolado em `src/services/mock/mock-storage.adapter.ts`.

## Contas Fictícias de Demonstração

Acesse `/demo` ou use a barra superior de demonstração para alternar com 1 clique:

- **Aluno principal:** `aluno@demo.local` (cursos em 100%, 75%, 25% e 0% — conclua a última aula do curso de Arquitetura React 19 para desbloquear um badge ao vivo)
- **Aluna sem matrículas (Empty States):** `camila.aluna@demo.local`
- **Professor:** `professor@demo.local`
- **Administrador:** `admin@demo.local`

## Comandos Disponíveis

```bash
npm install
npm run dev        # Servidor de desenvolvimento Vite
npm run typecheck  # Verificação estrita de tipos TypeScript
npm run lint       # ESLint
npm run test       # Suíte de testes Vitest
npm run build      # Build de produção
```
