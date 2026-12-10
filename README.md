# CRM

CRM SaaS independente, derivado da base funcional do projeto Ecojoi CRM e simplificado para o escopo visual aprovado.

## Escopo de navegação

O menu principal contém somente:
- Painel Principal
- Leads
- Contatos
- Oportunidades
- Atendimentos
- Automações
- Campanhas
- Relatórios
- Financeiro
- Configurações

As telas e rotinas de apoio permanecem disponíveis apenas quando necessárias ao fluxo principal. Módulos de ERP, auditoria independente, relacionamento e operações comerciais extensas não fazem parte da navegação deste produto.

## Base técnica
- Next.js 16, React 19 e TypeScript
- Supabase Auth e PostgreSQL
- Row Level Security (RLS)
- Controle de acesso por perfil (RBAC)
- Isolamento de dados por empresa
- APIs para leads, contatos, oportunidades, atendimento, automações, campanhas, relatórios e financeiro

## Configuração local

\`\`\`bash
cp .env.example .env.local
pnpm install
pnpm dev
\`\`\`

Configure no mínimo:
\`\`\`env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
\`\`\`

A chave \`SUPABASE_SERVICE_ROLE_KEY\`, quando necessária para operações administrativas no servidor, nunca deve ser exposta ao navegador nem receber prefixo \`NEXT_PUBLIC_\`.

## Banco de dados

Aplique em ordem os arquivos de \`database/migrations\` e a migração de equipe em \`supabase/migrations\`. Não execute migrações em uma base de produção compartilhada com o CRM original. Este repositório deve utilizar um projeto Supabase e credenciais próprios.

## Verificações

\`\`\`bash
pnpm typecheck
pnpm test
pnpm build
\`\`\`

## Segurança e publicação

- O CRM original não é alterado por este repositório.
- Não copie dados pessoais, conversas, tokens ou credenciais do ambiente Ecojoi.
- Configure um projeto Supabase separado antes de cadastrar usuários ou dados reais.
- Integrações WhatsApp, Meta e n8n exigem credenciais próprias do novo ambiente.
- A publicação em produção exige configurar variáveis, banco, storage, webhooks e domínio do novo CRM.
