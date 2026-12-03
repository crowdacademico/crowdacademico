import { Link } from 'react-router';
import { AvatarUsuario } from '../../components/layout/avatar-usuario';

interface CartaoEndossoProps {
  nome: string | null;
  foto: string | null;
  idPesquisador: number | null;
  conteudo: string;
  // Prévia (Alterar do Estúdio): o nome não vira link, para não tirar o pesquisador do modal.
  previa?: boolean;
}

// Cartão de um comentário endossado, o mesmo na página da campanha e na prévia do Estúdio. O avatar tem shrink-0
// para não virar oval ao lado de texto longo.
export function CartaoEndosso({ nome, foto, idPesquisador, conteudo, previa = false }: CartaoEndossoProps) {
  const rotulo = nome ?? 'Pesquisador';
  return (
    <div className="rounded-xl fundo-sutil border borda-padrao p-4 flex items-start gap-4">
      <div className="shrink-0">
        <AvatarUsuario nome={nome} foto={foto} tamanho="lg" />
      </div>
      <div className="min-w-0 flex-1">
        {idPesquisador !== null && !previa ? (
          <Link to={`/pesquisador/${idPesquisador}`} className="paragrafo enfase texto-forte hover:underline">
            {rotulo}
          </Link>
        ) : (
          <span className="paragrafo enfase texto-forte">{rotulo}</span>
        )}
        <p className="paragrafo texto-padrao whitespace-pre-wrap break-words mt-1">{conteudo}</p>
      </div>
    </div>
  );
}
