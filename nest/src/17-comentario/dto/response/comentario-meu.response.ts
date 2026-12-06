export class ComentarioMeuResponse {
  idComentario: number;
  idCampanha: number;
  tituloCampanha: string;
  idPesquisador: number | null;
  conteudo: string;
  endossado: boolean;
  criadoEm: Date;
  ordemEndosso: number | null;
  ativo: boolean;
  // Excluído e bloqueado pelo dono da campanha: a página da campanha troca a caixa de comentário por um aviso.
  bloqueado: boolean;
}
