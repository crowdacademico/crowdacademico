import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { configuracoesApi } from '../../services/11-configuracoes/api/configuracoes.api';
import { agruparConfiguracoes, GRUPO_TAREFAS } from '../../services/11-configuracoes/constants/configuracoes-grupos.constants';
import { TAREFAS_DO_SISTEMA } from '../../services/11-configuracoes/constants/tarefas-automaticas.constants';
import { CardsTarefasAutomaticas } from '../11-configuracoes/cards-tarefas-automaticas';
import { useErroToast } from '../../components/layout/toast/use-erro-toast';
import { termoUsoApi } from '../../services/5-termo-uso/api/termo-uso.api';
import { DESCRICAO_TIPO_TERMO, ROTULO_TIPO_TERMO, TIPOS_TERMO } from '../../services/5-termo-uso/constants/termo-uso-tipos.constants';
import { ModalAlterarTermoUso } from '../5-termo-uso/modal-alterar-termo-uso';
import { ModalCriarTermoUso } from '../5-termo-uso/modal-criar-termo-uso';
import { Tooltip } from '../../components/layout/tooltip';
import { ModalDetalhe } from '../../components/crud/modal-detalhe';
import { ModalAlterarConfiguracao } from '../11-configuracoes/modal-configuracao';
import { formatarDuracaoMinutos, formatarTamanhoArquivo } from '../../services/constant/util/formatacao.util';
import { Carregando } from '../../components/layout/carregando';
import type { UseAuthReturn } from '../../services/3-auth/hook/use-auth';
import type { ConfiguracoesResponse } from '../../services/11-configuracoes/type/configuracoes.type';
import type { TermoUsoResponseActive, TipoTermo } from '../../services/5-termo-uso/type/termo-uso.type';

interface GrupoConfiguracoes {
  grupo: string;
  itens: ConfiguracoesResponse[];
}

// Modal "Saiba mais" do grupo Arquivo, com os valores atuais dos parâmetros.
const secoesModalArquivo = (valor: (chave: string) => number) => [
  {
    titulo: 'Valores atuais',
    conteudo: (
      <ul className="list-disc pl-5 space-y-1">
        <li>Tamanho mínimo: {formatarTamanhoArquivo(valor('arquivo_tamanho_minimo_bytes'))}.</li>
        <li>
          Tamanho máximo: {formatarTamanhoArquivo(valor('arquivo_tamanho_maximo_imagem_bytes'))} para imagem
          (JPEG/PNG/WebP) e {formatarTamanhoArquivo(valor('arquivo_tamanho_maximo_documento_bytes'))} para PDF.
        </li>
        <li>Cota de armazenamento: {formatarTamanhoArquivo(valor('arquivo_cota_bytes_por_usuario'))} por conta.</li>
        <li>
          Rate limit: até {valor('arquivo_limite_uploads_janela')} uploads a cada{' '}
          {formatarDuracaoMinutos(valor('arquivo_janela_limite_uploads_minutos'))}.
        </li>
        <li>Intervalo mínimo entre um upload e o próximo: {valor('arquivo_intervalo_minimo_segundos')} segundos.</li>
      </ul>
    ),
  },
  {
    titulo: 'Por que estes números',
    conteudo: (
      <p>
        São parâmetros do sistema, não um teto técnico dele. O plano
        gratuito do Supabase Storage usado neste projeto tem <strong>1 GB de espaço
        TOTAL</strong> e um <strong>teto de 50 MB por arquivo individual</strong>. Configurar
        aqui um valor acima desse teto não adianta: o próprio Supabase recusaria o upload
        antes de qualquer regra deste sistema entrar em ação.
      </p>
    ),
  },
  {
    titulo: 'Como editar',
    conteudo: (
      <p>
        Qualquer um destes valores pode ser alterado pelo botão <strong>Alterar</strong>, na
        lista abaixo, sem precisar de deploy nem alterar código.
      </p>
    ),
  },
];

