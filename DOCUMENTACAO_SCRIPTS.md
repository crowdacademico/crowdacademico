# 🧰 Scripts e comandos próprios do projeto - CrowdAcadêmico

Todo `npm run` e todo script que **não vem pronto** do Nest, do Vite ou do Playwright: o que faz, onde fica e quando usar.

**Regra:** comando ou script novo é combinado antes e entra neste arquivo na hora.

Os comandos que já vêm das ferramentas (`build`, `start`, `start:dev`, `lint`, `format`, `test`, `dev`, `preview`...) não estão aqui; ver `DOCUMENTACAO_BACKEND.md`, `DOCUMENTACAO_FRONTEND.md` e `DOCUMENTACAO_LINT.md`.

## 📑 Índice

1. [Nest (`nest/`)](#1-nest-nest)
2. [React (`react/`)](#2-react-react)
3. [Testes de ponta a ponta (`testes-e2e/`)](#3-testes-de-ponta-a-ponta-testes-e2e)
4. [Regras do banco (`testes-banco/`)](#4-regras-do-banco-testes-banco)
5. [Revisão do commit (raiz)](#5-revisão-do-commit-raiz)

---

## 1. Nest (`nest/`)

| Comando | Arquivo | O que faz | Quando usar |
|---|---|---|---|
| `npm run start:dev:teste` | `nest/scripts/start-dev-teste.mjs` | Sobe o Nest de desenvolvimento com o pagamento de **teste** (`PAYMENT_PROVIDER=fake`), sem mexer no `nest/.env`. | Testar pagamento sem túnel e sem o Asaas. |
| `npm run tunel` | `nest/scripts/tunel.mjs` | Publica o Nest local no endereço fixo do ngrok (lê `NGROK_AUTHTOKEN`, `NGROK_DOMAIN` e `PORT` do `.env`). | Testar o sandbox do Asaas, que precisa alcançar o webhook. Só em desenvolvimento. |
| `npm run db:codegen` | (kysely-codegen) | Gera `src/commons/database/db.types.generated.ts` a partir do banco do `.env`. | Depois de mudar tabela. Preferir o `gerar-tipos` da seção 4, que não toca no Supabase. |

## 2. React (`react/`)

| Comando | Arquivo | O que faz | Quando usar |
|---|---|---|---|
| `npm run contraste` | `react/scripts/contraste-tokens.mjs` | Mede o contraste WCAG AA (4,5:1) dos pares de cor dos tokens de `1-cores.css`, nos dois temas. Sai com código 1 se algum par reprovar. | Depois de mudar um token de cor. |
| `npm run gerar:enums` | `react/scripts/gerar-enums-do-banco.mjs` | Gera `src/services/constant/type/enums-do-banco.gerado.ts` a partir do `db.types.generated.ts` do Nest. Com `-- --conferir`, só compara. | Sempre que um ENUM do banco mudar, **depois** de regerar os tipos do Nest. |

## 3. Testes de ponta a ponta (`testes-e2e/`)

| Comando | Arquivo | O que faz |
|---|---|---|
| `npm test` | (Playwright) | Roda as quatro suítes. |
| `npm run test:interface` / `test:api` / `test:acessibilidade` / `test:desempenho` | (Playwright) | Roda uma suíte só. |
| `npm run relatorio` | `testes-e2e/relatorio.mjs` | Roda **tudo** (banco, interface, API, axe, desempenho) e grava o relatório com data em `resultados/`. É de lá que saem os números para a banca. `--sem-banco` pula a suíte do banco; `--so-relatorio` só relê a última rodada. |
| `npm run banco` | `testes-e2e/ambiente/banco-local.mjs` | Postgres descartável na porta 5434, montado com 01 a 08 e o seed. Nunca toca no Supabase. |
| (chamado pelo Playwright) | `testes-e2e/ambiente/iniciar-nest.mjs` | Compila e sobe o Nest dos testes na porta 3101, com pagamento e e-mail de teste. |

**Ordem dos testes:**
- O `npm run relatorio` já roda o `npm test` de `testes-banco` antes dos testes de tela: não precisa rodar os dois.
- Rode um de cada vez. Dois ao mesmo tempo disputam as portas do banco descartável e do servidor de teste.
- Se algum código ou documento mudar enquanto o relatório roda, rode `npm test` em `testes-banco` no fim: as suítes 7 e 10 leem a documentação e podem ter conferido a versão de antes.

## 4. Regras do banco (`testes-banco/`)

Suíte das regras do banco, com Postgres em memória (PGlite). Detalhes no `README.md` da pasta.

| Comando | Arquivo | O que faz |
|---|---|---|
| `npm test` | `executar.mjs` | Roda as suítes numeradas de `suites/` e grava o resultado em `resultados/`. |
| `npm run test:gravar-snapshots` | `executar.mjs --gravar` | Regrava `snapshots/*.json`. Só depois de revisar cada diferença. |
| `npm run gerar-tipos` | `gerar-tipos-banco.mjs` | Monta o banco 01 a 08 na porta 5433, roda o kysely-codegen e gera o `db.types.generated.ts` do Nest. A suíte 21 chama este mesmo arquivo. |

`comum.mjs` é o apoio que as suítes importam; não se roda sozinho.

## 5. Revisão do commit (raiz)

| O quê | Arquivo | O que faz |
|---|---|---|
| `prepare` (roda no `npm install` da raiz) | `package.json` | Instala o husky. |
| Gancho do commit | `.husky/pre-commit` | Roda `npx lint-staged`. |
| Regras do lint-staged | `nest/lint-staged.config.mjs` e `react/lint-staged.config.mjs` | ESLint nos arquivos do commit; com mais de 40 arquivos, na pasta `src` inteira. Ver `DOCUMENTACAO_LINT.md`. |

