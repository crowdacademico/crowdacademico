import { IsInt, IsString, Matches, MaxLength } from 'class-validator';

// Sem id_pesquisador (vem do login) e sem endossado: endossar é ação posterior do dono da campanha (RF-098), e o
// banco zera o endosso na criação (DOCUMENTACAO_BD.md [05-K-3]).
export class ComentarioRequestCreate {
  @IsInt()
  idCampanha: number;

  // Precisa ter algum caractere que não seja espaço: cada pesquisador comenta uma vez por campanha, e um texto
  // vazio gastaria a vaga (o banco também barra, CK_COMENTARIO_CONTEUDO_NAO_VAZIO).
  @IsString()
  @Matches(/\S/, {
    message: 'Escreva o comentário (não pode ficar em branco).',
  })
  @MaxLength(500, {
    message: 'O comentário pode ter no máximo 500 caracteres.',
  })
  conteudo: string;
}