// Modal "Saiba mais" do grupo Tarefas automáticas.
const SECOES_MODAL_TAREFAS = [
  {
    titulo: 'O que são',
    conteudo: (
      <p>
        Trabalhos que o sistema faz sozinho, de tempos em tempos, sem ninguém clicar em nada. O interruptor serve para
        pausar uma delas sem parar o resto da plataforma, por exemplo se o provedor de pagamento tiver um problema.
      </p>
    ),
  },
  {
    titulo: 'O que acontece ao desligar',
    conteudo: (
      <p>
        A tarefa fica em pausa e nada se perde: o que se acumular é tratado quando alguém religar. Enquanto isso, o
        dinheiro não é repassado nem devolvido, as campanhas vencidas continuam abertas ou os e-mails não saem, conforme a
        tarefa. Só quem gerencia os parâmetros pode mudar o interruptor, e cada mudança fica no log de auditoria.
      </p>
    ),
  },
  {
    titulo: 'As tarefas sem interruptor',
    conteudo: (
      <>
        <p>O sistema também cuida sozinho da própria manutenção, que não precisa de pausa:</p>
        <ul className="list-disc pl-5 space-y-1 mt-2">
          <li>liberar o pesquisador quando a suspensão termina;</li>
          <li>expirar os rascunhos parados e as campanhas rejeitadas;</li>
          <li>concluir as exclusões de conta cujo prazo acabou;</li>
          <li>apagar os registros antigos de auditoria e os arquivos sem dono;</li>
          <li>atualizar as tarifas do provedor de pagamento.</li>
        </ul>
      </>
    ),
  },
  {
    titulo: 'Por que os minutos não mudam aqui',
    conteudo: (
      <p>
        Um intervalo muito longo atrasaria os repasses e as devoluções; um muito curto faria o servidor consultar o
        provedor sem parar. As regras, como a espera antes do repasse e o número de tentativas, podem ser alteradas nos
        grupos abaixo.
      </p>
    ),
  },
];

// Estado de 1 tipo de termo no card novo - carregando (undefined), ativo
// encontrado (TermoUsoResponseActive), ou nenhuma versão ativa desse tipo
// (null, tratado como estado real, não erro - ver `buscarTermosAtivos`).
type EstadoTermoAtivo = TermoUsoResponseActive | null | undefined;

const SECOES_MODAL_TERMO_USO = [
  {
    titulo: 'Por que várias linhas',
    conteudo: (
      <p>
        O sistema sempre tem exatamente 1 Termo de Uso vigente <strong>por tipo</strong> - o
        da conta (aceito na criação da conta e confirmado a cada contribuição, que registra a
        versão vigente naquele momento) e o de upgrade de perfil de pesquisador (aceito ao
        solicitar o upgrade). São independentes: publicar ou tornar vigente uma versão de um
        tipo nunca afeta o outro.
      </p>
    ),
  },
  {
    titulo: 'Criar → revisar → tornar vigente',
    conteudo: (
      <p>
        Publicar uma versão nova (Criar) cria um <strong>rascunho</strong>, sem ativar nada
        automaticamente - a versão vigente atual continua no ar. Depois de revisar o texto
        (erro de português etc.), um administrador torna o rascunho vigente manualmente pelo
        botão &quot;Tornar vigente&quot;, dentro do Alterar. <strong>Alterar</strong> o
        conteúdo só é aceito enquanto NINGUÉM aceitou aquela versão ainda - assim que a 1ª
        pessoa aceitar, ela trava para sempre (o valor probatório do aceite se perderia se o
        texto pudesse mudar depois). Veja o histórico completo (todos os tipos) em{' '}
        <Link to="/admin/termos-uso" className="link-texto">
          Termo de Uso
        </Link>
        .
      </p>
    ),
  },
];

