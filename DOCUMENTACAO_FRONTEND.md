# ⚛️ Documentação Técnica do Frontend React - CrowdAcadêmico

> **Em palavras simples:** este documento explica como o app React (`react/`) está organizado hoje e por quê, para quem for criar uma tela nova (os módulos que faltam e a área pública) encontrar o padrão pronto e não reinventar nada. Ele descreve o **estado atual**; a história de como cada coisa chegou aqui fica fora do repositório.

> 📌 **Requisitos:** as citações de RF seguem a numeração do TCC (RF-001 a RF-127).

| Símbolo | Significado |
|---|---|
| 📌 | Decisão e o porquê |
| ⚠️ | Ponto de atenção ou débito conhecido |

## 📑 Índice

1. [Escopo](#1-escopo)
2. [Stack, scripts e TypeScript](#2-stack-scripts-e-typescript)
3. [Estrutura de pastas e nomes](#3-estrutura-de-pastas-e-nomes)
4. [Roteamento e menu](#4-roteamento-e-menu)
5. [Autenticação (`use-auth.ts`)](#5-autenticação-use-authts)
6. [Padrão de service e API](#6-padrão-de-service-e-api)
7. [Upload de arquivo (`26-arquivo`)](#7-upload-de-arquivo-26-arquivo)
8. [`GenericTable`](#8-generictable)
9. [Componentes e hooks reutilizáveis](#9-componentes-e-hooks-reutilizáveis)
10. [Estado global: os providers](#10-estado-global-os-providers)
11. [CSS, Tailwind e temas](#11-css-tailwind-e-temas)
12. [Marca: logo, favicon e ícone do iPhone](#12-marca-logo-favicon-e-ícone-do-iphone)
13. [As telas](#13-as-telas) (inclui o Campo de Testes)
14. [Usabilidade e acessibilidade](#14-usabilidade-e-acessibilidade)
15. [Dependências: o que cada uma faz](#15-dependências-o-que-cada-uma-faz)
16. [O que não existe ainda e débitos conhecidos](#16-o-que-não-existe-ainda-e-débitos-conhecidos)

---

## 1. Escopo

O `react/` contém quatro áreas: o painel administrativo; as páginas públicas do site; a "Minha Conta", fora do painel; e o Estúdio do Pesquisador, também fora do painel. Também contém as telas de entrada (login, cadastro, esqueci a senha, criar nova senha e verificar e-mail).

O painel lista, cria, altera, consulta e exclui os registros dos módulos que o Nest expõe. A área pública inclui Home, Explorar, campanhas, perfis de pesquisadores, o modal Apoiar e o acompanhamento do apoio, páginas institucionais, notificações e criação de campanha. A `Minha Conta` inclui o histórico de contribuições; não existe um dashboard separado para doadores. O Estúdio reúne as áreas de trabalho do pesquisador.

📌 **O painel não é descartável.** Ele é o admin de verdade, não uma ferramenta de desenvolvimento. Por isso a pasta se chama `components/crud/` e o CSS, `5-crud.css`.

---

## 2. Stack, scripts e TypeScript

| Peça | Versão (`react/package.json`) | Observação |
|---|---|---|
| React + `react-dom` | `^19.2.8` | |
| Vite + `@vitejs/plugin-react` | `^8.2.0` / `^6.0.4` | build e servidor de desenvolvimento |
| `react-router` | `^8.3.0` | o pacote é `react-router`, **não** `react-router-dom` |
| Tailwind CSS + `@tailwindcss/vite` | `^4.3.3` | plugin de build, nunca CDN |
| ESLint + `typescript-eslint` | `^10.8.0` | configuração em `eslint.config.js`, ciente de tipos |
| TypeScript | | `strict: true`, todo o `src` em `.ts`/`.tsx` |

**Scripts:** `npm run dev`, `npm run build`, `npm run lint`, `npm run preview`, `npm run contraste` (confere o contraste dos pares de cor, seção 11) e `npm run gerar:enums` (seção 3).

📌 **`react-router` e não `react-router-dom`:** a 7.x do `react-router-dom` tinha vulnerabilidade alta conhecida; a v8 do `react-router` já inclui o que o navegador precisa e está fora da faixa vulnerável. Ela pede Node 22.22 ou mais novo: com Node mais antigo, o `npm install` mostra o aviso `EBADENGINE`, mas instala e funciona.

📌 **Tailwind no build, fontes e ícones em CDN.** O Tailwind saiu do CDN porque o `dist/` não tinha nenhuma classe de verdade e a página quebrava sem rede. Google Fonts e Font Awesome continuam no CDN (`index.html`) de propósito: se falharem, a fonte cai para a do sistema e o ícone some, mas a página continua de pé. A régua é: só sai do CDN o que quebra a página inteira.

📌 **Regras de TypeScript.** Proibidos `any`, `@ts-ignore` e `@ts-expect-error`. `as` só numa fronteira: `tratarResposta<T>()` (`services/constant/api/http.util.ts`), que transforma a resposta da rede em dado tipado. Os tipos de `services/*/type/` espelham os DTOs do Nest **à mão** (não há import entre `nest/` e `react/`); os ENUMs do banco não são copiados à mão, são gerados (seção 3).

📌 **Lint.** Detalhe completo em `DOCUMENTACAO_LINT.md`. Há `eslint-disable-next-line` pontuais, sempre com o motivo ao lado (o mais comum: efeito que busca dado ao montar). Um arquivo que exporta componente não exporta mais nada (regra do recarregamento rápido do Vite); hooks e funções auxiliares moram em arquivos próprios.

⚠️ **Não há teste automatizado no React.** A conferência é `tsc`, `lint` e `build`, mais os roteiros de navegador e de banco que a equipe roda fora do repositório.

📌 **Tamanho do site (o que o visitante baixa).**
- **Medida mais recente:** no primeiro acesso, o visitante baixa um JavaScript de 991 kB (280 kB comprimido), com o sistema inteiro. Cerca de um quinto dele são telas do painel admin que o visitante nunca abre (Usuários, Dashboard, Pagamentos, Parâmetros, Denúncias...). O logo é um PNG de 117 kB exibido com 40px de altura. O Campo de Testes não vai para o site publicado.
- **Como medir de novo** (dentro de `react/`, sem mexer na `dist`): `npx vite build --outDir <pasta temporária> --sourcemap` mostra o tamanho de cada arquivo; `npx source-map-explorer <arquivo .js>` mostra quanto cada biblioteca e cada tela ocupa dentro dele.

---

## 3. Estrutura de pastas e nomes

```
react/
├── index.html          - shell HTML (fontes e ícones via CDN)
├── vite.config.js
├── eslint.config.js
├── .env / .env.example - só VITE_API_URL
├── scripts/            - contraste-tokens.mjs, gerar-enums-do-banco.mjs
└── src/
    ├── main.tsx        - createRoot + providers globais
    ├── App.tsx         - monta as rotas a partir de rotas.constants.ts
    ├── assets/css/     - CSS numerado + tema do Tailwind
    ├── components/     - peças reutilizáveis entre módulos
    ├── services/       - comunicação com a API, tipos, regras de tela, estado compartilhado
    ├── views/          - as páginas, com `views/publico/` para as páginas do site e áreas fora do painel
    └── 30-campo-testes/ - o Campo de Testes inteiro (seção 13): paginas/ e servicos/; sempre o último número
```

### `services/` e `views/` usam o número do módulo do Nest

`services/9-tipo-link/api/tipo-link.api.ts` fala com `nest/src/9-tipo-link`: o número é a chave estável entre os dois projetos. Pastas que não são módulo do Nest têm nome próprio: `services/constant/` (o que todo módulo usa), `services/router/` (rotas). A casca do painel (menu lateral e moldura) não é módulo: fica em `components/layout/painel-admin/`. O Dashboard é o módulo 29 (`views/29-dashboard/`).

**Tela de um módulo que aparece dentro da tela de outro** mora na pasta do módulo dono do dado (as seções de atualizações em `views/15-atualizacao-campanha/`, as de comentários em `views/17-comentario/`, o `modal-denunciar` em `views/19-denuncia/`). Peça que serve mais de um módulo fica com a tela que a usa (`painel-orcamento-cronograma` atende 13 e 14 e fica em `views/12-campanha/`).

**Subpastas de um módulo em `services/`:** `api/`, `constants/`, `hook/`, `type/` são a base; `context/` só quando o dado é lido por telas sem parentesco e é caro buscar de novo (seção 10); `util/` só para cálculo puro, sem chamada de API nem estado. Pasta de módulo futuro só existe no Nest; no React ela nasce junto com a primeira tela ou chamada de API.

### Nomes de arquivo

- Em `services/`, `<assunto>.<papel>.ts` (`api`, `type`, `constants`, `util`); hooks começam com `use-`. Em `views/` e `components/`, o arquivo tem o nome do componente em português (`modal-criar-usuario.tsx` exporta `ModalCriarUsuario`). Os tipos que espelham DTOs têm o mesmo nome da classe do Nest (`CampanhaResponse`, `TermoUsoRequestCreate`). Toda chamada à API passa por um `<assunto>.api.ts`, nunca direto da tela.
- **Por quê:** mesma regra do Nest: inglês para o papel do arquivo (padrão de mercado), português para o assunto.
- **Caso-limite:** o sufixo `-page` existe só nas telas de `3-auth`. Hooks e utilitários moram em `services/<assunto>/hook` e `util`, nunca em `views/`; a exceção é `views/publico/use-duvidas-frequentes.tsx`, que é o próprio texto da página de Perguntas Frequentes (com os links), não lógica.

### ENUMs do banco gerados para o React

- **Em palavras simples:** listas fechadas do banco (o status de uma campanha, a situação de um repasse) não são copiadas à mão: o React lê um arquivo gerado a partir do banco. O que fica escrito à mão é só o que é de tela: a ordem de exibição, o rótulo e a cor.
- O caminho é banco (`01_extensoes_enums_tabelas.sql`) → Nest (`db.types.generated.ts`, kysely-codegen) → React (`npm run gerar:enums` escreve `services/constant/type/enums-do-banco.gerado.ts`, que vai para o Git). Os rótulos são `Record<Tipo, string>` (o compilador acusa rótulo faltando) e as listas de ordem passam por `listaCompleta<Tipo>()` (acusa valor faltando, com o nome dele).
- **Por quê:** fechar o erro silencioso de valor novo no banco que a tela não conhece.
- **Caso-limite:** esquecer de rodar `npm run gerar:enums` não quebra na hora; `npm run gerar:enums -- --conferir` e a suíte de testes de tipos acusam. Tipos que são regra do Nest, e não ENUM do banco (`EscopoTipoLink`, `ContextoArquivo`), continuam escritos à mão.

**Para acrescentar um valor a um ENUM:** mudar o `01`; regerar os tipos do Nest; `npm run gerar:enums` no React; `npx tsc --noEmit` aponta cada rótulo e lista de ordem que precisa do valor novo.

---

## 4. Roteamento e menu

📌 **Fonte única: `services/router/rotas.constants.ts`.** As rotas, o breadcrumb, o menu lateral e a busca global (Ctrl+K) leem a mesma lista; ninguém tem cópia.

📌 **Cada tela do painel diz quais permissões a liberam** (`Rota.permissoes`, basta ter uma). O login devolve as permissões da conta (`auth.permissoes`), e com elas o menu lateral (`gruposMenuDaConta`), a busca (Ctrl+K) e a rota (`podeVerRota`, em `App.tsx`) mostram só o que a conta consegue usar; a tela proibida aberta pelo endereço mostra `SemAcesso` ("Você não tem acesso a esta tela."), e o link "Painel Admin" do menu da conta leva à primeira tela permitida (`primeiraTelaDoPainel`). As listas seguem a regra de leitura de cada tela no banco. **Não é segurança:** quem protege os dados continua sendo o banco (RLS); isto só evita oferecer uma tela que viria vazia. Tela sem `permissoes` (o Campo de Testes) vale para todo o painel. Teste: `testes-e2e/testes/interface/permissoes-painel.spec.ts` (Admin, Curador, Moderador, Suporte e Revisor).

- **`ROTAS`** (sob `LayoutPublico`, sem menu lateral): Home (`/`), explorar, campanha e atualizações (`/explorar`, `/campanha/:id`, `/campanha/:id/atualizacoes`), perfil público (`/pesquisador/:idUsuario`), como funciona, sobre, termos, checkout (só redireciona para o modal Apoiar), acompanhamento do apoio, notificações, criação de campanha, Estúdio do Pesquisador e telas de autenticação. Algumas rotas desse grupo exigem sessão. As páginas ficam em `views/publico/` quando não pertencem a um módulo Nest.
- **`ROTAS_CONTA`**: páginas autenticadas fora do painel, atualmente `Minha Conta` (`/minha-conta/:aba`). O acesso exige sessão.
- **`ROTAS_ADMIN`** (dentro do `AdminLayout`, com menu lateral). Cada entrada tem `caminho`, `elemento` e os metadados: `rotuloBreadcrumb` (`null` = não aparece), `paiCaminho` (a listagem dona de uma rota de detalhe), `rotuloMenu`, `grupoMenu` e `icone`.

📌 **Rotas de verdade, nunca abas em `useState`:** link direto, botão Voltar e F5 funcionam. O item ativo do menu sai da própria URL (`NavLink`).

**Redirecionamentos (`App.tsx` e `views/publico/enderecos-antigos.tsx`):** `/minha-conta` → `/minha-conta/perfil`; `/minhas-contribuicoes` e `/painel-doador` → `/minha-conta/financeiro`; `/painel-pesquisador`, `/minhas-campanhas` e `/admin/minhas-campanhas` → Estúdio do Pesquisador; `/apoiar` → `/checkout` → `/campanha/:id?apoiar=1` (abre o modal Apoiar). A Home pública ocupa `/`; o Dashboard administrativo continua em `/admin/dashboard`.

📌 **A entrada no painel é restrita a papéis de gestão.** O `AdminLayout` exige sessão e confere `podeAcessarPainelAdmin`: contas que têm somente os papéis `usuario` e/ou `pesquisador` voltam para Minha Conta. Essa verificação só controla a entrada no painel; o Nest e a RLS continuam decidindo o que cada papel pode ler ou alterar. As áreas autenticadas fora do painel têm suas próprias guardas.

📌 **O aceite pendente do Termo de Uso interrompe o painel.** Durante a restauração da sessão (F5), o `AdminLayout` espera; com nova versão do termo pendente, mostra a tela de aceite no lugar do painel (seção 13). O backend também recusa as demais rotas até o aceite.

📌 **As rotas do Campo de Testes não estão nesta lista:** entram pela porta `services/router/campo-testes-opcional.ts` (seção 13), só em desenvolvimento.

📌 **O menu é derivado.** `components/layout/painel-admin/admin-menu.constants.ts` filtra `ROTAS_ADMIN` por `grupoMenu` (`itensDoGrupo()`). Grupos: o Dashboard (sem título), `GESTÃO DO USUÁRIO`, `COMUNICAÇÕES` (Notificações), `Configurações`, `CAMPANHA`, `MODERAÇÃO` e, por último, `CAMPO DE TESTES` (some sozinho quando não há rota dele). A chave interna do grupo (ex.: `'CADASTROS'`) não muda quando o título visível muda. Item de módulo que ainda não existe aparece apagado com `aria-disabled` (não `disabled`): continua focável pelo teclado, e a dica "Ainda não implementado" aparece também no Tab. A MODERAÇÃO não tem nenhum (Aprovar Campanhas, Denúncias e Pedidos de Encerramento).

---

## 5. Autenticação (`use-auth.ts`)

`services/3-auth/hook/use-auth.ts` é chamado **uma vez só**, em `App.tsx`; o objeto desce por prop para os layouts público, de conta e administrativo e para cada página. Devolve `accessToken`, `usuario`, `papeis`, `ehAdmin`, `podeAcessarPainelAdmin`, `aceitePendente`, `carregando`, `autenticado`, `login`, `cadastrar`, `logout`, `renovarSessaoAgora`, `authFetch` e `atualizarUsuarioLocal`.

| Token | Onde fica | Por quê |
|---|---|---|
| access token | só em memória | some ao fechar a aba, de propósito |
| refresh token | `crowdacademico.refreshToken`: no `localStorage` (com "Manter conectado neste computador", o padrão) ou no `sessionStorage` (sem) | para não precisar entrar de novo a cada F5 |

📌 **"Manter conectado neste computador".** A caixa fica na tela de entrar, **marcada por padrão**, e vale para o login por senha e pelo Google.
- **Desmarcada:** a chave de renovação vai para o `sessionStorage`, que o navegador apaga ao fechar. No computador da escola, quem senta depois não entra na conta de ninguém. Uma aba nova (clique do meio, "abrir em nova aba" ou o endereço digitado) pede o login de novo.
- **Marcada:** vai para o `localStorage` e sobrevive a fechar o navegador e desligar o computador.
- A escolha vale até o **Sair**, que apaga a chave das duas gavetas.
- O cadastro não tem a caixa e se comporta como desmarcada. O "Entrar como" de desenvolvimento entra marcado.
- O prazo do lado do servidor continua valendo: a conta do painel vale no máximo 12 horas sem uso, mesmo marcada (`DOCUMENTACAO_BACKEND.md`, seção 3).
- Navegador com os dados do site bloqueados não derruba o login: a sessão vale enquanto a página estiver aberta.
- Só o servidor recusando a sessão (erro 4xx, menos 408 e 429) apaga a chave. Rede caída ou erro 5xx na renovação não desloga: a chave fica guardada e a sessão volta no próximo acesso (`use-auth.ts`, `sessaoRecusada`).

⚠️ **`papeis` e `ehAdmin` não são autorização:** só decidem o que aparece na tela. Toda ação é validada pelo backend a cada requisição.

### `authFetch`: o único caminho para a API autenticada

1. manda `Authorization: Bearer` quando há token;
2. se a resposta for 401 e houver refresh token, renova a sessão **uma vez** e repete a chamada;
3. se a renovação falhar, limpa a sessão;
4. no F5 com sessão salva, espera a renovação inicial antes de chamar a API (sem isso, as listagens levavam 401 e renovavam duas vezes).

📌 **Duas proteções contra corrida.** (1) Uma renovação por vez (`refreshEmAndamentoRef`): o refresh token é de uso único, e várias chamadas renovando juntas derrubavam a sessão. A restauração do F5 usa a mesma promise. (2) `GET` igual em andamento é dividido (`requisicoesEmAndamentoRef`, com `.clone()`): o `<StrictMode>` roda cada efeito duas vezes em desenvolvimento. Só `GET`: criar, alterar e excluir são sempre 1 clique = 1 ação.

📌 **Barra de carregamento.** Toda chamada do `authFetch` e o envio de arquivo passam por `acompanharRequisicao` (`components/layout/barra-carregamento/`): uma faixa fina no topo aparece se a espera passar de 300 ms. Com "reduzir movimento", fica parada.

**Endereço da API:** `services/constant/constants/api.constants.ts` lê `VITE_API_URL` (padrão `http://localhost:3000`). O `react/.env` só tem essa URL; tudo que começa com `VITE_` vai para o navegador, então nunca entra segredo ali. `react/.env.example` é o modelo comentado.

---

## 6. Padrão de service e API

Cada módulo tem `services/<n>-<nome>/api/<nome>.api.ts` exportando **um objeto** com as operações, e todo método autenticado recebe `authFetch` como primeiro parâmetro (injetado, nunca importado: o service não sabe nada de token).

📌 **A chamada continua passando pelo service mesmo quando o endpoint é público.** Um endpoint que permite visitante pode usar `authFetch` sem exigir sessão; ele envia o token se houver e mantém o tratamento comum de resposta. Por exemplo, o modal Apoiar e a consulta de status da contribuição usam `services/22-contribuicao/api/contribuicao-publica.api.ts`. Chamadas diretas com `fetch` ficam restritas aos casos em que a API existente já usa esse padrão, com o motivo documentado no service.

📌 **Peças comuns da camada de API:**

| Peça | Arquivo | O que faz |
|---|---|---|
| `tratarResposta` | `services/constant/api/http.util.ts` | lança `ErroHttp` (com `status` e, na validação, `campos`) quando a resposta não é ok; lê o corpo como texto e só faz `JSON.parse` se houver algo (POST que só cria vínculo volta 201 vazio) |
| `traduzirErro` | `services/constant/api/traduzir-erro.util.ts` | falha de rede vira mensagem em português; na recusa por permissão, troca o código (`'papel_gerenciar'`) pelo nome usado em Papéis & Permissões. O resto já vem em português do backend e passa direto |
| `desembrulharPaginado` | `services/constant/type/paginacao.type.ts` | tira o `.dados` da resposta paginada uma vez, no `.api.ts`, e avisa no console se o backend cortou em 500 (`TAMANHO_PAGINA_MAXIMO_API`) |
| `paraQueryString` | `services/constant/api/query-string.util.ts` | qualquer objeto de filtro vira `?chave=valor`, pulando o vazio |
| `criarApiCatalogo` | `services/constant/api/api-catalogo.ts` | as 6 operações iguais dos catálogos (tipo de link, área, motivo de denúncia) |

📌 **Erro na tela: `useErroToast`** (`components/layout/toast/use-erro-toast.ts`). `reportarErro(erro)` traduz e mostra. Com `{ mostraTexto: true }`, o erro aparece só no texto vermelho da tela (e embaixo do campo, quando vem com `campos`, via `errosCampo`), sem repetir no aviso flutuante. Sem lugar visível para o erro, o aviso flutuante volta.

---

## 7. Upload de arquivo (`26-arquivo`)

`services/26-arquivo/api/arquivo.api.ts` fala com dois lugares:

| Passo | Chamada | Vai para |
|---|---|---|
| 1 | `iniciarUpload` → `POST /arquivo/upload/iniciar` | Nest (autenticado) |
| 2 | `enviarParaBucket` → `PUT` na URL pré-assinada | **direto no armazenamento** |
| 3 | `confirmarUpload` → `POST /arquivo/upload/confirmar` (com `contexto`) | Nest (autenticado) |

📌 **O passo 2 nunca usa `authFetch`:** é outro endereço, não leva `Authorization`, e os cabeçalhos devolvidos no passo 1 precisam ir exatamente como vieram (a assinatura da URL confere). Usa `XMLHttpRequest` para mostrar a porcentagem enviada (`aoProgresso`).

📌 **Redução da imagem no navegador** (`services/26-arquivo/util/reduzir-imagem.util.ts`, Canvas sem biblioteca): sobe mais rápido e evita a URL pré-assinada (5 minutos) vencer no meio do envio. É otimização, nunca segurança: o backend (`sharp`) continua a autoridade. Qualquer falha (navegador sem suporte, imagem corrompida, resultado maior) devolve o arquivo original. Tenta WebP e confere o tipo do resultado; sem WebP, cai para JPEG.

📌 **Dois tetos de tamanho no `SeletorFotoPerfil`:** um absurdo (30 MB) antes de reduzir, para não processar vídeo renomeado; e o de Parâmetros (`arquivo_tamanho_maximo_imagem_bytes`) depois de reduzir.

⚠️ **Sincronia manual com o Nest:** o perfil de redução (largura e qualidade do `'avatar'`) e a lista de tipos de imagem aceitos espelham o backend à mão.

---

## 8. `GenericTable`

`components/crud/generic-table.tsx`: a tabela de listagem de todo o painel (leitura, busca, filtro, ordenação, paginação). Na última página incompleta (quando há mais de uma), completa com linhas vazias até o tamanho escolhido, para a tabela não encolher; ordenando, linha com a coluna vazia fica sempre no fim. Cada módulo novo com listagem é só uma entrada de colunas, não uma tela escrita do zero.

| Prop | O que faz |
|---|---|
| `titulo`, `ajuda`, `acaoTopo` | cabeçalho; `ajuda` vira um ⓘ ao lado do título; `acaoTopo` é o botão da direita (`BotaoCriar`) |
| `colunas` | `{ chave, rotulo, tipo }` + opcionais `renderizar(linha)` e `quebrarRotulo`; o `tipo` é obrigatório |
| `chavePrimaria` | o campo usado como `key` da linha |
| `listar` | função já amarrada ao `authFetch` pelo pai |
| `acoes` | `Partial<Record<AcaoPadrao, (linha) => void>>`: os botões saem das chaves presentes (ação sem função é erro de tipo, não link quebrado) |
| `acaoIndisponivel` | `(linha, acao) => motivo`: com texto, a ação fica no lugar, apagada, com o motivo na dica (`aria-disabled`, continua focável); com `null`, a ação nem aparece naquela linha |
| `acoesEmColuna` | `{ rotulo, acoes }[]`: ações numa coluna própria, só o ícone (nome no cabeçalho e na dica), antes da coluna Ações e fora dela |
| `filtrosFacetados` | `{ chave, rotulo, ordem? }`: cada um vira um filtro de múltipla escolha |
| `vazio`, `nivelTitulo` | o estado vazio (`EstadoVazio`) e o nível do título (`h1` por padrão) |

📌 **Tipos de coluna: formato + espaço.** O formato (como mostra, busca e ordena) mora em `components/crud/colunas/formatos.tsx`: texto, número, Sim/Não, dinheiro, data, data e hora, e espera ("há 3 dias"). O espaço mora nos arquivos numerados: `id` (estreita, presa à esquerda), `nome` (a principal, uma por tabela, com mínimo e máximo), `texto` (largura pelo conteúdo) e `curta` (`numero`, `simNao`, `status`, `codigo`, `dinheiro`, `data`, `dataHora`, `espera`: centralizada, nunca quebra, e as do mesmo tipo ficam com a mesma largura). Ações não é tipo: a tabela monta sozinha, por último. A tela nunca escreve largura nem alinhamento.

📌 **As ações ficam numa lista só** (`components/crud/colunas/5-coluna-acoes.tsx`), em duas seções: as do sistema (`AcaoSistema`: Alterar, Consultar, Excluir) e as do Campo de Testes (`AcaoCampoTestes`: Upgrade, Comentar, Seguir, Deixar de seguir, Denunciar). Cada ação tem rótulo, ícone e variante de cor definidos uma vez; a mesma definição serve para a coluna Ações e para a coluna própria. Variantes do botão (`acao-linha.tsx`): `alterar`, `excluir`, `escolher`, `aviso` (ícone âmbar, o cadeado do Upgrade) e `erro` (ícone vermelho, o coração e a bandeira); `vazado` usa o ícone de contorno (coração de Seguir) e `soIcone` esconde o texto. Seguir e Deixar de seguir dividem a coluna: em cada linha só uma aparece, pelo `null`.

📌 **Comportamento:**
- **Ordena e busca pelo valor cru, mostra formatado** ("R$ 9.000" não vem depois de "R$ 10.000"). A busca procura no que a pessoa vê e no valor cru, sem acento nem maiúscula (`services/constant/util/busca.util.ts`).
- **Ordena a lista filtrada inteira antes de paginar**, nunca só a página visível.
- **Facetas:** E entre facetas, OU dentro da mesma; as opções saem da lista completa; o filtro só aparece com mais de um valor.
- **Busca, filtro, página e ordem vivem na URL** (`useSearchParams`, sempre com `replace`): voltar de um modal ou dar F5 mantém o filtro. Nomes reservados: `q`, `pagina`, `tamanho`, `ordenar`, `dir`. Uma tela pode pré-marcar uma faceta escrevendo na URL ao abrir, se ela ainda não estiver lá (é o que o Campo de Testes faz com Origem).
- **Larguras medidas, não estimadas:** as colunas curtas medem o texto de toda a lista (`canvas.measureText`) antes de pintar; nome e texto têm piso pela lista inteira, para não mudar ao virar a página.
- **Tela estreita:** primeiro some o espaço extra; depois o texto secundário diminui; depois nome e texto quebram (e-mail quebra só depois do `@` ou do `_`); por fim a tabela rola de lado, com id, nome e Ações presos (no celular, só o nome).
- **Esqueleto de carregamento** com as mesmas colunas, em vez de "Carregando..." que faz a tela pular.

📌 **CRUD não acontece dentro da tabela.** Criar, Alterar, Consultar e Excluir abrem modal no pai (`useCrudModais`, seção 9). O log de auditoria é um componente irmão (`BlocoLogAuditoria`), colocado logo abaixo pela tela, não uma prop.

📌 **Teste para saber se algo é prop ou peça à parte:** "uma tela que não pode usar esta tabela ainda precisa disto?" Se sim, é uma peça irmã. Foi assim que nasceram `RodapePaginacao`, `BarraFiltros` e `BlocoLogAuditoria`.

⚠️ **Busca, filtro e paginação são no navegador.** Resolve listas de dezenas e centenas de linhas; milhares exigiriam busca no backend (`LIMIT/OFFSET` + `WHERE`).

**Quem usa:** todas as listagens (`listar-*.tsx` de usuários, papéis, pesquisadores, áreas, tipos de link, motivos de denúncia, parâmetros, termos, campanhas e a fila de aprovação) e as telas T1 a T4 do Campo de Testes.

**Tabelas específicas** (`components/crud/tabelas/`, uma por arquivo, numeradas): 1 links acadêmicos, 2 dimensões do score, 3 itens de orçamento, 4 marcos do cronograma, 5 histórico de alterações, 6 Papel × Permissão, 10 atualizações de campanha, 11 comentários, 12 denúncias, 13 pedidos de encerramento; e a base `tabela-editavel.tsx` (edição na linha, usada por 1, 3 e 4; no Criar e no Alterar Campanha, a linha digitada sem o "+ adicionar" é gravada ao avançar, voltar ou salvar, e a incompleta avisa o que falta, pelo `ControleLinhas`; só Alterar e Excluir, sem Consultar, porque a linha já mostra tudo e o texto longo tem "ler tudo"; as colunas se ajustam ao conteúdo, sem largura escrita; a coluna marcada `principal`, como a URL dos links, fica com o espaço que sobra, e então os campos da linha de adicionar pedem como mínimo o tamanho do próprio texto de exemplo). `CaixaTabela` é a caixa que rola a tabela de lado no celular, com nome e foco de teclado: obrigatória em tabela só de leitura, que não tem botão para o teclado chegar (WCAG 2.1.1; usada por 5, 10 e 11). A tabela mostra e edita; quem busca e grava é a tela, por props (`aoAdicionar`, `aoSalvar`, `aoExcluir`...).

---

## 9. Componentes e hooks reutilizáveis

### `components/crud/`

| Componente | Papel |
|---|---|
| `modal-ficha.tsx` | casca de todo modal de Consultar, Alterar e Criar: fundo escurecido, cartão preso no topo, cabeçalho (título, subtítulo, ⓘ `ajuda`, `badges`, `acoesCabecalho`), corpo e rodapé. Só aparece pronto (`carregando` mostra a pílula "Carregando..."); `variasTelas` abre na altura cheia. Fecha pelo X, pelo clique no fundo (desligável) e pelo Esc. |
| `modal-detalhe.tsx` | modal de explicação (título, chave técnica, selo, seções) |
| `ficha-consulta.tsx` | `SecaoFicha` e `CampoFicha`: as seções e campos dos modais de Consultar (campo de leitura, não campo desabilitado: desabilitado promete "poderia editar"); `SecaoFicha` com `colunas` 1 ou 2, e `centralizada` (uma linha de números de ponta a ponta); `FichaLadoALado`: duas seções vizinhas numa grade só, com as linhas alinhadas (Dados e Auditoria do Consultar Campanha); `CampoFicha` com `dica` põe a ⓘ logo depois do rótulo, como nos formulários (`acao` é outra coisa: um controle pequeno ao lado do valor, como a setinha de expandir). |
| `rodape-acoes.tsx` | `RodapeAcoes`: secundário à esquerda (Cancelar, Fechar), ações à direita, com "Salvando..." enquanto `ocupado`; `perigo` usa o botão vermelho; `aparenciaIndisponivel` deixa a ação com cara de indisponível, mas clicável (`aria-disabled`); `formulario` submete um `<form>` pelo id; `cancelarDesabilitado` para o secundário que não se aplica (Desfazer sem nada alterado). Sem `largura`, ela sai pelo número de botões (dois ou três); `md` é para rótulo de ação longo. Todo par de ações do sistema passa por ele, também no fim de uma seção (Pontuação, contestação do score) |
| `resumo-alteracoes.tsx` | a frase do rodapé dos Alterar: o que mudou e ainda não foi salvo. Entra pelo `RodapeAcoes` (prop `mudancas`), que a põe à esquerda dos botões |
| `use-alteracao-nao-salva.ts` | `useFecharComAviso(sujo, aoFechar)`: o que todo modal de criar/alterar usa (aviso nativo do navegador com alteração não salva e o `fechar` que pergunta antes de sair); `confirmarSaida` e `useAvisoAlteracaoNaoSalva` soltos, para quem não é modal (Minha Conta) |
| `badge-status-campanha.tsx` | o selo de status de uma campanha, igual em todo lugar, com "Em breve" (seção 13) |
| `badge-status-denuncia.tsx` | o selo da situação de uma denúncia (pendente, em contestação, resolvida, improcedente) |
| `filtro-partes.tsx` | `FiltroPartes`: filtro fixo no topo do corpo do modal, com cara de aba. "Geral" mostra tudo; cada outra opção mostra só aquela parte, e as outras ficam escondidas (`hidden`), não desmontadas: troca instantânea, nada do que está sendo editado se perde. Usado no Alterar Usuário, no Consultar Campanha e no Alterar Campanha (Geral, Dados, Orçamento e cronograma e, para o dono, Atualizações, Comentários e Encerramento quando existem; avisos do topo e a decisão da Bancada aparecem em todas as partes) |
| `modal-termo.tsx` | o padrão de todo termo para ler (o do Criar conta): `ModalTermo` (modal largo, título, versão, "Tela cheia" no cabeçalho, texto rolando por dentro), e as peças `TextoTermo` e `BotaoTelaCheia` para o upgrade de pesquisador. Usado no Criar conta, na tela de aceite pendente, no Consultar Termo de Uso e nos aceites do Consultar Usuário. Criar e Alterar Termo continuam com a `CaixaTextoLongo` (é edição) |
| `badge-status-encerramento.tsx` | o selo da situação de um pedido de encerramento antecipado (pendente, aprovado, rejeitado, cancelado) |
| `badge-status-pesquisador.tsx` | o selo Ativo/Suspenso do pesquisador (Consultar Usuário, Minha Conta e, depois, o perfil público) |
| `badge-booleano.tsx` | o selo Sim/Não |
| `acao-linha.tsx` | ícone + texto + dica de cada ação de linha; a dica de ação indisponível é desenhada fora da tabela (portal), para não ser cortada |
| `botao-criar.tsx` | o "Criar" do topo das listas |
| `mensagem-erro.tsx` | o texto de erro em destaque (`role="alert"`, marca `data-mensagem-erro` para a tela rolar até ele) |
| `caixa-aviso.tsx` | a caixa colorida de aviso ("O que acontece de verdade", "Não dá para...") |
| `caixa-texto-longo.tsx` e `tela-cheia.tsx` | texto longo (termo de uso): a caixa estica até o fim do modal, mostra a contagem e tem "Tela cheia" (que fecha com Esc sem fechar o modal) |
| `colunas/5-coluna-acoes.tsx` + `tabelas/caixa-tabela.tsx` | A coluna Ações é uma só no painel inteiro: `CabecalhoAcoes` e `CelulaAcoes` (ações do contrato) ou `CelulaAcoesLivre` (ações fora dele, como Endossar e o Salvar da edição na linha) também nas tabelas pequenas dos modais (Atualizações, Comentários, Orçamento e Cronograma). A `CaixaTabela` dessas tabelas usa a mesma regra da GenericTable (`criarAjusteTextoAcoes`): quando a tabela não cabe, as ações ficam só com o ícone |
| `texto-resumido.tsx` | `TextoResumido`: texto que pode ser longo dentro de uma tabela (comentário, relato, justificativa, alvo, título de campanha) ocupa uma linha só; quando não cabe, aparece "ler tudo", que expande a própria linha ("ler menos" recolhe). O corte é medido na tela, não por número de letras. Na tabela genérica, liga-se por coluna com `umaLinha: true` (Alvo das Denúncias, título em Campanhas, Aprovar Campanhas e Minhas Campanhas, campanha nos Pedidos de Encerramento, parâmetro em Parâmetros do Sistema) |
| `estado-vazio.tsx` | lista vazia que orienta: ícone, o que apareceria ali e o próximo passo. `compacto` põe o ícone ao lado do texto, para seção pequena dentro de ficha ou modal; toda seção vazia do painel usa ele, nunca um "Nenhum ..." escrito à mão |
| `indicador-etapas.tsx` | o indicador de passo a passo (Criar Campanha) |
| `secao-suspensao.tsx` | a seção de moderação (suspender e revogar) usada pela conta e pelo poder de pesquisador |
| `modal-excluir-item.tsx` e `modal-excluir-comentario.tsx` | exclusões com confirmação. `ModalExcluirItem` serve os catálogos, a versão do Termo (`badges`) e o usuário (`bloqueado` até o e-mail digitado, com a confirmação no `extra`) |
| `barra-progresso.tsx` | quanto da meta já foi arrecadado |
| `bloco-log-auditoria.tsx` + `log-auditoria-painel.tsx` + `tabelas/5-tabela-historico-alteracoes.tsx` | o "Ver log" abaixo de uma listagem: paginado pelo servidor, com o mesmo rodapé (Mostrar 10/20/30/todos) das tabelas e do Registro de Chamadas, e a mesma letra monoespaçada pequena dele. Colunas iguais em toda tela: Registro, Ação, Campo alterado, De, Para, Quem e Quando; numa alteração, cada campo que mudou ocupa uma linha alinhada nas três colunas (tirado da linha inteira que o log guarda antes e depois); coluna sensível aparece como "(protegido)". O nome de cada coluna vem de `log-auditoria-nomes.constants.ts` (pelo nome da coluna, igual em toda tabela); coluna que não está lá aparece com o nome do banco. Recebe a mesma `chaveRecarga` da tabela: salvar num modal não recarrega a página, e é ela que faz o log aberto buscar de novo. Larguras fixas por coluna (não mudam ao trocar de página) e uma linha por registro: alteração de vários campos mostra o primeiro e um "+N", que expande a linha |
| `use-linhas-vazias.ts` + `linhas-vazias.tsx` | as linhas vazias que completam a última página (só com mais de uma página e nunca em "todos"), na altura medida de uma linha de verdade, descontando a diferença de meio pixel das bordas da primeira e da última linha. Usadas pela tabela genérica, pela tabela das bancadas da área de testes e pelo "Ver log": as três ficam com a mesma altura em toda página |
| `modal-confirmacao.tsx` | `ModalConfirmacao`: janelinha que abre por cima da janela atual para uma decisão humana que pesa. Diz as consequências em texto simples e pede o OK (Voltar ou Confirmar, vermelho com `perigo`). Com `exigirCiencia`, o Confirmar só libera depois de marcar "Li e entendo as consequências". Usada em Recusar e Aceitar contestação |
| `confirmacao.ts` / `confirmacao-global.tsx` | `pedirConfirmacao({ titulo, texto, rotuloConfirmar, perigo })` devolve uma promessa de sim ou não, para quem precisa da resposta no meio de uma função: `if (!(await pedirConfirmacao({...}))) return;`. Quem mostra a janela é o `ConfirmacaoGlobal`, montado uma vez em `main.tsx`, que reaproveita o `ModalConfirmacao`. O sistema não usa `window.confirm` (a caixa do navegador ignora o tema e o A-/A+); a única pergunta do navegador que fica é a de fechar a aba com alteração não salva, que nenhum site consegue trocar. |
| `botao-mostrar-esconder.tsx` | `BotaoMostrarEsconder`: o botão que mostra e esconde um painel logo abaixo ("Ver log", "Ver registro de chamadas"), com a setinha e o contador opcional; `aria-expanded` diz ao leitor de tela se está aberto |

### `components/input/`

| Componente | Papel |
|---|---|
| `campo.tsx` | `Campo`: rótulo + campo + dica ou erro. O campo vem por função (`({ atributos, classeErro }) => <input {...atributos} />`), para servir a input, select e textarea; `atributos` liga rótulo, erro e dica para o leitor de tela |
| `contador-caracteres.tsx` | "120 de 5.000 caracteres", com o limite de Parâmetros; vermelho acima do limite. Conta como o banco (`contarCaracteres`: um emoji vale 1) |
| `confirmacao-digitada.tsx` + `confirmacao-confere.ts` | "Digite o e-mail para confirmar"; `classeRotulo` para rótulo sobre fundo colorido |
| `caixa-somente-leitura.tsx` | `CaixaSomenteLeitura`: um valor que só se lê (CPF atual, score), na mesma caixa dos campos ao lado, para alinhar com eles; ao tentar escrever, apagar ou colar, mostra a dica "Apenas leitura" (classe `dica--aberta`), que some quando o foco sai. Para mostrar um dado fora de formulário, sem caixa, continua `CampoSomenteLeitura` |
| `caixa-busca-sugestoes.tsx` | caixa de busca com lista "ID: x  Nome", que fecha ao clicar fora |
| `caixa-marcacao.tsx`, `campo-cpf.tsx`, `medidor-senha.tsx` | caixa de marcação, CPF com máscara, força da senha |
| `input-dinheiro.tsx` | `InputDinheiro`: valor em reais no estilo caixa registradora, o dos aplicativos de banco (digitar 1, 2, 3, 4, 5 mostra R$ 123,45; colar "1.234,56" também serve). Guarda "123.45", o formato que `Number()` e a API entendem. Usado na meta (Criar e Alterar Campanha), no valor do item de orçamento, no "A partir de" da recompensa e no Contribuir do T5 |
| `botao-mostrar-senha.tsx` | o olho dentro da caixa de senha (Cadastro, Redefinir senha, Minha Conta); o estado fica em quem usa, porque vale também para "Confirmar senha" |
| `caixa-senha-nova.tsx` | `CaixaSenhaNova`: a caixa da senha nova com o olho e o medidor de força, dentro de um `Campo` (Cadastro, Redefinir senha, Minha Conta). A caixa "Confirmar" fica em quem usa. O placeholder vem de `PLACEHOLDER_SENHA` (`services/3-auth/constants/senha.constants.ts`) |
| `seletor-foto-perfil.tsx` | o avatar editável com o fluxo de upload inteiro. Nunca salva sozinho: devolve ao pai (`aoAlterar`), com três estados (foto nova, remoção pedida, nada escolhido) |
| `seletor-imagem-capa-campanha.tsx` | seletor da imagem de capa da campanha, com prévia e upload no contexto `campanha`; devolve ao formulário os estados de imagem escolhida ou removida |

### `components/layout/`

`layout.tsx` (cabeçalho, breadcrumb, `<main>` e rodapé das rotas restritas), `header.tsx`, `footer.tsx`, `logo-marca.tsx` (o logo, seção 12), `breadcrumb.tsx`, `avatar-usuario.tsx`, `tooltip.tsx`, `carregando.tsx`, `limite-erro.tsx`, `pagina-nao-encontrada.tsx` (todo endereço que não existe, no site e no painel: a rota `*` do `App.tsx`), `barra-abas-botoes.tsx`, `barra-carregamento/`, `toast/` e `cabecalho/` (busca global, menu do usuário, sino, controles de tema e de fonte, entrar como). As páginas públicas usam `layout-publico.tsx`. Cabeçalho e rodapé são ÚNICOS no sistema: `footer.tsx` e `header.tsx`, com `variante="publico"` (links de navegação, "Submeter pesquisa" e a gaveta de menu no celular) ou `variante="painel"` (o painel navega pelo menu lateral).

📌 **Destaques:**
- **`LimiteErro`:** um erro de renderização mostra um aviso no lugar do trecho que quebrou (com botão de recarregar), em vez de tela em branco. Em volta do conteúdo de todas as páginas e da área do painel (o menu continua de pé). Recomeça ao trocar de página.
- **Avisos (toasts, `toast-provider.tsx`):** fila de até 3, sucesso some em 6 s e erro em 10 s, acima dos modais. Com o mouse em cima, ou o foco do teclado dentro do aviso, o tempo para e volta de onde estava ao sair: é o que a WCAG 2.2.1 (tempo ajustável) pede para mensagem que some sozinha, e o que GitHub e Gmail fazem. Aviso igual não empilha: recomeça o tempo com uma pulsada leve. Quem sai encolhe e os de baixo sobem deslizando. Três tipos: sucesso (verde), aviso (laranja, a ação deu certo mas pede atenção, como a pontuação que caiu; mesmo tempo do sucesso) e erro (vermelho). Erro é `role="alert"`; sucesso e aviso, `role="status"`.
- **Dica (`tooltip.tsx`):** `.dica` + `<Dica texto />` dá nome visível a qualquer controle; abre no `:hover` e no foco de teclado (`:focus-visible`), nunca no foco de clique (senão ficava presa depois de fechar um modal). `Tooltip` é o ⓘ avulso (`baixo`, `aoClicar` para abrir um modal com a explicação longa, `badge`). `<Dica>` é `aria-hidden`: o nome acessível mora no gatilho. `title` nativo só onde o elemento não é interativo.
- **`AvatarUsuario`:** cor da inicial pelo nome (sempre a mesma, sem guardar nada); foto que não carrega vira a inicial.
- **Tema e fonte são do dispositivo, não da conta** (`localStorage`): preferência por conta exigiria tabela própria.
- **Sino (`sino-atividade.tsx`):** duas abas na `BarraAbasBotoes`. **Notificações**: os avisos do sistema para a própria conta (`GET /notificacao-interna`), recarregados a cada abertura; o número no sino é o de não lidos (`/notificacao-interna/nao-lidas`), conferido a cada 30 segundos com a aba do navegador à vista e ao voltar para ela (com a lista aberta, a lista inteira), e clicar num aviso o marca como lido ("Marcar todas como lidas" no rodapé). **Minha atividade**: as últimas ações da própria conta (`GET /log-auditoria/minha-atividade`). Uma aba que falha fica vazia, sem toast: o sino é um extra.
- **Mensagens (`views/27-notificacao/listar-modelos-mensagem.tsx`, Configurações):** o texto de cada aviso por evento e canal (`modelo_mensagem`), com Alterar e Consultar em modal e o histórico de alterações. Sem Criar nem Excluir: cada aviso nasce de um gatilho do banco. A explicação das marcas (`{{campo}}`, trechos) abre pelo botão "Guia de formatação", na linha do rótulo Texto, numa janela por cima (`ModalDetalhe`; longa demais para a bolha da dica, que o corpo do modal cortaria); os campos de cada tipo ficam na dica abaixo da caixa. Nos dois avisos de que um fluxo depende (confirmar o e-mail, criar nova senha), o "Ligado" é livre (o admin decide) e um aviso vermelho diz o que para de funcionar.
- **Busca global (Ctrl+K):** usuários, papéis, permissões, parâmetros e navegação, carregados na primeira abertura; busca no navegador.
- **Entrar como (`dev-login-rapido.tsx`)** e o "Redefinir senha" de desenvolvimento usam a senha do seed de demonstração (`SENHA_DEV`) e só existem em `npm run dev` (`import.meta.env.DEV`): somem do build de produção.

### Hooks (`services/constant/hook/` e módulos)

| Hook | O que resolve |
|---|---|
| `useEnvio` | o "enviar" de todo formulário: limpa o erro, liga `ocupado`, chama a API, reporta o erro, desliga |
| `useErrosFormulario` | erro embaixo de cada campo na tentativa de enviar, com o cursor no primeiro (seção 14) |
| `useBuscar` | buscar dado quando algo muda, descartando resposta atrasada; serve também ao "carregar para editar" (`aoChegar`) |
| `useCrudModais` | o estado criar/alterar/consultar/excluir/recarregar de toda listagem; `chaveRecarga` vai para a `GenericTable` (prop de mesmo nome), que busca de novo quando ela muda |
| `useAvisoScore` (`6-perfil-pesquisador`) | depois de uma ação que mexe na pontuação: lê a nota antes e depois e mostra "score total +N pontos" (laranja quando perde) |
| `useFocoPreso` | foco preso na janela aberta, Esc fecha só a de cima, foco volta para quem abriu |
| `useOpcoesDiasSuspensao` | os prazos de suspensão vindos de Parâmetros |
| `useFecharAoClicarFora` | menu, lista ou filtro que fecha ao clicar fora; `comEsc` fecha também com a tecla Esc |
| `useRegrasCampanha` | as regras de campanha de Parâmetros (meta mínima, prazos, prazo sugerido, mínimos de orçamento e cronograma, limite da descrição) |
| `useDecisaoAprovacao` / `usePronta` | aprovar e rejeitar uma campanha, e se ela está pronta para aprovar (seção 13) |

Utilitários comuns que valem citar (`services/constant/util/`): `validacao.util.ts` (`emailValido`, `cpfValido` e `cnpjValido`, uma conta de dígito verificador só, para o Cadastro e a chave Pix), `suspensao.util.ts` (`suspensaoVigente`: a data até quando uma suspensão da conta, do pesquisador ou de um papel vale, ou null) e, no módulo de campanha, `form-campanha.util.ts` (o formulário dos dados da campanha, igual no Criar e no Alterar).

Peças de tela compartilhadas entre módulos: `views/1-usuario/modais-usuario.tsx` (`ModaisUsuario`: Alterar, Consultar e Excluir de uma conta, abertos de Usuários, Pesquisadores e da Bancada do Pesquisador) e `views/7-link-academico/links-academicos-do-usuario.tsx` (a tabela de links de um pesquisador, no Alterar Usuário e no upgrade, travada até o perfil existir).

### Roteiro de um módulo novo (para não refazer o que já existe)

**Em palavras simples:** antes de escrever uma tela nova, usar as peças prontas abaixo. Cada uma já resolve um detalhe que levou tempo para acertar (o modal que não "dança", o erro no lugar certo, o aviso de alteração não salva, a recarga da lista).

1. **API (`services/N-modulo/api/`):** catálogo simples usa `criarApiCatalogo`; o resto segue o padrão da seção 6, sempre com `authFetch`. Valores fixos do banco (enum) vêm de `enums-do-banco.gerado.ts`, nunca escritos à mão.
2. **Lista:** `GenericTable` com `colunas` tipadas, `acoes` e, se precisar, `filtrosFacetados`; o estado dos modais vem de `useCrudModais`, e a `chaveRecarga` dele vai para a tabela. A função `listar` fica num `useCallback` só com o que ela usa (sem truque de dependência). Abaixo, `BlocoLogAuditoria` com o nome físico da tabela e a mesma `chaveRecarga`.
3. **Modais:** casca `ModalFicha`; leitura com `SecaoFicha`/`CampoFicha`; formulário com `Campo`; rodapé com `RodapeAcoes` (com `mudancas` no Alterar); `useFecharComAviso` para o fechar; `useEnvio` para salvar e `useErrosFormulario` para os erros embaixo dos campos.
4. **Limites e textos de regra:** sempre de Parâmetros (`useConfiguracoes().obterNumero(chave, reserva)`), com a reserva igual ao valor do seed. Tamanho máximo de campo (`maxLength`) igual ao da coluna no banco.
5. **Cores e tipografia:** só tokens e as classes da seção 11; nada de cor crua do Tailwind nem hexadecimal.
6. **Selo de situação:** um `badge-status-*.tsx` por entidade, com rótulos e classes num arquivo de constantes do módulo.

---

## 10. Estado global: os providers

```jsx
<StrictMode>
  <BrowserRouter>
    <ConfiguracoesProvider>
      <ToastProvider>
        <App />
```

| Provider | Para quê |
|---|---|
| `ConfiguracoesProvider` (`services/11-configuracoes/context/`) | carrega os parâmetros públicos ao abrir o site, de novo ao voltar para a aba (no máximo a cada 30 s) e depois de uma alteração no painel (`recarregar()`, chamado pelo Alterar de Parâmetros e pelo Sincronizar tarifas), e expõe `obterConfiguracao(chave, padrao)` e `obterNumero(chave, padrao)` (limites, prazos e valores; o padrão também vale se a linha não for número): nenhuma regra de negócio escrita no JSX. Converte o valor pelo `tipo` da linha e só usa linhas ativas. O `padrao` é só o valor durante o carregamento |
| `ToastProvider` (`components/layout/toast/`) | `useToast().mostrar(titulo, descricao, tipo)` |

📌 **Critério para um módulo ganhar `context/`:** o dado é lido por telas **sem parentesco** e é caro ou errado buscar de novo. Parâmetros passam; a lista de campanhas não (cada tela busca a sua). Formato: uma pasta `context/` só, com contexto e provider em arquivos separados (o recarregamento rápido do Vite quebra quando um arquivo mistura componente e hook).

📌 **A autenticação não usa `context/`:** o `auth` desce por prop desde `App.tsx` para os layouts e páginas, inclusive a área pública e as áreas autenticadas fora do painel. Não há estado de sessão duplicado nos layouts.

---

## 11. CSS, Tailwind e temas

**Arquivos, na ordem:** `tailwind-theme.css` (o `@theme` do Tailwind: as 4 cores-mãe da marca, as fontes e o ponto de quebra `painel:`) e o manifesto `0-style.css`, que importa `1-cores.css` (tokens de cor dos temas), `2-tipografia.css` (os tamanhos de texto e as classes de texto), `3-base.css` (raio, sombra, camadas, tempos de transição e animação, alturas e larguras por papel, reset de tag), `4-componentes.css` (botões, campos, selos, dicas, avisos, peças), `5-crud.css` (tabelas e modais), `6-admin-shell.css` (menu lateral e área do painel). O ajuste de celular de cada peça fica junto da peça (há ainda um arquivo das ferramentas internas de desenvolvimento, que não vai para o build de produção). O `tailwind-theme.css` fica sozinho porque nenhum `@import` pode vir depois do `@import 'tailwindcss'` no mesmo arquivo.

📌 **Zero valor escrito à mão.** Cor, tamanho de texto, raio, sombra, largura, camada e tempo de animação são tokens ou classes; um token usado em poucos lugares leva, em cima, um comentário de uma linha dizendo onde; nas telas, só a escala do Tailwind (espaço, layout, canto, sombra). Cor crua só nas 4 cores-mãe do `@theme`.

📌 **Tema por atributo.** `ControleTema` grava `data-tema` (claro, escuro ou sistema) e `data-tema-efetivo` (claro ou escuro) no `<html>`; `1-cores.css` tem um bloco de tokens para cada tema, e nenhum componente precisa saber que o tema mudou. O "sistema" é resolvido com `matchMedia`. Por isso o JSX usa classes semânticas (`fundo-cartao`, `texto-forte`, `borda-padrao`), que trocam de valor com o tema. O rodapé é sempre escuro, com tokens próprios (`--cor-rodape-*`), independente do tema.

📌 **Contraste conferido.** Texto normal pede 4,5:1 e borda de campo 3:1. Fundo verde com texto usa `--cor-fundo-marca-forte` (5,41:1), texto verde usa `--cor-texto-marca` (`#0b7a45` no claro, `#2fbf71` no escuro), e a borda dos campos usa `--cor-borda-campo`. `npm run contraste` confere os pares nos dois temas e sai com erro se algum ficar abaixo; ele só mede cor sólida, então não substitui o axe.

📌 **A área pública usa o CSS da restrita** ("restrita manda"): `7-publico.css` não sobrescreve cores, fontes, raios e sombras dentro do `.layout-publico`. A exceção é o degradê azul-escuro das superfícies escuras da pública (`--gradiente-hero`, cianotipo e verde-petróleo), definido em `:root` no `7-publico.css`. Os tokens de medida ficam no `3-base.css`.

---

## 12. Marca: logo, favicon e ícone do iPhone

**Em palavras simples:** a marca aparece em três lugares, e cada um tem o próprio arquivo de imagem. O **logo** é o desenho dentro do site (cabeçalho e rodapé). O **favicon** é o desenho pequeno na aba do navegador. O **ícone do iPhone** é o que aparece quando alguém salva o site na tela inicial do celular, como se fosse um aplicativo. Trocar um deles não troca os outros.

### Que arquivo muda o quê

| Arquivo | Onde fica | O que muda | Quem lê |
|---|---|---|---|
| `logo-completo.png` (960 × 640, fundo transparente) | `react/src/assets/marca/` | O logo do **cabeçalho**, do **rodapé** e da tela de **login**, juntos | `LogoMarca` (`components/layout/logo-marca.tsx`), a única peça que desenha o logo |
| `logo-simbolo.png` (512 × 512, fundo transparente) | `react/src/assets/marca/` | Nada, por enquanto: é a versão quadrada, guardada para quando um lugar pedir um logo quadrado | ninguém |
| `favicon.ico` (16, 32 e 48 dentro do mesmo arquivo) | `react/public/` | A aba, nos navegadores antigos e nos programas que procuram `/favicon.ico` sozinhos | `index.html` |
| `favicon-32.png` e `favicon-16.png` | `react/public/` | A aba, nos navegadores atuais (cada tela usa o tamanho que pede) | `index.html` |
| `apple-touch-icon.png` (180 × 180, **fundo branco**) | `react/public/` | O ícone do atalho na tela inicial do iPhone | `index.html` |

**Para trocar hoje:** substituir o arquivo por outro **com o mesmo nome e o mesmo formato** e gerar o site de novo (`npm run build`, ou só salvar com o `npm run dev` aberto). Nenhuma linha de código muda. Para trocar a marca inteira, são os 5 arquivos de `public/` e o `logo-completo.png`.

📌 **`assets/` e `public/` não são a mesma coisa.** O que está em `src/assets/` é importado pelo código: no build, o arquivo ganha um nome novo a cada mudança (`logo-completo-a1b2c3.png`), então o navegador nunca mostra a versão velha. O que está em `public/` é copiado como está, com o nome de sempre, porque o navegador e o iPhone procuram esses nomes exatos.

📌 **O logo tem 40 px de altura e a largura que o desenho pede** (`h-10 w-auto`; no login, 56 px, `h-14`, passado por quem usa). O desenho é mais largo que alto (3 por 2); num quadrado de 40 × 40, ficaria com uns 21 px de altura. O nome "CrowdAcadêmico" ao lado é texto, não imagem: muda de cor com o tema e o leitor de tela lê. A imagem é decorativa (`alt=""`), porque o link em volta já se chama "CrowdAcadêmico, página inicial".

📌 **Por que um arquivo para cada lugar, e não um só, encolhido pelo navegador:**
- **Peso:** o navegador baixa o arquivo inteiro antes de encolher; um favicon de 16 px viria do logo de centenas de KB.
- **Nitidez:** encolhido pelo navegador, o desenho fica borrado em 16 px; o arquivo preparado com um filtro bom fica mais nítido.
- **Regras diferentes:** o iPhone pinta de preto o fundo transparente, então o ícone dele precisa de fundo sólido, e o logo do site precisa de fundo transparente.
- **Nomes fixos:** o iPhone, os buscadores e alguns programas procuram `apple-touch-icon.png` e `favicon.ico` pelo nome, sem passar pelo código.

O formato que serviria para todos os tamanhos com um arquivo só é o SVG (desenho feito de fórmulas). O logo tem sombreado e reflexos: convertido em SVG, ficaria pior que o PNG.

**Caso-limite:** depois de uma troca, a aba pode continuar com o ícone antigo. É o navegador guardando a versão velha (os arquivos de `public/` mantêm o nome); Ctrl+F5 resolve, e quem visita pela primeira vez já vê o novo.

**Ainda não existe:** trocar o logo e o ícone pelo painel, sem mexer no código (aba Identidade Visual do Dashboard, seção 16).

## 13. As telas

### Entrada e conta

- **Login, Cadastro, Esqueci a senha, Criar nova senha, Verificar e-mail** (`views/3-auth/`): cartão solto no meio da página. O cadastro exige o aceite do Termo de Uso vigente (lido do banco, aberto num modal largo com "Tela cheia"; "Li e concordo" marca a caixa).
- **E-mails** (módulo `4-mail`): a confirmação de conta e o "Esqueci a senha" saem pela fila de e-mails. Em desenvolvimento, o provedor de teste guarda os e-mails na T6 do Campo de Testes, e o cadastro também mostra o link de confirmação num alerta. O "Esqueci a senha" responde igual para e-mail existente ou não. **Quem já está logado** não abre o Cadastro (vai para a página inicial) nem o Login (vai para onde iria depois de entrar),; voltar ao passo 1 do Cadastro esquece a tentativa de envio, e os campos só voltam a ficar vermelhos numa tentativa nova.
- **Aceite de nova versão do Termo de Uso (RF-015):** com aceite pendente (vem do login e da renovação), o `AdminLayout` mostra `TelaAceiteTermoUso` no lugar do painel, e o `LayoutPublico` no lugar do conteúdo da área pública, da Minha Conta e do Estúdio: "Li e aceito" ou "Sair". O backend recusa as outras rotas com 403 até o aceite.
- **Minha Conta** (`/minha-conta/:aba`): área autenticada fora do painel, com faixa de identidade e abas que são rotas (Perfil, Segurança, Minhas atividades, Financeiro, Privacidade), no esqueleto comum da área do usuário (`LayoutAreaUsuario`, o mesmo do Estúdio), com a capa (`CapaMinhaConta`: foto, saudação e os números da conta) no topo. **Minhas atividades** (`aba-minhas-atividades.tsx`): as campanhas e os pesquisadores que a conta segue, com a situação de cada campanha (RF-089), e as denúncias que a conta recebeu. Perfil reúne os dados acadêmicos e links; o formulário do upgrade para pesquisador também permite informar links antes de criar o perfil. Perfil mostra ainda a contestação do score quando a conta tem perfil de pesquisador. Privacidade é a última aba (exportar os dados e excluir a conta, com confirmação digitada).

### Site público e Estúdio do Pesquisador

- **Layout público** (`components/layout/layout-publico.tsx`): cabeçalho, navegação, controles de tema e fonte, menu da conta, conteúdo e rodapé próprios. As páginas sob esse layout estão em `ROTAS`; algumas, como checkout e Estúdio, exigem sessão ou aplicam regras próprias de acesso. Minha Conta fica em `ROTAS_CONTA`, com seu próprio layout e guarda de login.
- **Páginas públicas** (`views/publico/`): Home, Explorar, página de campanha e atualizações, perfil público do pesquisador, Como funciona, Sobre, Termos, notificações, criação de campanha, checkout e confirmação do apoio. As telas de campanha e perfil usam dados da API; a página do perfil permite seguir o pesquisador e mostra a contagem de seguidores.
- **Apoiar e acompanhamento:** o "Apoiar" da campanha abre `ModalApoiar`, que cria a contribuição pela API; no Pix mostra o QR ali mesmo (`PainelPix`), no cartão e no boleto manda a pessoa para a página do Asaas; `ApoioConfirmado` (`/apoio-confirmado`) lê o apoio guardado na aba (`apoio-em-andamento.util.ts`) e consulta a situação. `/checkout` só redireciona links antigos. Fluxo completo: `DOCUMENTACAO_FINANCEIRO.md`, seção 2.4.
- **Modal Apoiar** (`views/publico/modal-apoiar.tsx`): valor (R$ 50 já marcado), forma de pagamento em cartões (o que a pessoa não pode resolver some, como cartão e boleto na campanha Tudo ou Nada, que ganha a explicação; o que ela pode resolver, como entrar na conta, aparece apagado com o caminho), se o valor entra no Mural dos apoiadores, numa caixa de destaque (e "Apoiar como anônimo", com conta), resumo com a tarifa e o total (também no botão), ciência do flexível e aceite dos Termos. O botão parece apagado enquanto falta algo, mas o clique leva até o que falta. Pix: o QR aparece no próprio modal (`painel-pix.tsx`, desenhado com a biblioteca `qrcode` quando o provedor não manda a imagem; no sandbox pode vir o QR de teste); cartão e boleto vão à página do Asaas. `services/22-contribuicao/util/apoio-em-andamento.util.ts` guarda o apoio na aba (sessionStorage) para `/apoio-confirmado`.
- **Chave Pix** (`views/24-conta-recebimento/campos-chave-pix.tsx`): os campos de tipo e chave, com máscara por tipo (`services/24-conta-recebimento/util/chave-pix.util.ts`: CPF, CNPJ, telefone, e-mail e chave aleatória, as mesmas regras do Nest), usados na Minha Conta, no Cadastro como pesquisador e no "Quero ser pesquisador" (opcional nos dois últimos; `services/24-conta-recebimento/util/salvar-chave-pix.util.ts` salva depois de criar o perfil). O Estúdio avisa quem tem campanha e não tem chave confirmada.
- **Estúdio do Pesquisador** (`/estudio-pesquisador/:secao`): área autenticada para contas com perfil de pesquisador. As seções Campanhas, Recompensas, Atualizações, Comentários e Contribuições têm URLs próprias; a rota base abre Campanhas. O menu usa links de rota, então endereço direto, voltar e recarregar preservam a seção. Na seção Campanhas, as tabelas mostram a situação, o arrecadado, a meta e as métricas do RF-090/091 (doadores, valor líquido, repasse e taxa ficam no Consultar). O botão "Nova campanha" abre o **mesmo modal de criar campanha do painel** (`views/12-campanha/modal-criar-campanha.tsx`, com `comRecompensas`).
- **Imagem da campanha** (`services/12-campanha/hook/use-imagem-campanha.ts`): um lugar só decide a imagem do cartão (Home, Explorar, perfil) e do fundo do banner. Ordem: a capa enviada; sem capa, o quadro parado do vídeo (YouTube pelo endereço fixo `i.ytimg.com/vi/<código>/hqdefault.jpg`; Vimeo pelo oEmbed público, pedido uma vez por vídeo); sem nenhum, o frasco. É só imagem: o cartão continua abrindo a página da campanha. A leitura do endereço do vídeo é a mesma do vídeo incorporado (`identificarVideo`, `video-incorporado.util.ts`).
- **Página da campanha** (`views/publico/campanha.tsx`): banner com a capa de fundo, ou o quadro do vídeo (`capaNoBanner` vale para os dois); o vídeo do YouTube ou do Vimeo incorporado (RF-057, `services/12-campanha/util/video-incorporado.util.ts`), ou a capa no lugar dele; abas Sobre o projeto, Orçamento (rosca de progresso por categoria com a legenda dos itens, RF-047) e Cronograma (linha do tempo), mais o botão Atualizações; o Mural dos apoiadores num cartão na largura toda, no fim da página, só quando a campanha oferece (RF-103); o botão Comentar ao lado de "Endosso", para pesquisador que não é o dono, abre o modal com o formulário ou a prévia do comentário (RF-096 e RF-100); os comentários endossados com a foto de quem comentou (`cartao-endosso.tsx`); as atualizações num modal (`lista-atualizacoes.tsx`); no cartão lateral, a arrecadação, a contagem regressiva da campanha "Em breve" (`contagem-regressiva.tsx`, RF-061), o "Apoiar esta pesquisa", o cartão de ações (`acoes-campanha.tsx`: seguir com a contagem de seguidores, compartilhar e denunciar) e o pesquisador responsável com o link principal (RF-027, `links-academicos.tsx` e `use-links-academicos.ts`).
- **Perfil do pesquisador** (`views/publico/perfil-pesquisador.tsx`, RF-028): título e vínculo, seguir, a pontuação, a data de cadastro do perfil, os links acadêmicos na ordem que ele definiu, as campanhas ativas e encerradas e as publicações; menu com denunciar e copiar o link.
- **Página inicial, Explorar e páginas institucionais:** a Home tem o carrossel de destaques (com Pausar/Continuar, WCAG 2.2.2, e sem avanço automático para quem pediu menos movimento) e os cartões de campanha (`componentes-campanhas.tsx`: na "Em breve", "Começa em N dias" e a duração da captação; nos 3 últimos dias, o prazo em vermelho). O Explorar busca por texto e filtra por área, status e modelo. Páginas próprias: Como funciona, Taxas e transparência (`/transparencia`, RF-063, com o simulador; o boleto só aparece quando está ligado), Perguntas frequentes (`/perguntas-frequentes`), Sobre e Termo de Uso. Um rodapé só, `components/layout/footer.tsx`.
- **Confirmação do apoio** (`views/publico/apoio-confirmado.tsx`): o apoio em andamento nesta aba (o Pix gerado no modal, ou a volta da página do Asaas no cartão); a situação é consultada a cada 15 s até o pagamento chegar, com a contagem da validade do Pix (RF-085). Quem confirma é o aviso do Asaas (webhook), nunca a tela.
- **Notificações:** a página `/notificacoes` (`views/publico/notificacoes.tsx`) lista os avisos do sino; no sino do cabeçalho (`components/layout/cabecalho/sino-atividade.tsx`), cada aviso abre num modal.
- **Rotas legadas de conta:** `/minhas-contribuicoes` e `/painel-doador` levam à aba Financeiro da Minha Conta; `/painel-pesquisador` e `/minhas-campanhas` levam ao Estúdio.

### Gestão do usuário

- **Usuários:** Alterar é uma tela só, que rola (sem abas): em cima, o que espera o Salvar (foto, nome, senha, perfil de pesquisador); embaixo, o que grava na hora (papéis, moderação, CPF, links acadêmicos). Um filtro no topo mostra uma parte só sem desmontar as outras; o cabeçalho mostra pílulas da situação; o rodapé diz o que mudou. Revogar papel pede confirmação; suspender pede motivo e prazo de Parâmetros.
- **Papéis & Permissões:** matriz Papel × Permissão, com o interruptor "Edição ligada/desligada" ao lado do título: começa desligado (só ✓ e -, nada clicável) e só com ele ligado cada célula concede ou revoga, para nenhum clique sem querer mudar uma permissão; a descrição de cada papel vem do banco (`papel.descricao`, editável no Alterar Papel), e o significado de cada permissão, de um dicionário (`permissao-nomes-amigaveis.constants.ts`); quem tem uma permissão é lido ao vivo.

### Configurações

- **Termo de Uso:** Criar, Consultar, Alterar e Excluir em modal. Versão aceita é só leitura (e não se exclui); "Começar da vigente" no Criar. Selos: Vigente, Substituída, Rascunho.
- **Tela de aceite (`views/5-termo-uso/tela-aceite-termo-uso.tsx`, RF-015):** mostra o termo pendente que `GET /termos-uso/pendente` devolver (o da conta ou o de pesquisador, com o nome certo no título). Com os dois pendentes, aceitar o primeiro mostra o segundo. Usa o `ModalTermo` (o padrão do termo do Criar conta, com "Tela cheia"). O X e o Esc encerram a sessão, como "Sair" (RF-015: com termo pendente só dá para ler, aceitar ou sair).
- **Pontuação (Score) (`views/11-configuracoes/pontuacao-score.tsx`, Configurações):** os pesos das 4 dimensões e, dentro de cada uma, os itens com "ligado" e peso, mostrando quantos pontos cada item vale na hora (a parte dele da dimensão); e as faixas de reputação (nome, descrição, de, até). Cada bloco tem Desfazer e Salvar; Salvar só liga sem erro (dimensões somando 100, faixas cobrindo 0 a 100 sem buraco), e o banco confere de novo. Salvar recalcula todo mundo. O aviso de "regra ainda não fechada" saiu do painel de score do Consultar Usuário.
- **Parâmetros do Sistema:** no topo, o botão "Sincronizar tarifas com o provedor", com um ⓘ explicando que a tarefa das 5h faz o mesmo sozinha; a descrição como nome; o campo de valor segue o tipo (Sim/Não, inteiro, decimal, e o campo de R$ para os parâmetros em reais, que a lista também mostra como R$). Chave de um par mínimo/máximo mostra o aviso de qual editar primeiro.
- **Áreas do Conhecimento, Tipos de Link, Motivos de Denúncia:** catálogos com a mesma API (`criarApiCatalogo`) e modais; Tipo de Link tem "Testar com um link".

### Campanha

- **Status e "Em breve".** `BadgeStatusCampanha` mostra o status em todo lugar. "Em breve" (RF-061) não é status do banco: é a campanha aprovada (`ativo`) com início no futuro, com selo azul próprio, e o filtro das listas tem a opção. As regras de status ficam num lugar só (`services/12-campanha/constants/status-campanha.constants.ts`): onde o banco aceita comentário novo, onde aceita atualização nova e quais já foram publicadas.
- **Campanhas:** a lista de todas, para a gestão, com o Consultar completo, só para ler, nesta ordem: dados, datas, financeiro com a barra do arrecadado, histórico de rejeições, orçamento e cronograma, atualizações publicadas, **comentários endossados** (no máximo o limite de endossos, na ordem do endosso: o que a página pública mostra), **denúncias** (só quando há alguma), **pedidos de encerramento** (só quando há algum) e **todos os comentários** (a gestão vê todos pela permissão de moderar). No topo, o `FiltroPartes` (Geral, Dados, Orçamento e cronograma, Atualizações, Comentários e, para a gestão, Moderação, só quando há denúncia ou pedido de encerramento); vale nos quatro lugares que usam o modal. Denúncias e comentários são **paginados pelo servidor** (`usePaginaServidor`): uma campanha pode ter milhares. Endossar e excluir ficam com o dono, em Minhas Campanhas. O Consultar também mostra o resumo das contribuições e a contagem de seguidores da campanha.
- **Atualizações** (grupo CAMPANHA, `/admin/atualizacoes`): o que os pesquisadores publicaram em todas as campanhas, a mais nova primeiro. Colunas id, título, campanha, quantos anexos, situação (Visível, Oculta pelo pesquisador, Oculta pela moderação) e data. Consultar mostra o texto e os anexos (cada um abre numa aba nova). Excluir (RF-053) abre `ModalExcluirAtualizacao` (o mesmo do dono, no Alterar da campanha). Só aqui, na moderação, aparece a caixa "Manter o registro", marcada por padrão: marcada, a atualização sai da página da campanha e fica guardada como Excluída; desmarcada, apaga de vez com os anexos. Excluir de novo uma que já saiu do ar apaga de vez. O pesquisador sempre exclui mantendo o registro (fica como prova) e não exclui de novo. Situações: Visível, Excluída pelo pesquisador, Excluída pela moderação. Sem 403: a RLS mostra tudo a quem tem `atualizacao_moderar` e, aos outros, as visíveis e as próprias ocultas.
- **Comentários** (grupo CAMPANHA, `/admin/comentarios`, permissão `comentario_moderar`): os comentários de todas as campanhas, o mais novo primeiro (`GET /comentario/moderacao`). Colunas id, comentário, autor, campanha, situação (Público (endossado), Só o dono da campanha vê, Oculto) e data. Não é um mural: só pesquisador comenta campanha de outro, e só o endossado fica público. A tela é para o caso excepcional de um comentário perigoso que ninguém denunciou: **Ocultar** (`PATCH /comentario/:id` com `ativo: false, endossado: false`) tira do ar e do endosso; **Mostrar de novo** devolve sem endosso. Só a moderação devolve ao ar um comentário oculto (`fn_bloqueia_reversao_moderacao_comentario`); quem ocultou fica no log de auditoria. O caminho normal continua sendo a denúncia.
- **Denúncias (`views/19-denuncia`, moderação):** a lista de campanhas e perfis denunciados (tipo, alvo, motivo, há quanto tempo espera a moderação e situação; quem denunciou e a data ficam na ficha), com filtro por situação e por tipo. A situação "Em contestação" não é gravada: é a denúncia já julgada com a contestação do pesquisador esperando análise (`situacaoDenuncia()`, `status-denuncia.constants.ts`); ela fica no topo com as pendentes e espera desde o dia da contestação. Enquanto isso, a decisão continua valendo (a procedente segue contando na pontuação); por isso não é uma situação nova no banco, que teria de guardar duas vezes o que `contestacao_status` já diz. Consultar abre a ficha só para ler; Alterar abre o julgamento: a situação e, ao decidir (resolvida ou improcedente), a justificativa obrigatória. Numa denúncia contra campanha ativa, "Procedente: encerrar a campanha" pede confirmação e a justificativa, e a campanha sai da página pública. `ModalDenunciar` (motivo só dos ativos do tipo certo, "Detalhes adicionais" opcional, coluna `relato` no banco) é a peça que a página pública vai usar; no painel, o dono da campanha usa para "Denunciar autor" de um comentário recebido (o comentário vai nos detalhes adicionais), e o Campo de Testes usa na coluna "denunciar": perfil de pesquisador no T1, campanha no T2 e no T4. Com a contestação do pesquisador já decidida, o Julgar abre só para leitura, com o aviso "Contestação já decidida": a situação não muda mais (o banco recusa com 91056).
- **Contestação do score (RF-034):** na Minha Conta, aba Perfil, `SecaoContestacaoScore` (`views/19-denuncia`) lista as denúncias procedentes contra o pesquisador (sem quem denunciou), com "Pedir revisão" (uma por denúncia, uma esperando por vez) e o resultado. Na tela de Denúncias, a coluna e o filtro "contestação"; com uma contestação esperando, o modal de julgamento troca a decisão normal por "Recusar contestação" e "Aceitar: denúncia improcedente", com justificativa.
- **Pedidos de Encerramento (`views/20-solicitacao-encerramento`, moderação):** os pedidos de encerramento antecipado (campanha, modelo, arrecadado, contribuições confirmadas, quem pediu, data e situação), com filtro por situação. Consultar abre o pedido só para ler; Alterar (só nos pendentes) abre a decisão: Rejeitar pede a justificativa; Aprovar mostra o que acontece com o dinheiro (Tudo ou Nada devolve, Flexível repassa) e pede confirmação. O encerramento direto aparece como aprovado, com "-" em quem decidiu.
- **Encerrar antes do prazo (Alterar do dono, campanha ativa):** `SecaoEncerramentoAntecipado`, no fim do Alterar Campanha (o pesquisador chega a ele pelo Estúdio). Sem nada arrecadado, "Encerrar campanha agora" com confirmação; com arrecadado, "Enviar pedido ao administrador", e a campanha continua recebendo apoio até a decisão. Com um pedido pendente, mostra o pedido e "Cancelar pedido". Embaixo, a tabela dos pedidos anteriores.
- **Aprovar Campanhas (fila):** Consultar abre a campanha só para ler (o mesmo Consultar das outras telas); Alterar abre a revisão com Aprovar e Rejeitar. "Esperando há X dias", contado da última entrada na fila (a mais antiga no topo; um reenvio zera a espera); sinal de score baixo. O modal de revisão mostra tudo o que é preciso ler, a lista "Pronta para aprovar?" e o motivo da rejeição. **Aprovar e rejeitar** vivem em `useDecisaoAprovacao` e nas peças de `views/12-campanha/decisao-aprovacao.tsx`: Rejeitar fica sempre clicável e, sem motivo, mostra o erro embaixo do campo; Aprovar fica apagado enquanto a campanha não está pronta.
- **Criar Campanha:** passo a passo de 4 etapas no mesmo modal (Dados, Orçamento, Cronograma, Revisão), salvando como rascunho a cada etapa. O botão da etapa Dados se chama "Salvar rascunho" (grava e avança), e um selo no topo do modal diz em todas as etapas se a campanha já está guardada ("Rascunho #N salvo", "alterações não salvas" ou "Ainda não salva"). Na Revisão: "Salvar rascunho" (verde, como os passos em sequência; fecha, tudo já está gravado) e "Enviar para aprovação", que parece indisponível enquanto o checklist tiver item vermelho, mas continua clicável (o banco diz o que falta). A data de fim é sugerida com a duração de Parâmetros (`prazo_sugerido_campanha_dias`, RF-073); meta e prazo são conferidos antes de enviar; a descrição tem contador (RF-076). O clique fora não descarta as etapas.
- **Alterar Campanha:** mesma arrumação do Consultar: os dados à esquerda e a Auditoria à direita; embaixo, na largura toda, o Financeiro (`SecaoFinanceiroCampanha`, a mesma peça do Consultar, com a Meta como campo enquanto a campanha não foi aprovada), o orçamento e o cronograma lado a lado e as seções do dono. os campos protegidos depois da aprovação aparecem só para leitura, com o aviso de por quê (a lista vem do banco). Rascunho e rejeitada têm "Enviar para aprovação" ou "Corrigir e reenviar"; datas vencidas oferecem reagendar mantendo a duração (RF-074). Para o **dono** de uma campanha já publicada: **Atualizações** (`SecaoAtualizacoesCampanha`, em tabela: "Nova atualização" e Alterar abrem `ModalAtualizacao` por cima, com título, conteúdo e anexos, arquivos de imagem ou PDF e links (RF-053: sem fase nem formato Como o "blog" do Kickstarter, do Catarse e do Experiment.com); Alterar muda título e texto; Excluir abre o mesmo `ModalExcluirAtualizacao` da tela Atualizações, sem a caixa: o pesquisador sempre mantém o registro; a que já saiu do ar fica com o Excluir indisponível, RF-052/053) e **Comentários recebidos** (`SecaoComentariosRecebidos`: endossar até o limite de Parâmetros, excluir ou excluir e bloquear, sem avisar o autor, RF-097/094). O modelo de financiamento é campo na campanha rejeitada (o rascunho troca pelo Criar em etapas); aguardando aprovação mostra só o selo, para não mudar o que o curador avalia, e depois da aprovação o banco congela.
- **Comentar:** sempre como a conta logada (`comentarioApi.criar`, `POST /comentario`), na Bancada da Campanha; só pesquisador ativo comenta, e quem não é vê o mesmo aviso de Minhas Campanhas, com o caminho do upgrade (`AvisoSoPesquisador`).
- **Seguir campanha e seguir pesquisador** têm serviços próprios em `services/16-seguir` (`seguir-campanha.api.ts`, `seguir-pesquisador.api.ts`): seguir, deixar de seguir e listar o que a conta segue; a contagem pública de seguidores aparece no perfil do pesquisador.
- **Recompensa = Mural dos apoiadores (`views/18-recompensa/secao-recompensas-campanha.tsx`):** uma por campanha, opcional. No Criar Campanha, o botão "Oferecer o Mural dos apoiadores" no fim da Revisão abre a seção num modal (só para o dono, `comRecompensas`); a parte "Recompensas" do Alterar (o dono cria, altera e exclui) e do Consultar (só leitura) mostra o valor mínimo, a mensagem e quem já está no mural (`MuralApoiadores`, `components/crud/mural-apoiadores.tsx`: a foto ou a inicial; anônimo com o ícone de pessoa). `ModalRecompensa`: valor mínimo e mensagem; com alguém no mural (`travada`), o valor fica só leitura e Excluir e Desativar somem (o banco recusa, 91067). No Estúdio, a aba Recompensas lista o mural de cada campanha. Na página pública, um cartão na largura toda, no fim da página, entre a campanha e o rodapé (não é aba; só aparece quando a campanha oferece), mostra o mínimo, a mensagem, os números (no mural, % da meta, arrecadado, apoio médio) e as fotos, com "Apoiar e entrar no mural". A aba Comentar também saiu: o botão "Comentar" em pílula dupla (a bola com o megafone, na cor da marca) ao lado de "Endosso", em Sobre o projeto, abre o `FormComentarCampanha` num modal: sem comentário, o formulário (a regra "um por campanha" numa dica ⓘ); com comentário, a prévia no cartão do Endosso (como o Alterar Comentário do Estúdio), Alterar e Apagar (os dois só sem endosso, RF-100; Apagar tira do ar e a vaga volta).
- **Líquido estimado (RF-091):** no Consultar, grupo Financeiro, o valor que o pesquisador receberia hoje e a taxa usada, vindos do Nest (a mesma conta do repasse).
- **Minha Conta, aba Financeiro (`views/22-contribuicao/aba-minhas-contribuicoes.tsx`):** o histórico de contribuições da conta (RF-009, RF-089), com o "Desistir do apoio" até `desistencia_prazo_dias` depois da contribuição (CDC, art. 49), com a situação de cada uma e a coluna Mural (se a pessoa está no Mural dos apoiadores daquela campanha).

### Campo de Testes (`src/30-campo-testes/`)

> **Em palavras simples:** o Campo de Testes é a parte do painel onde qualquer conta (o administrador, um usuário comum ou um pesquisador) faz, com a própria sessão, o que faria na área pública (comentar, seguir, denunciar, pedir upgrade, criar campanha), usando os mesmos endpoints. Serve para achar problema rápido. Tudo dele mora numa pasta só, e apagar essa pasta não quebra o sistema.

- O Campo de Testes usa o sistema; o sistema nunca importa o Campo de Testes. Ele entra por uma porta só: `src/30-campo-testes/plugin.ts` exporta as rotas e o contexto, e `services/router/campo-testes-opcional.ts` carrega esse arquivo com `import.meta.glob`, só em desenvolvimento. A regra `no-restricted-imports` do ESLint acusa qualquer import do sistema para dentro da pasta.
- **Por quê:** dependência de mão única (o padrão "pasta por funcionalidade" do Bulletproof React). Em produção, nem a rota nem o código do Campo de Testes vão para o build.
- **Caso-limite:** algumas peças do sistema têm uma opção que hoje só o Campo de Testes usa, sem importar nada dele: as ações da seção `AcaoCampoTestes` e o `gerarCpfDeTeste` do campo de CPF e do modal de upgrade. O CSS dele continua em `assets/css/8-campo-testes.css`, por último na ordem dos estilos.

- O Campo de Testes funciona logado com qualquer papel, não só com o admin. Dentro dele, nenhuma tela exige permissão de admin: cada uma lê pela sessão de quem está logado, e as regras de acesso do banco decidem o que aparece. Sem permissão de listar usuários, a lista cai para a própria conta (`servicos/util/usuarios-visiveis.util.ts`).
- **Por quê:** testar os fluxos do usuário comum e do pesquisador (contribuir e pagar, o próprio upgrade, criar a própria campanha, ver os próprios e-mails) com a própria sessão. A barreira do Campo de Testes é não existir em produção.
- **Caso-limite:** o que tem efeito para todo mundo continua com permissão: "Limpar a caixa" da T6 (`notificacao_processar`) e os interruptores das tarefas automáticas, que são Parâmetros do sistema. O "Rodar agora" da T5 fica liberado, porque faz o mesmo que o sistema faz sozinho de tempos em tempos.

**As telas** (todas com a `GenericTable` e o Registro de Chamadas, que mostra cada chamada feita à API):
- **T1, Bancada do Pesquisador:** todos os usuários (sem permissão de listar usuários: a própria conta e os pesquisadores, estes como "Pesquisador #id"), com papel, título, status e score; colunas "upgrade" (cadeado, só para quem não é pesquisador, com o botão "Gerar CPF válido" no modal) e "denunciar" (só pesquisador, nunca o próprio perfil); Alterar, Consultar e Excluir abrem os modais reais de Usuário. Coluna "seguir" (coração, só em pesquisador, nunca o próprio), para o seguir pesquisador (RF-029).
- **T2, Bancada da Campanha:** todas as campanhas; colunas "comentar", "seguir" e "denunciar"; Criar (em nome de um pesquisador; escolhendo a própria conta, pela rota normal), Alterar (com Aprovar e Rejeitar enquanto aguarda) e Excluir (com a exclusão forçada para quem já passou do rascunho).
- **T3, Minhas Campanhas:** a tela real de `views/12-campanha`, para testar o fluxo do pesquisador.
- **T4, Seguindo:** as campanhas que a conta segue, com as mesmas colunas do T2 e só Consultar na coluna Ações; no segundo card, os pesquisadores que ela segue. Cada card tem o próprio Registro de Chamadas, como os da T5 (as chamadas de `/seguir-pesquisador` ficam no dos pesquisadores). Deixar de seguir tira da lista na hora.
- **T5, Bancada de Pagamento:** faz o papel de quem paga e do provedor (contribuir, Pagar, Vencer, Liberar, Repetir aviso, Concluir e Falhar a transferência) e roda as tarefas automáticas na hora. Cada conta vê as próprias contribuições e os repasses das próprias campanhas; o admin vê tudo. Detalhe em `DOCUMENTACAO_FINANCEIRO.md`, seção 2.3.
- **T6, Caixa de E-mails:** o que o provedor de e-mail de teste "enviou" (nada sai para fora; cada conta vê os próprios e-mails, o admin vê todos): para, assunto, prévia do HTML (num `iframe` com `sandbox`, sem script) e o texto puro; no topo, o card "Enviar os e-mails" (a tarefa automática, com o interruptor e o Rodar agora; nasce desligado no banco de demonstração, então o e-mail espera na fila até alguém conferir) e "Limpar a caixa" esvazia. O card é o mesmo componente dos cards da T5 (`cards-tarefas-automaticas.tsx`, que recebe a lista de cards), na mesma grade e com a mesma altura: título e texto de cada card reservam o espaço do maior de todos os cards (`.cartao-tarefa__pilha`, `8-campo-testes.css`), então um card sozinho mede igual a um da fileira da T5 em qualquer tela. A caixa mora na memória do Nest. Passo a passo em `.Tutorial-email.md`.
- **Guia de Estilo:** cores nos dois temas, tipografia e componentes reais. Regra: toda peça que a área restrita usa aparece nele (seções "Peças do painel" e "Atalhos de cor e estrutura"). A lista de pares de contraste que ele mostra é do sistema (`assets/css/pares-contraste.json`, a mesma que o `npm run contraste` confere).

📌 **Peças compartilhadas:** `servicos/hook/use-campanhas-campo-testes.tsx` entrega a toda tela de campanha do Campo de Testes as colunas, as facetas, as ações de quem visita a campanha (Consultar, Comentar, Seguir, Deixar de seguir, Denunciar), as regras de quando cada uma vale e os modais delas. O T2 acrescenta só o que é dele; o T4 só filtra as seguidas. Um "T" novo de campanha começa por esse hook.

📌 **Origem no T1:** a faceta "Origem" (sistema ou normal, `servicos/util/registros-demonstracao.util.ts`) abre marcada em "normal" e esconde as 7 contas "Sistema" do seed (1 a 7).

### Dashboard (`views/29-dashboard/dashboard.tsx`)

Três abas (`BarraAbasBotoes`): **Visão Geral** (faixa de saúde, cartões de métrica que levam à lista já filtrada, acessados recentemente, o cartão E-mails com quantos estão na fila e quantos falharam e o botão "Ver as notificações"), **Regras do Negócio** (os parâmetros agrupados por assunto, `configuracoes-grupos.constants.ts`; chave sem grupo cai em "Outras"; as 5 tarefas automáticas aparecem em cards com interruptor, `views/11-configuracoes/cards-tarefas-automaticas.tsx`, a mesma peça da T5 e da T6; quem não tem `configuracao_gerenciar` vê o interruptor travado; no site publicado, os parâmetros `teste_` do Campo de Testes não aparecem) e **Saúde**. Saúde e métricas vêm de duas requisições independentes, para a falta de banco aparecer mesmo quando o resumo falha.

📌 **Notificações (`views/27-notificacao/listar-notificacoes.tsx`, Comunicações):** todo aviso que o sistema mandou, de todas as contas, por e-mail e pelo sino, com canal, tipo, para quem (o e-mail; no sino, o nome da conta) e situação (no e-mail, a do envio; no sino, Lida ou Não lida). Consultar abre a ficha (assunto, que no sino é o título montado do modelo, dados do texto, erro, tentativas e provedor no e-mail; data da leitura no sino). As ações Reenviar e Cancelar envio (`AcaoSistema`, `5-coluna-acoes.tsx`) valem só para o e-mail e aparecem apagadas, com o motivo, quando não se aplicam. Exige `notificacao_processar` (sem ela, a mensagem de 403 da API).

### Pagamentos (`views/25-pagamento-revisao`)

Três telas para o que pede uma pessoa: **Eventos de Pagamento** (todos os avisos do provedor; Dar baixa nos que ainda não foram processados), **Reembolsos Manuais** (registrar a devolução feita pelo painel do provedor, sempre com o valor inteiro da contribuição e só se o provedor a mostrar) e **Repasses em Atenção** (repasse em erro: Reenfileirar, ou Marcar como pago só com a confirmação do provedor). E três de leitura: **Auditoria Financeira** (cada mudança de dinheiro de contribuição e de repasse, a mais nova primeiro pela data; colunas id, registro (a coluna nome), de e para com as pílulas de situação, valor, quem fez e quando, "Sistema" quando foi automático; o código do que aconteceu fica só na ficha do Consultar; exige `auditoria_financeira_visualizar`, admin e revisor), **Contribuições** (todas as contribuições, a mais nova primeiro; colunas id, campanha (a coluna nome), apoiador ("Sem conta" quando não há conta, "(anônima)" quando o público não vê o nome), valor, meio, situação, repasse (a situação do repasse em que a contribuição entrou, "-" antes de entrar) e quando; filtros por situação, meio e repasse; exige `contribuicao_visualizar_sensivel`, só o admin) e **Repasses** (todos os repasses, o mais novo primeiro; colunas id, campanha (a coluna nome), bruto, líquido, meta, situação (com "Aguardando chave Pix", a mesma regra de Repasses em Atenção), criado e repassado; filtro por situação; exige `repasse_visualizar`, só o admin; agir continua sendo em Repasses em Atenção). As regras do dinheiro estão em `DOCUMENTACAO_FINANCEIRO.md`.

#### "Último motivo": frase, não código

Em Repasses em Atenção e Reembolsos Manuais (lista e ficha), o "último motivo" sai em frase ("A tentativa 1 de transferência falhou: ...", "Passou de 'A devolver' para 'Devolvida'."), traduzida por `fraseDoEventoFinanceiro` (`services/25-pagamento-revisao/util/evento-financeiro.util.ts`) a partir do código gravado em `auditoria_financeira.evento`. Quem opera lê a frase; a Auditoria Financeira mostra o código, como o banco grava, para quem audita comparar com o banco. Código que o dicionário não conhece aparece como veio, nunca some. Os nomes de evento do provedor (`PAYMENT_RECEIVED`...) não são traduzidos (ver abaixo).

#### Nome do evento: como o provedor manda

- A coluna "evento" e o subtítulo do modal de baixa mostram o nome do evento exatamente como o provedor manda (`PAYMENT_RECEIVED`, `TRANSFER_DONE`...), sem tradução. A coluna que mostra o motivo de o aviso não ter sido aplicado se chama "erro de processamento".
- **Por quê:** soa técnico, é o que se vê nos painéis de gateway e bate com o painel do Asaas, então quem opera procura o mesmo nome nos dois lugares.
- **Caso-limite:** como nada é traduzido, todo evento novo do provedor aparece sozinho, sem lista para manter. Para traduzir um dia, bastam um dicionário em `services/25-pagamento-revisao/constants/pagamento-revisao.constants.ts` e a chamada dele em `listar-revisoes-pagamento.tsx` (coluna evento) e em `modal-resolver-revisao.tsx` (subtítulo), com o nome fora do dicionário aparecendo como veio.

---

### Requisitos do TCC na área pública

- **RF-015 em todo o site:** o `LayoutPublico` (área pública, Minha Conta e Estúdio) mostra a `TelaAceiteTermoUso` no lugar do conteúdo quando há sessão e termo pendente, como o `AdminLayout` já fazia no painel.
- **Página da campanha:** link principal do pesquisador no cartão lateral (RF-027; `links-academicos.tsx` e `use-links-academicos.ts`, também no perfil público, RF-028, com a data de cadastro do perfil); orçamento como distribuição por categoria (`DistribuicaoOrcamento`, RF-047); vídeo do YouTube e do Vimeo incorporado (`services/12-campanha/util/video-incorporado.util.ts`, RF-057; o React é servido sem CSP, e o `helmet` do Nest só vale nas respostas da API); contagem regressiva da campanha "Em breve" (`contagem-regressiva.tsx`, RF-061), com "Começa em N dias" e a duração da captação nos cartões.
- **Tabelas no celular:** abaixo de 640 px, a `GenericTable` vira lista de cartões com o nome da coluna (`data-rotulo`).
- **Acessibilidade conferida pelo axe-core** (`testes-e2e`): contraste das pílulas dos cartões de campanha e do avatar sem foto do perfil, tabela rolável do Como funciona com foco, indicador de etapas do Cadastro sem `aria-label` proibido, resumo da Minha Conta como lista.
- **Testes de ponta a ponta:** pasta `testes-e2e/` na raiz do repositório (README próprio).

### Peças visuais da área pública

- **Orçamento em rosca de progresso** (`views/publico/orcamento-rosca.tsx`, RF-047):
  - **Rosca:** fatias por categoria, da mais barata para a mais cara, apagadas. O arrecadado (`campanha.valorBrutoArrecadado`) as acende do topo, no sentido horário, até a ponta (bolinha).
  - **Legenda:** percentual acumulado e "Coberto" ou "Faltam R$ X".
  - **Animação:** `useProgressoAnimado`, com requestAnimationFrame; respeita "reduzir movimento".
  - **Padrão de mercado:** progress donut ou segmented donut (Avalonia, RGraph).
- **Descrição do item de orçamento:** coluna "Descrição (opcional)" em `components/crud/tabelas/3-tabela-itens-orcamento.tsx` (RF-042).
- **Cronograma** com bolinhas ligadas por traço (`.linha-do-tempo`), no padrão do Experiment.com: bolinha pequena centrada na data, verde quando a data já chegou e cinza quando ainda não (`.linha-do-tempo__marco--futuro`), e a descrição opcional do marco (RF-044) embaixo do título.
- **Abas dos modais** (`FiltroPartes`) numa linha só, com rolagem lateral.
- **Explorar em lista:** o cartão não usa a classe `flex-col`, que impediria o modo lista de deitar o cartão.

## 14. Usabilidade e acessibilidade

📌 **Acessibilidade da área pública (Nielsen e WCAG):** cada página tem o próprio título na aba (`components/layout/titulo-da-pagina.tsx`, WCAG 2.4.2; a campanha usa o nome dela); o login volta para onde a pessoa estava (`voltarPara`, só caminho interno); a gaveta do menu no celular prende o foco; as abas da campanha trocam com as setas (padrão da W3C).

📌 **Botão sempre clicável, erro embaixo do campo.** Com algo faltando, o botão continua funcionando; ao clicar, cada campo mostra o que falta e o cursor vai para o primeiro (`useErrosFormulario`). Ficam desabilitados só: Salvar sem alteração, Aprovar campanha que não está pronta (a lista ao lado diz o que falta), exclusões com confirmação digitada e o que está enviando. Os avisos que já aparecem enquanto se digita (meta abaixo do mínimo, e-mail inválido, senhas diferentes) continuam. Heurísticas de Nielsen 1, 5 e 9.

📌 **Erro aparece uma vez só:** ao lado de onde se corrige (texto vermelho ou embaixo do campo, com a tela rolando até ele), sem repetir no aviso flutuante (`useErroToast({ mostraTexto: true })`). O aviso flutuante é para o que acontece fora de um formulário.

📌 **Criar e Alterar perguntam antes de descartar** (clique fora, Esc ou X com alteração não salva).

📌 **Modal não dança:** preso no topo, nunca encolhe, só aparece pronto.

📌 **Teclado:** "Pular para o conteúdo" é o primeiro Tab da página; o foco fica preso na janela aberta e volta para quem a abriu; Esc fecha só a janela de cima (`useFocoPreso`); o foco de teclado é visível (anel em volta dos campos).

📌 **Leitor de tela:** uma `<main>` e um `h1` por página; modais com `role="dialog"`, `aria-modal` e o título como nome; todo ícone decorativo com `aria-hidden`; ícone que carrega informação com `role="img"` e nome; campo sem rótulo visível com `aria-label`; texto de carregamento com `role="status"`.

📌 **Conferência do axe (WCAG 2.1 AA):** zero violações nas telas e modais, nos dois temas; nenhuma rolagem lateral em 390 px.

📌 **Datas no fuso de quem usa:** a data escolhida vira o começo do dia de início e o fim do dia de fim, no fuso local (`services/12-campanha/util/prazo-campanha.util.ts`); `formatarData` lê a data pura como meia-noite local (sem isso, a data aparecia um dia antes).

---

## 15. Dependências: o que cada uma faz

| Pacote | Por que está aqui |
|---|---|
| `react` + `react-dom` | o framework e o renderizador do navegador |
| `qrcode` + `@types/qrcode` | desenha o QR do Pix a partir do "copia e cola", quando o provedor não manda a imagem |
| `react-router` | rotas no navegador (ver seção 2 sobre `react-router-dom`) |
| `tailwindcss` + `@tailwindcss/vite` | utilitários CSS, gerados no build |
| `vite` + `@vitejs/plugin-react` | build, servidor de desenvolvimento e recarregamento rápido |
| `typescript` + `@types/react` + `@types/react-dom` | os tipos (o React é publicado em JavaScript; os pacotes de tipo descrevem a API dele) |
| `eslint` + `@eslint/js` + `typescript-eslint` + `eslint-plugin-react-hooks` + `eslint-plugin-react-refresh` + `globals` | lint: uso errado de hook, compatibilidade com o recarregamento rápido, regras de TypeScript |

---

## 16. O que não existe ainda e débitos conhecidos

- **Área de quem apoia:** não há uma área separada para doadores; o histórico de contribuições (com a coluna Mural) e o "Desistir do apoio" ficam na Minha Conta, aba Financeiro, e as campanhas seguidas, em Minhas atividades.
- **Termos e privacidade:** `/termos` mostra o Termo de Uso ativo de conta/contribuições via backend. O protótipo tinha texto Lorem Ipsum; uma política de privacidade separada só deve ser exibida quando houver conteúdo oficial publicado.
- **Conteúdo sem backend:** páginas institucionais usam texto explicativo, mas não reproduzem métricas, perfis ou campanhas fictícias.
- **Cabeçalho e rodapé únicos:** `header.tsx` (com a variante `publico` ou `painel`) e `footer.tsx` servem as duas áreas, com a mesma marca oficial (`LogoMarca`).
- **Login com Google** (guia completo em `.Tutorial-login-google.md`): `components/auth/botao-google.tsx` (com `services/3-auth/util/google-identity.util.ts`) mostra o botão oficial do Google Identity Services no login ("Continuar com o Google") e no passo 1 do cadastro ("Inscrever-se com o Google"), só quando `VITE_GOOGLE_CLIENT_ID` existe; sem a variável, nem o botão nem o separador aparecem. O script do Google é baixado só nessas telas, e o botão segue o tema (claro ou escuro). O ID token vai para `POST /auth/google` (`authApi.entrarComGoogle`, `auth.entrarComGoogle`), que devolve a mesma sessão do login por senha. No logout, `esquecerEscolhaGoogle()` chama `disableAutoSelect()` (recomendação do Google): o Google nunca escolhe a conta sozinho. O "Continuar como <nome>" é o Google mostrando a conta logada no navegador; o sistema não guarda conta nem senha do Google. A conta nova passa pelo aceite do Termo de Uso (RF-015) e nasce como apoiador: ser pesquisador continua em Minha Conta > "Tornar-me pesquisador".
- **Trocar logo e ícone pelo painel** (aba Identidade Visual): hoje a marca são arquivos do projeto (seção 12).
- **Testes de ponta a ponta**: a pasta `testes-e2e/` (Playwright e axe-core) testa as telas, a acessibilidade, o celular e o tempo de resposta, com banco local e provedores de teste (`.Tutorial-testes-playwright.md`). Não há teste de unidade de componente.
- ⚠️ **`react/.gitignore` não cobre `.env`** (inofensivo hoje: o arquivo só tem a URL da API e o ID do cliente do Google, que não é segredo).
- ⚠️ **Espelhos manuais do Nest:** tipos dos DTOs, perfil de redução de imagem, lista de tipos de imagem aceitos. Sem import entre os dois projetos, cada mudança no Nest precisa ser repetida aqui.
- ⚠️ **Busca, filtro e paginação no navegador** (`GenericTable`, busca global): não escalam para milhares de linhas.
- ✅ **Permissão por rota no menu e na guarda** (seção 4).
