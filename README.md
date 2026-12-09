# RS Eletrotécnica

Site institucional responsivo e painel administrativo inicial para gestão de clientes e ordens de serviço.

## Tecnologias
React 19, TypeScript, Vite, Supabase Auth e PostgreSQL com Row Level Security.

## Executar localmente
1. Use Node.js 20.19+ ou 22.12+.
2. Execute `npm install`.
3. Copie `.env.example` para `.env`.
4. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` com os dados do projeto `rs-site`.
5. Execute `npm run dev`.
6. Valide com `npm run build`.

## Supabase
O projeto `rs-site` já possui as tabelas `profiles`, `clients`, `equipment`, `work_orders` e `work_order_materials`, índices, triggers de atualização e políticas RLS. O arquivo `supabase/schema.sql` documenta o esquema aplicado.

### Criar o primeiro administrador
1. No Supabase Dashboard, abra Authentication > Users e crie um usuário com e-mail e senha.
2. Copie o UUID desse usuário.
3. No SQL Editor execute, substituindo o UUID e nome:

```sql
insert into public.profiles (id, full_name, role, active)
values ('UUID_DO_USUARIO', 'Administrador RS', 'admin', true);
```

O primeiro perfil é criado pelo SQL Editor porque ainda não existe um administrador autorizado. Depois disso, o painel permite login, cadastro de clientes, abertura de OS e atualização de status.

## Incluído nesta versão
- Site institucional, serviços, contatos e CTA de orçamento via WhatsApp.
- Login administrativo com Supabase Auth.
- Dashboard com indicadores de clientes e ordens.
- Cadastro de clientes.
- Abertura de ordens e atualização de status.
- RLS em todas as tabelas públicas.

## Segurança
Use apenas a publishable key no frontend. Nunca exponha `service_role` ou chaves secretas. As tabelas de operação só permitem acesso a usuários autenticados com perfil ativo. O formulário de orçamento abre uma conversa no WhatsApp e não grava leads no banco.

## Próximas evoluções
CRUD completo de equipamentos e materiais, atribuição de técnicos, controle de horas/custos, anexos privados, assinatura digital, relatórios e publicação em domínio definitivo.

Contato: rseletrotecnica13@gmail.com | (11) 93949-9304
