> "Faça funcionar, depois faça certo, depois faça rápido."
>
> *- Kent Beck*

# crowdacademico
Projeto de TCC do IFSP Birigui

# DEPLOY
https://crowdacademico-1.onrender.com/

# EXEMPLO real do código já pronto (tabela `seguir_pesquisador`), com CONSTRAINTS nomeados fácil de achar e INDEX
*(Atualizado nesta revisão - a versão anterior deste exemplo usava prefixo `CRW_` e `SCREAMING_SNAKE_CASE` pra tabela/coluna; essa convenção nunca chegou a ser adotada no `.sql` de verdade. A convenção que o projeto usa desde o início é: tabelas/colunas em `snake_case` minúsculo, sem prefixo, com constraints nomeados em `"SCREAMING_SNAKE_CASE"` entre aspas duplas (`"PK_..."`/`"FK_..."`/`"UK_..."`/`"CK_..."`) e índices em `idx_snake_case` minúsculo - exatamente como está em `arquivos_banco_dados/01_extensoes_enums_tabelas.sql` e `02_indices.sql` hoje.)*
```
-- ============================================================
--  seguir_pesquisador
--  Convenção real do projeto: snake_case minúsculo (tabela/coluna),
--  constraints nomeados entre aspas em SCREAMING_SNAKE_CASE
-- ============================================================
CREATE TABLE seguir_pesquisador (
    id_seg_pesquisador SERIAL,
    id_usuario         INT NOT NULL,
    id_pesquisador     INT NOT NULL,
    seguido_em         TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT "PK_SEGUIR_PESQUISADOR"
        PRIMARY KEY (id_seg_pesquisador),

    CONSTRAINT "FK_SEGUIR_PESQUISADOR_USUARIO"
        FOREIGN KEY (id_usuario) REFERENCES usuario (id_usuario)
        ON DELETE CASCADE,

    CONSTRAINT "FK_SEGUIR_PESQUISADOR_PESQUISADOR"
        FOREIGN KEY (id_pesquisador) REFERENCES usuario (id_usuario)
        ON DELETE CASCADE,

    CONSTRAINT "UK_SEGUIR_PESQUISADOR_USUARIO_PESQUISADOR"
        UNIQUE (id_usuario, id_pesquisador),

    CONSTRAINT "CK_SEGUIR_PESQUISADOR_NAO_AUTOSEGUIR"
        CHECK (id_usuario <> id_pesquisador)
);

-- Índice cobrindo a ponta que a UNIQUE acima não cobre sozinha
-- (id_usuario já vem coberto de graça pelo índice automático da UNIQUE)
CREATE INDEX idx_seguir_pesquisador_alvo ON seguir_pesquisador(id_pesquisador);
```


- Numeração seguindo **afinidade de uso** (onde eu esperaria achar a pasta procurando o problema), não a ordem de dependência de FK do `.sql` - as duas divergem porque o `.sql` agrupa por "quem referencia quem" (ex.: `sessao`/`recuperacao_senha`/`verificacao_email` vivem dentro do bloco `USUÁRIO` do banco só porque têm FK pra `usuario`, mas na prática **são** o módulo `auth`, não perfil de usuário). 5 clusters, nesta ordem:
  1. **Identidade** - quem é a pessoa e como ela entra (usuario → RBAC → auth → mail → termo de uso → perfil de pesquisador → seus links).
  2. **Catálogos** - dado de apoio que existe independente de campanha (área de conhecimento, tipo de link, motivo de denúncia, configurações).
  3. **Núcleo** - a trilha de vida de uma campanha, em ordem de fluxo: cria → orçamento/cronograma → publica atualização → engajamento social → recompensa → moderação (denúncia/encerramento).
  4. **Financeiro** - dinheiro (contribuição, repasse, auditoria).
  5. **Infra transversal** - usado por todo mundo, dono de ninguém (arquivo, notificação).
- `score_config`/`score_rotulo`/`score_pesquisador` (banco) não têm módulo próprio - dobrados dentro de `6-perfil-pesquisador`, porque score é característica calculada do pesquisador, sem tela própria de criar/editar.

