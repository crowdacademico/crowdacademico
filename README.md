> "Faça funcionar, depois faça certo, depois faça rápido."
>
> *- Kent Beck*

# CrowdAcadêmico

Plataforma de financiamento coletivo para pesquisa acadêmica brasileira. O pesquisador publica uma campanha com meta, orçamento e cronograma, a curadoria aprova, qualquer pessoa apoia por Pix, e o dinheiro vai para o pesquisador ou volta para quem apoiou, conforme o modelo da campanha.

Trabalho de Conclusão de Curso do IFSP, câmpus Birigui.

**Site publicado:** https://crowdacademico-1.onrender.com/

## Tecnologias

| Parte | O que usamos |
|---|---|
| Backend | NestJS 11 e TypeScript, com Kysely para escrever SQL com tipos |
| Banco de dados | PostgreSQL no Supabase, com as regras de acesso no próprio banco (RLS) |
| Frontend | React 19, Vite 8, Tailwind CSS 4 e React Router 8 |
| Pagamento | Asaas, em ambiente de testes (sandbox), por Pix |
| E-mail | Brevo |
| Arquivos e imagens | Supabase Storage |
| Hospedagem | Render, para o site e para o backend |
| Testes | PGlite para as regras do banco, Playwright e axe-core para telas, API e acessibilidade, Jest no backend |

Outras bibliotecas do backend: `@nestjs/jwt` (login), `bcrypt` (senha), `@nestjs/throttler` (limite de tentativas), `helmet` (cabeçalhos de segurança), `@nestjs/schedule` (tarefas automáticas), `class-validator` (validação dos dados), `@nestjs/swagger` (documentação da API), `nodemailer` (e-mail), `@aws-sdk/client-s3` (arquivos), `sharp` (imagens) e `google-auth-library` (entrar com o Google).

## Como rodar

O passo a passo completo está em `.Tutorial-rodar-projeto.md`. Em resumo:

1. Montar o banco com os arquivos `01` a `08` de `arquivos_banco_dados/`, em ordem.
2. Backend: em `nest/`, `npm ci`, criar o `nest/.env` a partir do `nest/.env.example` e `npm run start:dev`.
3. Site: em `react/`, `npm ci` e `npm run dev`.

Contas de demonstração, todas com a senha `DevTcc123!`: `admin@crowdacademico.com.br`, `curador@crowdacademico.com.br`, `moderador@crowdacademico.com.br` e `pesquisador@crowdacademico.com.br`.

## Comandos mais usados

| Pasta | Comando | O que faz |
|---|---|---|
| `nest/` | `npm run start:dev` | Sobe o backend com o Asaas de testes |
| `nest/` | `npm run start:dev:teste` | Sobe o backend com o pagamento de teste, sem Asaas, para pagar e rodar as tarefas pelo Campo de Testes |
| `react/` | `npm run dev` | Sobe o site |
| `testes-banco/` | `npm test` | Testa as regras do banco, sem tocar no Supabase |
| `testes-e2e/` | `npm run relatorio` | Roda todos os testes e grava o relatório em `resultados/` |

A lista completa está em `DOCUMENTACAO_SCRIPTS.md`.

## Documentação

| Documento | Assunto |
|---|---|
| `DOCUMENTACAO_BACKEND.md` | Arquitetura do Nest, login, segurança, tarefas automáticas e rotas |
| `DOCUMENTACAO_FRONTEND.md` | Estrutura do React, telas, componentes e acessibilidade |
| `DOCUMENTACAO_BD.md` | Tabelas, regras de acesso (RLS), regras de negócio no banco e o seed |
| `DOCUMENTACAO_FINANCEIRO.md` | Pagamento, repasse, devolução e o que fazer quando algo falha |
| `DOCUMENTACAO_ERRCODE.md` | Os códigos de erro próprios do banco |
| `DOCUMENTACAO_LINT.md` | Regras de código, checagem no commit e o que o git ignora |
| `DOCUMENTACAO_SCRIPTS.md` | Todos os comandos do projeto |
| `MATRIZ-RASTREABILIDADE-RF.md` | Onde cada requisito funcional está implementado |

## Perguntas rápidas

**Onde ficam as regras de negócio?** A maior parte, no banco: funções e gatilhos em `05_regras_negocio.sql`, e quem pode ver ou mudar cada dado nas políticas de `04_rls_policies.sql`. O backend autentica, valida os dados e conversa com o provedor de pagamento.

**Como funciona o login?** A senha é guardada com bcrypt. O login gera um token de acesso (JWT) que vale 15 minutos e uma sessão que se renova sozinha, trocando de código a cada renovação. Também dá para entrar com o Google.

**Como o dinheiro anda?** Quem apoia paga por Pix no Asaas, e o Asaas avisa o sistema. Quando a campanha termina, o dinheiro vai para o pesquisador, ou volta para quem apoiou, no modelo tudo-ou-nada que não bateu a meta. Tarefas automáticas fazem o repasse e a devolução, e o Asaas pergunta ao sistema antes de cada saída de dinheiro.

**É dinheiro de verdade?** Não. O Asaas está em ambiente de testes, e as pessoas e campanhas da demonstração são fictícias.

**Como foi testado?** As regras do banco, com PGlite (`testes-banco/`). Telas, API, acessibilidade e desempenho, com Playwright e axe-core (`testes-e2e/`). Partes do backend, com Jest. O `npm run relatorio` roda tudo.

**Quais são os papéis?** Administrador, moderador, revisor, suporte, curador, pesquisador e usuário. O que cada um pode fazer está em `DOCUMENTACAO_BD.md`, seção [01-B-1].

## Estrutura de pastas

```
arquivos_banco_dados/   o banco, do 01 (tabelas) ao 08, e o seed de demonstração no 07
nest/src/               o backend, um módulo numerado por assunto
react/src/              o site: components, services e views, com o mesmo número do módulo do Nest
testes-banco/           testes das regras do banco
testes-e2e/             testes de tela, API, acessibilidade e desempenho
```

Os módulos do Nest seguem a ordem de uso, em cinco grupos:

1. Identidade: 1 usuário, 2 papel e permissão, 3 login, 4 e-mail, 5 termo de uso, 6 perfil de pesquisador, 7 link acadêmico.
2. Catálogos: 8 área do conhecimento, 9 tipo de link, 10 motivo de denúncia, 11 configurações.
3. Campanha: 12 campanha, 13 orçamento, 14 cronograma, 15 atualização, 16 seguir, 17 comentário, 18 recompensa, 19 denúncia, 20 pedido de encerramento, 21 histórico de rejeição.
4. Financeiro: 22 contribuição, 23 pagamento, 24 conta de recebimento, 25 revisão de pagamentos.
5. Uso geral: 26 arquivo, 27 notificação, 28 log de auditoria, 29 dashboard, e o 30, Campo de Testes, que só existe fora de produção.

Dentro de cada módulo, um arquivo por ação: `controllers/<nome>.controller.<ação>.ts` e `service/<nome>.service.<ação>.ts`, com os dados de entrada e saída em `dto/`.

## Convenções

- **Banco:** tabelas e colunas em `snake_case` minúsculo, sem prefixo. Restrições com nome em maiúsculas e entre aspas (`"PK_..."`, `"FK_..."`, `"UK_..."`, `"CK_..."`), índices em `idx_...`.
- **Documentação:** descreve o sistema como ele é hoje, sem histórico nem datas: o que faz, por que é assim e o que fica de fora. Cada documento começa com um índice.
- **Branches:** cada tarefa numa branch própria, que entra na `main` por pull request depois de testada.
