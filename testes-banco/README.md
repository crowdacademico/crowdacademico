# Testes das regras do banco

Testam as regras de negócio do banco (triggers, funções, RLS, privilégios, jobs) rodando o Postgres **em memória** (PGlite, uma versão do Postgres em WebAssembly). Não usam o Supabase, não mexem em nenhum banco real e não precisam de `.env`.

## Como rodar

```
cd testes-banco
npm install          (uma vez só)
npm test             (monta o banco com 01 a 08)
```

Cada suíte monta o banco do zero a partir de `arquivos_banco_dados/01` a `08`, roda os casos cada um dentro de `BEGIN ... ROLLBACK` e imprime `N ok, M falha(s)`. O `npm test` mostra um resumo e sai com erro se alguma falhar.

## O que cada suíte cobre

As suítes ficam em `suites/`.

| Arquivo | Cobre |
|---|---|
| `1-reenvio-e-congelamento.mjs` | ciclo de rejeição e reenvio (prazo, esgotado, admin), expirar rejeitada, congelamento por status, `encerrado_em` |
| `2-minimo-maximo-configuracoes.mjs` | mínimo não passa do máximo nas configurações, chave global não se desativa |
| `3-privilegios-app-nestjs.mjs` | o que o papel real `app_nestjs` consegue e não consegue fazer, com sessão de usuário |
| `4-retencao-do-log.mjs` | `limpar_log_auditoria()`, rastro, BRIN, padrão 365, `DELETE` direto barrado |
| `5-configuracoes-score-e-tarefas.mjs` | índices, chave global, dashboard com score baixo, recálculo de score, seed coerente, expiração de rascunho |
| `6-integridade-de-campanha-e-score.mjs` | limites de campanha, arrecadado, pesos do score e transições de status |
| `7-convencoes-e-documentacao.mjs` | convenções (policies com `(SELECT ...)`, `search_path` nas funções `SECURITY DEFINER`, RLS forçada, ERRCODE do SQL igual ao da documentação, contagens de `DOCUMENTACAO_BD.md` iguais ao banco, sem travessão longo) |
| `8-campanha-caracterizacao.mjs` | **rede de segurança do dispatcher:** grade de 630 casos (7 estados da campanha x 5 usuários x operações, mais casos com várias regras violadas) comparada com `snapshots/campanha.json` |
| `9-comentario-caracterizacao.mjs` | o mesmo para `comentario` (420 casos, `snapshots/comentario.json`), incluindo o que o dispatcher vai mudar de propósito (`futuro|...`) |
| `10-documentacao-referencias.mjs` | a documentação não cita o que não existe mais: caminhos de arquivo, identificadores SQL, rotas e scripts `npm run`; e toda rota real do Nest aparece no inventário da seção 13 de `DOCUMENTACAO_BACKEND.md` com o AUTH/pub certo. Referências históricas ou de exemplo ficam numa lista explicada dentro do arquivo |
| `11-permissao-usuarios-e-dashboard.mjs` | `usuario_papel` só do dono ou de quem tem `papel_gerenciar`; `contar_metricas_dashboard()` só com `relatorio_visualizar` (92011); admin, pesquisador, moderador e anônimo |
| `12-grants-por-coluna-usuario.mjs` | `INSERT` em `usuario` só nas 4 colunas do cadastro; as outras dão 42501 |
| `13-ordem-endosso-no-banco.mjs` | `ordem_endosso` calculada pela trigger (sequência, remoção, lock por campanha, limite) |
| `14-campos-bloqueados-campanha.mjs` | `fn_campanha_campos_bloqueados` por estado, códigos de congelamento e ordem de conferência |
| `15-pesquisador-suspenso-nao-envia.mjs` | 92009: pesquisador suspenso não envia nem reenvia campanha; admin com `campanha_editar` continua podendo |
| `16-tarefas-agendadas-linha-a-linha.mjs` | as 3 tarefas agendadas processam uma linha por vez: uma linha recusada por trigger não derruba as outras |
| `17-conta-comum-sem-leitura-administrativa.mjs` | conta comum não lê dados administrativos, nem em desenvolvimento, e ninguém sem permissão altera nada |
| `18-coerencia-do-seed.mjs` | o seed conta uma história possível: nada antes de a conta existir, todo pesquisador com perfil e aceite, aceite da versão vigente na data, e-mail verificado com confirmação registrada |
| `19-nome-unico-normalizado.mjs` | nome único dos catálogos ignorando acentos, maiúsculas e espaços (`texto_normalizado`, índices de [02-C-1]): tipo de link no sistema, área dentro da mesma mãe, motivo dentro do mesmo tipo, com o índice certo no erro |
| `20-codigos-das-funcoes-de-moderacao.mjs` | as funções de moderação do `03` recusam com código próprio (92012 a 92024 = sem permissão, 90020/90021 = dado inválido), não com o P0001 genérico: é o que deixa o Nest responder 403 ou 400 sem tratar cada uma |
| `68-permissoes-no-login.mjs` | `listar_permissoes_usuario`: o que cada papel recebe no login, sem repetição, e papel suspenso não conta |
| `67-aprovador-nao-e-o-dono.mjs` | conflito de interesse (CT-11 do TCC): o administrador dono não aprova a própria campanha (92044) nem decide o próprio pedido de encerramento (92045); o pesquisador dono sem permissão continua no 92001 e o encerramento sem contribuição (RF-068) continua valendo |

## Regras para escrever teste novo

- **Teste como `app_nestjs` com um usuário na sessão** (`SET LOCAL ROLE app_nestjs` mais `set_config('app.id_usuario_atual', ...)`), e não só como `postgres`: `postgres` ignora RLS e esconde defeito de privilégio.
- **Prove que o teste falha antes do conserto** (rode contra o SQL antigo) e passa depois.
- Cada módulo novo (18, 19, 20, 22...) só acrescenta um arquivo em `suites/` com o próximo número; o `executar.mjs` pega sozinho.
- Toda regra de banco nova deve nascer com pelo menos um caso aqui.
- **Extensões do banco:** a lista mora em `comum.mjs` (`EXTENSOES`: `pgcrypto`, `unaccent`). Toda suíte cria o PGlite com ela; extensão nova no `01` entra só ali. `montarBanco` também cria o esquema `extensions` antes do `01`, como no Supabase: a extensão vai para lá e o `app_nestjs` fica sem acesso a ela. Sem isso, uma função que usa extensão passaria aqui e quebraria no Supabase (a suíte 19 confere esse cenário no primeiro caso).

## Resultados e snapshots

- **`resultados/`:** o `npm test` grava aqui `ultimo-resultado-banco.md` (só a última rodada: quando, quais suítes, falhas), e a suíte 27 grava `modo-producao.md`. A pasta não vai para o git.
- **`snapshots/`:** o comportamento de referência das suítes 8 e 9. Só regravar (`npm run test:gravar-snapshots`) depois de revisar cada diferença.

## Antes do dispatcher de triggers

1. `npm test` e guardar o relatório. 2. Fazer a refatoração. 3. `npm test` de novo: as suítes 1 a 7 têm que ficar idênticas; nas 8 e 9, diferença em caso normal é regressão, e diferença em `ordem|...` ou `futuro|...` é esperada e deve ser revisada e regravada.
