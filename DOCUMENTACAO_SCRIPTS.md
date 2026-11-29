# 🧰 Scripts e comandos próprios do projeto - CrowdAcadêmico

Todo `npm run` e todo script que **não vem pronto** do Nest, do Vite ou do Playwright: o que faz, onde fica e quando usar.

**Regra:** comando ou script novo só com o Lucas sabendo, e entra neste arquivo na hora.

Os comandos que já vêm das ferramentas (`build`, `start`, `start:dev`, `lint`, `format`, `test`, `dev`, `preview`...) não estão aqui; ver `DOCUMENTACAO_BACKEND.md`, `DOCUMENTACAO_FRONTEND.md` e `DOCUMENTACAO_LINT.md`.

---

## 1. Nest (`nest/`)

| Comando | Arquivo | O que faz | Quando usar |
|---|---|---|---|
| `npm run start:dev:teste` | `nest/scripts/start-dev-teste.mjs` | Sobe o Nest de desenvolvimento com o pagamento de **teste** (`PAYMENT_PROVIDER=fake`), sem mexer no `nest/.env`. | Testar pagamento sem túnel e sem o Asaas. |
| `npm run tunel` | `nest/scripts/tunel.mjs` | Publica o Nest local no endereço fixo do ngrok (lê `NGROK_AUTHTOKEN`, `NGROK_DOMAIN` e `PORT` do `.env`). | Testar o sandbox do Asaas, que precisa alcançar o webhook. Só em desenvolvimento. |
| `npm run seed:imagens` | `nest/scripts/subir-imagens-seed.mjs` | Envia as capas e as fotos de atualização do seed (`informacoes/Imagens/imagens-seed`) para o bucket, nas chaves que o `07_seed_dados.sql` grava. | Uma vez depois de recriar o banco. Rodar de novo só sobrescreve. |
| `npm run db:codegen` | (kysely-codegen) | Gera `src/commons/database/db.types.generated.ts` a partir do banco do `.env`. | Depois de mudar tabela. Preferir o `gerar-tipos` da seção 4, que não toca no Supabase. |
| `npm run db:migrate` | `nest/src/commons/database/aplicar-migrations.script.ts` | Registra na tabela `schema_migrations` quais arquivos 01 a 08 já rodaram em qual banco (hash SHA-256). Para se um arquivo já aplicado mudou. | Ao montar ou conferir um banco. |
| `npm run db:migrate:adotar` | o mesmo, com `--adotar` | Marca como aplicados os arquivos de um banco que já existia, sem rodar nada. | Uma vez, num banco montado à mão antes do registro existir. |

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

## 4. Regras do banco (`informacoes/testes-banco/`)

Suíte das regras do banco, com Postgres em memória (PGlite). Detalhes no `README.md` da pasta.

| Comando | Arquivo | O que faz |
|---|---|---|
| `npm test` | `executar.mjs` | Roda as suítes numeradas (`1-...mjs` a `71-...mjs`) e grava o resultado em `resultados/`. |
| `npm run test:com-atualizar` | `executar.mjs --com-atualizar` | O mesmo, aplicando também o `ATUALIZAR O SUPABASE.sql` por cima. |
| `npm run test:gravar-snapshots` | `executar.mjs --gravar` | Regrava `snapshots/*.json`. Só depois de revisar cada diferença. |
| `npm run gerar-tipos` | `gerar-tipos-banco.mjs` | Monta o banco 01 a 08 na porta 5433, roda o kysely-codegen e gera o `db.types.generated.ts` do Nest. A suíte 21 chama este mesmo arquivo. |

`comum.mjs` é o apoio que as suítes importam; não se roda sozinho.

### 4.1 Ferramentas avulsas (`informacoes/testes-banco/ferramentas/`)

Rodadas com `node ferramentas/<arquivo>`. Não entram no `npm test`.

| Arquivo | Para que serve |
|---|---|
| `valores-escritos-react.mjs` | Confere a regra DS-01 (zero valor escrito direto no código) em `react/src`. |
| `tailwind-x-css.mjs` | Acha elemento em que uma classe nossa e uma do Tailwind mexem na mesma propriedade. |
| `guia-estilo-cobertura.mjs` | Lista as classes usadas no painel que não aparecem no Guia de Estilo. |
| `comentarios-historicos.mjs` | Acha comentário "de história" (datas, "antes era...") para limpar. |
| `quem-ve-dado-de-outro.mjs` | Banco em modo produção: quantas linhas de outras pessoas cada papel enxerga. |
| `comparar-quem-ve-o-que.mjs` / `comparar-escritas.mjs` / `medir-chamadas-de-policy.mjs` | Provas da otimização das policies (`(SELECT ...)`). Já usadas. |
| `renumerar-rf-codigo.mjs` / `renumerar-rf-v10-v11.mjs` / `rf-conferir-agrupado.mjs` | Renumeração das citações de RF no código (V10 e V11). Já usadas. |

## 5. Revisão do commit (raiz)

| O quê | Arquivo | O que faz |
|---|---|---|
| `prepare` (roda no `npm install` da raiz) | `package.json` | Instala o husky. |
| Gancho do commit | `.husky/pre-commit` | Roda `npx lint-staged`. |
| Regras do lint-staged | `nest/lint-staged.config.mjs` e `react/lint-staged.config.mjs` | ESLint nos arquivos do commit; com mais de 40 arquivos, na pasta `src` inteira. Ver `DOCUMENTACAO_LINT.md`. |

---

## 6. A decidir: scripts soltos de auditorias passadas

Não têm `npm run` nem estão documentados em outro lugar. Ficam listados aqui até o Lucas decidir o destino (manter, `HISTORICO` ou `arquivo morto`).

| Onde | O quê |
|---|---|
| `informacoes/testes-banco/_aud-*.mjs` (22 arquivos) | Sondagens e simulações do Supabase de auditorias de outubro e novembro (Grupos Y a BX). Só leitura, uma vez cada. |
| `informacoes/testes-banco/_e2e-*.cjs` (3 arquivos) | Ponta a ponta antigos (Pix falso, reinício do pagamento falso, e-mail e recompensa), anteriores ao `testes-e2e/`. Dependem do `banco-local.mjs` da super auditoria. |
| `informacoes/testes-banco/_medir-menu.mjs` e `_prova-grupo-bp.mjs` | Medição do menu lateral e prova do Grupo BP. |
| `informacoes/testes-banco/resultados/scripts/_aud-*.mjs` | Scripts de fotos e axe da auditoria visual de outubro. |
| `informacoes/super-auditoria/ferramenta/banco-local.mjs` | Banco local da super auditoria (porta 5433, com ATUALIZAR). O `testes-e2e/ambiente/banco-local.mjs` faz o papel dele hoje. |
| `informacoes/super-auditoria/ferramenta/testar-executor-migracoes.mjs` | Testa o `db:migrate` num Postgres vazio (porta 5434). |
| `testes-e2e/.estado/foto-celular.mjs` | Script de foto avulso. A pasta `.estado` não vai para o git. |
