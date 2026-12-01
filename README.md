# Cortex LMS — Plataforma Educacional (Produção)

Plataforma completa de ensino e aprendizagem (**LMS**) construída com **React 19**, **TypeScript**, **Astryx Design System (`@astryxdesign/theme-gothic`)**, **StyleX**, **Supabase** (Auth, PostgreSQL com RLS e Storage) e **Vercel** (SPA + Serverless Functions).

## Arquitetura

- **Frontend:** React 19 + TypeScript + Vite + React Router v7 + Astryx Design System (`@astryxdesign/core`)
- **Backend / Banco / Storage:** Supabase Auth + PostgreSQL (Row Level Security, Triggers e RPCs) + Supabase Storage (`course-materials`, `course-thumbnails`, `avatars`)
- **APIs Serverless (Vercel):**
  - `GET /api/health` — Diagnóstico de conectividade com o Supabase e prontidão do schema SQL
  - `POST / PATCH /api/admin/users` — Criação e sincronização administrativa segura de contas usando `SUPABASE_SERVICE_ROLE_KEY`

## Configuração no Supabase

1. No painel do **Supabase** -> **SQL Editor**, execute o script completo e idempotente:
   - [`supabase/migrations/20261201000003_production_backend_hardening.sql`](supabase/migrations/20261201000003_production_backend_hardening.sql)
   - Esse script cria todas as tabelas, índices de chave estrangeira, políticas RLS otimizadas, buckets do Storage, funções agregadas públicas e remove eventuais contas `@demo.local` antigas.
2. Para promover sua conta principal a **Administrador**, cadastre-se em `/cadastro` e execute no **SQL Editor** do Supabase:
   ```sql
   update public.profiles
   set role = 'admin', status = 'active'
   where email = 'seu-email@dominio.com';
   ```

## Variáveis de Ambiente na Vercel

Em **Project Settings -> Environment Variables** na Vercel (Production, Preview e Development), configure:

| Variável | Escopo | Descrição |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Público | URL do projeto Supabase (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Público | Chave pública `anon` ou `publishable` (também aceita `VITE_SUPABASE_PUBLISHABLE_KEY` ou variáveis da integração oficial Supabase-Vercel) |
| `SUPABASE_SERVICE_ROLE_KEY` | Servidor (Vercel) | Chave secreta `service_role` usada exclusivamente pelas funções em `/api/admin/users` (nunca prefixe com `VITE_`) |

> **Importante:** No Vite, variáveis públicas são injetadas durante o `npm run build`. Após adicionar ou alterar variáveis na Vercel, execute um **Redeploy** para gerar o bundle conectado ao seu projeto Supabase.

## Comandos Disponíveis

```bash
npm install
npm run dev        # Ambiente local de desenvolvimento
npm run typecheck  # Verificação estrita de tipos TypeScript
npm run lint       # Verificação ESLint
npm run test       # Suíte de testes automatizados (Vitest)
npm run build      # Build de produção para Vercel
```