Exemplo: 
```
crowdacademico/                          (repo único na Organization)
│
├── nest/
│   └── src/
│       ├── app/
│       ├── commons/
│       │
│       │   --- Cluster 1: Identidade ---
│       ├── 1-usuario/
│       ├── 2-papel-permissao/            (papel, permissao, usuario_papel, papel_permissao)
│       ├── 3-auth/                       (sessao, recuperacao_senha, verificacao_email)
│       ├── 4-mail/                   (envio de e-mail: fila, worker, provedores; ver .Tutorial-email.md)
│       ├── 5-termo-uso/                  (termo_de_uso, usuario_termo)
│       ├── 6-perfil-pesquisador/         (+ score_config/score_rotulo/score_pesquisador)
│       ├── 7-link-academico/
│       │
│       │   --- Cluster 2: Catálogos ---
│       ├── 8-area-conhecimento/
│       ├── 9-tipo-link/
│       ├── 10-motivo-denuncia/
│       ├── 11-configuracoes/
│       │
│       │   --- Cluster 3: Núcleo (campanha) ---
│       ├── 12-campanha/
│       ├── 13-orcamento-campanha/
│       ├── 14-marco-cronograma/
│       ├── 15-atualizacao-campanha/      (+ arquivo_atualizacao)
│       ├── 16-seguir/                (seguir_campanha; seguir_pesquisador entra aqui)
│       ├── 17-comentario/
│       ├── 18-recompensa/                (o Mural dos apoiadores, uma recompensa por campanha)
│       ├── 19-denuncia/
│       ├── 20-solicitacao-encerramento/
│       ├── 21-historico-rejeicao/
│       │
│       │   --- Cluster 4: Financeiro ---
│       ├── 22-contribuicao/
│       ├── 23-pagamento/            (provedor, webhook, tarefas de repasse e devolução)
│       ├── 24-conta-recebimento/    (chave Pix do pesquisador, repasses dele)
│       ├── 25-pagamento-revisao/    (revisões, reembolsos manuais, repasses com atenção)
│       │
│       │   --- Cluster 5: Infra transversal ---
│       ├── 26-arquivo/
│       ├── 27-notificacao/          (registro dos e-mails, aba Notificações do Dashboard)
│       ├── 28-log-auditoria/        (log_auditoria - só leitura, GET /log-auditoria)
│       ├── 29-dashboard/            (métricas agregadas do painel - GET /dashboard/resumo)
│       │
│       └── 30-campo-testes/         (só fora de produção; sempre o último número)
│
│       (padrão interno de cada módulo N-nome/, igual ao modelo):
│       │   ├── constants/
│       │   ├── controllers/
│       │   │   ├── <nome>.controller.create.ts
│       │   │   ├── <nome>.controller.findall.ts
│       │   │   ├── <nome>.controller.findone.ts
│       │   │   ├── <nome>.controller.update.ts
│       │   │   └── <nome>.controller.remove.ts
│       │   ├── dto/
│       │   │   ├── converter/
│       │   │   ├── request/
│       │   │   └── response/
│       │   ├── service/
│       │   │   ├── <nome>.service.create.ts
│       │   │   ├── <nome>.service.findall.ts
│       │   │   ├── <nome>.service.findone.ts
│       │   │   ├── <nome>.service.update.ts
│       │   │   └── <nome>.service.remove.ts
│       │   └── <nome>.module.ts
│
└── react/
    └── src/
        │   (services/ e views/ usam o MESMO número do nest/; services/ só tem o número
        │   quando o front chama a API do módulo, views/ só quando ele tem tela; pasta
        │   sem par no nest fica sem número, tipo router/)
        ├── components/
        │   ├── auth/
        │   ├── crud/
        │   ├── input/
        │   ├── layout/
        │   │   └── painel-admin/     (casca do painel: menu lateral e moldura)
        │   ├── pagination/
        │   └── search/
        ├── services/
        │   ├── 1-usuario/ … 29-dashboard/
        │   ├── constant/
        │   └── router/
        │       (cada um dos numerados com api/, constants/, hook/, type/ - igual ao modelo)
        ├── views/
        │   ├── 1-usuario/ … 25-pagamento-revisao/
        │   ├── 22-contribuicao/      (histórico de contribuições da Minha Conta e o Consultar)
        │   └── 29-dashboard/         (dashboard do admin; doador/ e pesquisador/ reservadas)
        └── 30-campo-testes/          (só em desenvolvimento; sempre o último número)
```

# Arquivos que o git ignora