// Termos vigentes lado a lado (um por tipo, uq_termos_uso_ativo), com atalho para Alterar ou publicar outro.
function CardTermoUso({ auth }: { auth: Pick<UseAuthReturn, 'authFetch'> }) {
  // Construído a partir de TIPOS_TERMO (não hardcoded aqui): um tipo novo já aparece sozinho, sem precisar
  // lembrar de atualizar este estado inicial também.
  const [termosAtivos, setTermosAtivos] = useState<Record<TipoTermo, EstadoTermoAtivo>>(() =>
    Object.fromEntries(TIPOS_TERMO.map((tipo) => [tipo, undefined])) as Record<
      TipoTermo,
      EstadoTermoAtivo
    >,
  );
  const [modalAberto, setModalAberto] = useState(false);
  const [tipoAlterando, setTipoAlterando] = useState<TipoTermo | null>(null);
  const [tipoCriando, setTipoCriando] = useState<TipoTermo | null>(null);
  const termoParaAlterar = tipoAlterando ? termosAtivos[tipoAlterando] : null;

  const recarregarTermoAtivo = (tipo: TipoTermo) => {
    termoUsoApi
      .buscarAtivo(tipo)
      .then((termo) => setTermosAtivos((atual) => ({ ...atual, [tipo]: termo })))
      .catch(() => setTermosAtivos((atual) => ({ ...atual, [tipo]: null })));
  };

  useEffect(() => {
    TIPOS_TERMO.forEach(recarregarTermoAtivo);
  }, [auth.authFetch]);

  return (
    <div className="cartao-painel overflow-hidden">
      <div className="px-5 py-3 border-b borda-padrao fundo-sutil flex items-center gap-2">
        <h2 className="subtitulo">Termo de Uso</h2>
        <Tooltip
          texto="Saiba mais"
          baixo
          aoClicar={() => setModalAberto(true)}
        />
      </div>
      <div className="divide-y divide-solid divide-(--cor-borda)">
        {TIPOS_TERMO.map((tipo) => {
          const termo = termosAtivos[tipo];
          return (
            <div
              key={tipo}
              className="px-5 py-3 flex items-center justify-between gap-4 border-b borda-padrao last:border-b-0"
            >
              <div className="min-w-0">
                <p className="paragrafo enfase texto-padrao">{ROTULO_TIPO_TERMO[tipo]}</p>
                <p className="paragrafo-denso truncate">{DESCRICAO_TIPO_TERMO[tipo]}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {termo === undefined ? (
                  <span className="paragrafo texto-fraco">Carregando...</span>
                ) : termo === null ? (
                  <button
                    type="button"
                    onClick={() => setTipoCriando(tipo)}
                    className="crud-tabela__acao crud-tabela__acao--alterar"
                  >
                    <i className="fa-solid fa-plus" aria-hidden="true"></i> Publicar primeira versão
                  </button>
                ) : (
                  <>
                    <span className="paragrafo enfase texto-forte">{termo.versao}</span>
                    <button
                      type="button"
                      onClick={() => setTipoAlterando(tipo)}
                      className="crud-tabela__acao crud-tabela__acao--alterar"
                    >
                      <i className="fa-solid fa-pen" aria-hidden="true"></i> Alterar
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {modalAberto && (
        <ModalDetalhe
          titulo="Termo de Uso"
          secoes={SECOES_MODAL_TERMO_USO}
          aoFechar={() => setModalAberto(false)}
        />
      )}

      {tipoCriando && (
        <ModalCriarTermoUso
          auth={auth}
          tipoInicial={tipoCriando}
          aoFechar={() => setTipoCriando(null)}
          aoCriado={() => recarregarTermoAtivo(tipoCriando)}
        />
      )}

      {tipoAlterando && termoParaAlterar && (
        <ModalAlterarTermoUso
          auth={auth}
          tipo={tipoAlterando}
          idTermoInicial={termoParaAlterar.idTermo}
          aoFechar={() => setTipoAlterando(null)}
          aoSalvar={() => recarregarTermoAtivo(tipoAlterando)}
        />
      )}
    </div>
  );
}

// As 5 tarefas automáticas em cards, com o interruptor travado para quem só consulta o Dashboard.
function TarefasDoSistema({ auth }: DashboardRegrasNegocioProps) {
  const { reportarErro } = useErroToast();
  const [intervalosMinutos, setIntervalosMinutos] = useState<Partial<Record<string, number>>>({});
  const podeMudar = auth.permissoes.includes('configuracao_gerenciar');

  useEffect(() => {
    configuracoesApi.intervalosDasTarefas(auth.authFetch).then(setIntervalosMinutos).catch(reportarErro);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="p-5">
      <CardsTarefasAutomaticas
        authFetch={auth.authFetch}
        cards={TAREFAS_DO_SISTEMA}
        intervalosMinutos={intervalosMinutos}
        motivoIndisponivel={() => (podeMudar ? undefined : 'Sua conta pode ver, mas não mudar.')}
        aoErro={reportarErro}
      />
    </div>
  );
}

// Aba "Regras do Negócio": as chaves de `configuracoes` (a aba Configurações as mostra numa tabela CRUD crua)
// aqui em uma segunda forma de olhar para o MESMO dado, agrupado por assunto, mais fácil de escanear. "Alterar"
// abre o MESMO modal de Parâmetros do Sistema (ModalAlterarConfiguracao): não duplica o formulário de edição aqui,
// só organiza a leitura.
interface DashboardRegrasNegocioProps {
  auth: Pick<UseAuthReturn, 'authFetch' | 'permissoes'>;
}

export function DashboardRegrasNegocio({ auth }: DashboardRegrasNegocioProps) {
  const [grupos, setGrupos] = useState<GrupoConfiguracoes[] | null>(null);
  const [modalArquivoAberto, setModalArquivoAberto] = useState(false);
  const [modalTarefasAberto, setModalTarefasAberto] = useState(false);
  const [alterando, setAlterando] = useState<ConfiguracoesResponse | null>(null);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    configuracoesApi
      .listar(auth.authFetch)
      .then((lista) => setGrupos(agruparConfiguracoes(lista)))
      .catch(() => setGrupos([]));
  }, [auth.authFetch, recarga]);

  return (
    <div className="space-y-6">
      <CardTermoUso auth={auth} />

      {grupos === null ? (
        <Carregando />
      ) : (
        grupos.map(({ grupo, itens }) => (
          <div key={grupo} className="cartao-painel overflow-hidden">
            <div className="px-5 py-3 border-b borda-padrao fundo-sutil flex items-center gap-2">
              <h2 className="subtitulo">{grupo}</h2>
              {grupo === 'Arquivo' && (
                <Tooltip texto="Saiba mais" baixo aoClicar={() => setModalArquivoAberto(true)} />
              )}
              {grupo === GRUPO_TAREFAS && (
                <Tooltip
                  texto={'O que o sistema faz sozinho de tempos em tempos. Desligada, a tarefa fica em pausa até alguém religar.\nClique para saber mais.'}
                  baixo
                  aoClicar={() => setModalTarefasAberto(true)}
                />
              )}
            </div>
            {grupo === GRUPO_TAREFAS ? <TarefasDoSistema auth={auth} /> : (
            <div className="divide-y divide-solid divide-(--cor-borda)">
              {itens.map((config) => (
                <div
                  key={config.idConfig}
                  className="px-5 py-3 flex items-center justify-between gap-4 border-b borda-padrao last:border-b-0"
                >
                  <div className="min-w-0">
                    <p className="paragrafo enfase texto-padrao">{config.descricao || config.chave}</p>
                    <p className="paragrafo-denso truncate">{config.chave}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="paragrafo enfase texto-forte">
                      {config.valor ?? '-'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAlterando(config)}
                      className="crud-tabela__acao crud-tabela__acao--alterar"
                    >
                      <i className="fa-solid fa-pen" aria-hidden="true"></i> Alterar
                    </button>
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        ))
      )}

      {alterando && (
        <ModalAlterarConfiguracao
          auth={auth}
          configuracao={alterando}
          aoFechar={() => setAlterando(null)}
          aoAtualizado={() => setRecarga((n) => n + 1)}
        />
      )}

      {modalTarefasAberto && (
        <ModalDetalhe titulo="Tarefas automáticas" secoes={SECOES_MODAL_TAREFAS} aoFechar={() => setModalTarefasAberto(false)} />
      )}

      {modalArquivoAberto && (
        <ModalDetalhe
          titulo="Limites de upload de arquivo"
          secoes={secoesModalArquivo((chave) =>
            Number(grupos?.flatMap((g) => g.itens).find((c) => c.chave === chave)?.valor ?? 0),
          )}
          aoFechar={() => setModalArquivoAberto(false)}
        />
      )}
    </div>
  );
}
