import type { ReactNode } from 'react';
import { Link } from 'react-router';
import {
  classeBadgeCampanha,
  emBreve,
  ROTULO_MODELO_CAMPANHA,
  rotuloStatusCampanha,
} from '../../services/12-campanha/constants/status-campanha.constants';
import type { CampanhaResponse } from '../../services/12-campanha/type/campanha.type';
import { useImagemCampanha } from '../../services/12-campanha/hook/use-imagem-campanha';
import { formatarDataPublica, formatarMoeda } from '../../services/constant/util/formatacao.util';
import { diasAteInicio, diasRestantes, duracaoDaCaptacao, percentualArrecadado } from '../../services/12-campanha/util/campanha-publica.util';

function iniciaisPesquisador(nome: string | null): string {
  if (!nome) {
    return '';
  }
  return nome
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join('')
    .toLocaleUpperCase('pt-BR');
}

// O cartão de campanha (Home, Explorar e Perfil do pesquisador).
export function CartaoCampanha({
  campanha,
  seguindo = false,
  seguirDesabilitado = false,
  aoAlternarSeguir,
}: {
  campanha: CampanhaResponse;
  seguindo?: boolean;
  seguirDesabilitado?: boolean;
  aoAlternarSeguir?: (idCampanha: number, titulo: string) => void;
}) {
  // Capa, ou o quadro parado do vídeo quando a campanha tem vídeo; sem nenhum, o frasco.
  const imagem = useImagemCampanha(campanha);
  const percentual = percentualArrecadado(campanha);
  const aguardandoInicio = emBreve(campanha);
  const diasAteFim = diasRestantes(campanha.dataFim);
  // Reta final: nos 3 últimos dias o prazo fica em vermelho (substitui a antiga seção "Últimos Dias" da Home).
  const reta = campanha.status === 'ativo' && diasAteFim !== null && diasAteFim <= 3;
  // RF-061: antes de começar, "Começa em N dias" e a DURAÇÃO da captação ("restantes" não faz sentido para quem lê).
  const diasParaComecar = aguardandoInicio ? diasAteInicio(campanha.dataInicio) : null;
  const duracao = aguardandoInicio ? duracaoDaCaptacao(campanha.dataInicio, campanha.dataFim) : null;
  const rotuloTempo = aguardandoInicio
    ? duracao === null
      ? 'Duração não informada'
      : `${duracao} dia${duracao === 1 ? '' : 's'} de captação`
    : campanha.status === 'ativo'
    ? diasAteFim === null
      ? 'Prazo não informado'
      : `${diasAteFim} dia${diasAteFim === 1 ? '' : 's'} restante${diasAteFim === 1 ? '' : 's'}`
    : `Encerrada em ${formatarDataPublica(campanha.dataFim)}`;

  return (
    <article className="cartao-campanha fundo-cartao border borda-padrao rounded-xl overflow-hidden">
      <div className="cartao-campanha__capa relative flex items-center justify-center">
        {imagem ? (
          <img
            className="cartao-campanha__imagem-capa"
            src={imagem}
            alt=""
            aria-hidden="true"
          />
        ) : (
          <div className="cartao-campanha__arte" aria-hidden="true">
            <i className="fa-solid fa-flask" />
          </div>
        )}
        <span className="cartao-campanha__modelo">
          {ROTULO_MODELO_CAMPANHA[campanha.modelo]}
        </span>
        <button
          type="button"
          className={`botao-seguir ${seguindo ? 'botao-seguir--ativo' : ''}`}
          aria-pressed={seguindo}
          aria-label={seguindo ? `Deixar de seguir: ${campanha.titulo}` : `Seguir: ${campanha.titulo}`}
          disabled={seguirDesabilitado}
          onClick={() => aoAlternarSeguir?.(campanha.idCampanha, campanha.titulo)}
        >
          <i className={`${seguindo ? 'fa-solid' : 'fa-regular'} fa-bell icone-sino`} aria-hidden="true" />
        </button>
        <span className={`badge ${classeBadgeCampanha(campanha)} cartao-campanha__status`}>
          {rotuloStatusCampanha(campanha)}
        </span>
      </div>
      <div className="cartao-campanha__corpo p-5 min-w-0 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-3 mb-3">
          <span className="pagina-publica__tag">{campanha.nomeArea ?? 'Área não informada'}</span>
        </div>
        <h3 className="cartao-campanha__titulo subtitulo">
          <Link className="hover:underline" to={`/campanha/${campanha.idCampanha}`}>
            {campanha.titulo}
          </Link>
        </h3>
        <p className="cartao-campanha__descricao paragrafo texto-padrao mt-3">
          {campanha.descricao || 'Esta campanha ainda não possui uma descrição pública.'}
        </p>
        <div className="cartao-campanha__pesquisador mt-3">
          <span className="cartao-campanha__avatar" aria-hidden="true">
            {iniciaisPesquisador(campanha.nomePesquisador) || (
              <i className="fa-solid fa-user-graduate" />
            )}
          </span>
          <div className="min-w-0">
            {campanha.nomePesquisador ? (
              <Link
                className="cartao-campanha__nome-pesquisador"
                title={campanha.nomePesquisador}
                to={`/pesquisador/${campanha.idUsuario}`}
              >
                {campanha.nomePesquisador}
              </Link>
            ) : (
              <span className="cartao-campanha__nome-pesquisador">Pesquisador não informado</span>
            )}
            <span className="cartao-campanha__area-pesquisador" title={campanha.instituicaoPesquisador ?? undefined}>
              {campanha.instituicaoPesquisador ?? 'Instituição não informada'}
            </span>
          </div>
        </div>
        <div className="cartao-campanha__detalhes mt-auto pt-5">
          {aguardandoInicio ? (
            <>
              <div className="cartao-campanha__em-breve">
                <i className="fa-regular fa-clock text-lg shrink-0" aria-hidden="true" />
                <div>
                  <span className="font-bold text-sm block">
                    {diasParaComecar !== null
                      ? `Começa em ${diasParaComecar} dia${diasParaComecar === 1 ? '' : 's'}`
                      : 'Início previsto'}
                  </span>
                  <span className="paragrafo-denso texto-herdado block">
                    {campanha.dataInicio ? `Início em ${formatarDataPublica(campanha.dataInicio)}` : 'Data de início não informada'}
                  </span>
                  <span className="paragrafo-denso texto-herdado">Meta: {formatarMoeda(campanha.metaFinanceira)}</span>
                </div>
              </div>
              <span className="fundo-realce px-2 py-1 rounded-md legenda mt-3 inline-block texto-padrao">
                <i className="fa-regular fa-clock mr-1" aria-hidden="true" />
                {rotuloTempo}
              </span>
            </>
          ) : (
            <>
              <div className="flex justify-between items-end gap-3 mb-1.5">
                <span className="numero numero--kpi texto-forte">{formatarMoeda(campanha.valorBrutoArrecadado)}</span>
                <span className="paragrafo-denso texto-fraco">
                  {percentual === null ? 'Meta indisponível' : `${percentual}% da meta`}
                </span>
              </div>
              {percentual !== null && (
                <div className="cartao-campanha__progresso">
                  <div
                    aria-label={`${percentual}% da meta arrecadada`}
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(percentual, 100)}
                    className={`cartao-campanha__trilho cartao-campanha__trilho--${campanha.modelo}`}
                  >
                    <div
                      className="cartao-campanha__preenchimento"
                      style={{ width: `${Math.min(percentual, 100)}%` }}
                    />
                  </div>
                </div>
              )}
              <div className="flex flex-nowrap justify-between items-center gap-2 legenda mt-3 texto-padrao">
                <span className="fundo-realce px-2 py-1 rounded-md">
                  Meta: {formatarMoeda(campanha.metaFinanceira)}
                </span>
                <span className={`px-2 py-1 rounded-md ${reta ? 'fundo-erro texto-erro font-bold' : 'fundo-realce'}`}>
                  <i className="fa-regular fa-clock mr-1" aria-hidden="true" />
                  {rotuloTempo}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

// `acao`: a saída do estado vazio (ex.: "Limpar filtros" quando o filtro não achou nada; Nielsen 9, ajudar a sair do erro).
export function CaixaVaziaPublica({ children, acao }: { children: string; acao?: ReactNode }) {
  return (
    <div className="fundo-cartao border borda-padrao rounded-xl p-8 text-center">
      <p className="paragrafo texto-padrao">{children}</p>
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  );
}
