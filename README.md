# RS Eletrotécnica — Site institucional + gestão de OS

Projeto responsivo em React + TypeScript + Vite, com site público e área administrativa.

## Requisitos
- Node.js 20.19+ ou 22.12+
- npm

## Executar localmente
```bash
npm install
npm run dev
```
Abra o endereço mostrado pelo Vite (normalmente http://localhost:5173).

## Build de produção
```bash
npm run build
npm run preview
```

## O que já está incluído
- Site institucional com apresentação, serviços, diferenciais e formulário de orçamento via WhatsApp.
- Contatos oficiais: rseletrotecnica13@gmail.com e (11) 93949-9304.
- Área administrativa responsiva.
- Dashboard com indicadores.
- Cadastro de clientes e novas ordens de serviço.
- Consulta e filtro de OS, atualização de status, técnico, horários e valores.
- Cadastro de equipamentos de demonstração.
- Consulta de materiais lançados nas OS.
- Relatório e exportação CSV.
- Impressão da OS / salvar como PDF pelo navegador.
- Modo demonstração com dados guardados no localStorage.

## Integração Supabase (ainda não conectada)
1. Crie um projeto Supabase exclusivo para a RS Eletrotécnica.
2. Copie `.env.example` para `.env`.
3. Preencha:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (publishable/anon key pública do projeto)
4. No SQL Editor do projeto, revise e execute `supabase/schema.sql`.
5. Em Authentication > Users, crie o usuário administrador.
6. Insira o perfil correspondente na tabela `profiles` usando o UUID do usuário e role `admin`.
7. Configure as URLs permitidas de autenticação para localhost e domínio de produção.
8. Faça o deploy e configure as mesmas variáveis no ambiente da hospedagem.

**Importante:** a tela administrativa atual é uma interface funcional de demonstração. O cliente Supabase é inicializado quando as variáveis existem, mas as operações CRUD ainda usam localStorage. Antes de uso real, conectar as operações da interface às tabelas, implementar verificação de sessão persistente e controle de permissões por perfil. Não inserir dados reais de clientes até essa etapa estar concluída.

## Segurança
- Nunca colocar `service_role` ou secret key em variáveis `VITE_`.
- Usar apenas publishable/anon key no navegador.
- O SQL habilita RLS nas tabelas e restringe acesso a usuários autenticados.
- O SQL inicial permite que qualquer usuário autenticado da instância acesse os dados. Para uma equipe com diferentes níveis de acesso, implementar políticas por função/perfil antes de criar usuários adicionais.
- O formulário público abre o WhatsApp com os dados preenchidos; não grava automaticamente leads no banco.

## Estrutura
```text
src/
  App.tsx
  lib.ts
  main.tsx
  styles.css
supabase/
  schema.sql
```

## Próximas etapas recomendadas
1. Criar projeto Supabase e configurar as variáveis.
2. Implementar CRUD remoto e sincronização com Supabase.
3. Implementar upload privado de fotos e documentos.
4. Implementar assinatura digital do cliente e PDF completo da OS.
5. Configurar domínio e publicar em produção.