- **Em palavras simples:** alguns arquivos nunca devem ir para o GitHub, como as pastas `node_modules` (as bibliotecas instaladas, que cada computador baixa sozinho), as pastas `dist` (o código compilado) e o `.env` do Nest (a senha do banco). Os arquivos `.gitignore` são a lista do que o git deve ignorar.
- **Decisão:** existem três `.gitignore`, todos no git e valendo para todo mundo: o da raiz, o do `nest/` e o do `react/`. O que for só de um computador (rascunhos, backups, pastas pessoais) vai no `.git/info/exclude` daquela máquina, que funciona igual mas nunca vai para o git.
- **Motivo:** cada `.gitignore` precisa ir para o git; senão, no computador de quem clonar o projeto, nada manda ignorar `node_modules`, `dist` ou o `.env` do Nest.
- **Caso-limite aceito:** o `react/.env` continua no git de propósito (só tem o endereço da API).

# Final de linha dos arquivos (`.gitattributes`)

- **Em palavras simples:** o Windows termina cada linha de texto com dois caracteres invisíveis (CRLF), e o Linux com um (LF). Quando um arquivo troca de um jeito para o outro, o git acha que o arquivo inteiro mudou, mesmo sem nenhuma mudança de verdade.
- **O que o `.gitattributes` faz:** é um arquivo pequeno na raiz que manda o git guardar todo texto com LF, em qualquer computador e no GitHub. No Windows, o git troca para CRLF ao baixar e volta para LF ao salvar. Imagens, fontes e PDF ficam marcados como binários, e o git não mexe neles.
- **Motivo:** sem ele, a proteção depende da configuração de cada computador; com ele, a regra fica no projeto. Todos os arquivos já estavam em LF: a regra não mudou nenhum, só protege daqui para a frente.

# Tamanho do site (o que o visitante baixa)

- **Medida mais recente:** no primeiro acesso, o visitante baixa um JavaScript de 991 kB (280 kB comprimido), com o sistema inteiro. Cerca de um quinto dele são telas do painel admin que o visitante nunca abre (Usuários, Dashboard, Pagamentos, Parâmetros, Denúncias...). O logo é um PNG de 117 kB exibido com 40px de altura. O Campo de Testes não vai para o site publicado.
- **Como medir de novo** (dentro de `react/`, sem mexer na `dist`): `npx vite build --outDir <pasta temporária> --sourcemap` mostra o tamanho de cada arquivo; `npx source-map-explorer <arquivo .js>` mostra quanto cada biblioteca e cada tela ocupa dentro dele.

# Como escrever na documentação

Os documentos `DOCUMENTACAO_*.md` descrevem o sistema como ele é hoje, não a história de como chegou lá: sem "Decisão" e sem data de quando algo mudou. Uma regra entra como texto do estado atual, dizendo:

- o que o sistema faz;
- por que é assim, e não de outro jeito;
- quando houver, o que fica de fora ou pode falhar, e por que aceitamos.

A história (o que era antes e quando mudou) fica fora do repositório. Cada documento começa com um índice.

# Nomenclatura do DDL (`arquivos_banco_dados/*.sql`)

*(Atualizado nesta revisão - esta seção descrevia um prefixo `CRW_` em maiúsculo que nunca foi adotado. A convenção real, usada desde o `01_extensoes_enums_tabelas.sql`: tabela e coluna em `snake_case` minúsculo, sem prefixo - só os nomes de CONSTRAINT ficam em `"SCREAMING_SNAKE_CASE"` entre aspas duplas, ver exemplo de `seguir_pesquisador` acima.)*

usuario
papel
permissao
...

# Sobre main vs branches

Agora no começo não precisa se preocupar, a gente pode jogar tudo na 'main' e já sincronizar para agilizar, espero que o espírito ancestral dos programadores de verdade não leia isto que eu escrevi

Mas no futuro e pro final, quando já estiver em fazer de implantação, com tela, coisa rodando e funcionnando.

# Vamos tentar usar Branch em vez de mexer direto no Main

- O padrão é usar é branch por feature/tarefa, de vida curta, algo como:
```
main                              ← sempre estável, o que está "funcionando"
├── feat/backend-usuario-crud
├── feat/frontend-home-vitrine
├── feat/backend-campanha-all-or-nothing
├── fix/checkout-validacao-valor-minimo
└── chore/config-swagger
...
```

- Mas ia ser um saco, então, a gente pode usar algo como: git checkout frontend e git checkout backend

ou mais informal, como dev-lucasnovais01

Mas em ambos estes casos, é sempre necessário fazer as testagem após acabar de mexer, já fazer o pull request e merge, não deixar acumular commits
Fechou uma parte e testou → abre o Pull Request no GitHub (frontend → main ou backend → main), e o outro aprova o merge.

Vamos tentar manter a main protegida, principalmente nos estágios finais