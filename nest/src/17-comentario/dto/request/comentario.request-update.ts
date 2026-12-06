import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

// ativo: o autor oculta o próprio comentário e a moderação oculta ou reverte qualquer um; o autor não desfaz
// a ocultação da moderação (DOCUMENTACAO_BD.md [05-K-3]).
export class ComentarioRequestUpdate {
  @IsOptional()
  @IsString()
  @Matches(/\S/, {
    message: 'Escreva o comentário (não pode ficar em branco).',
  })
  @MaxLength(500, {
    message: 'O comentário pode ter no máximo 500 caracteres.',
  })
  conteudo?: string;

  @IsOptional()
  @IsBoolean()
  endossado?: boolean;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;

  // "Excluir e bloquear" do dono da campanha: só o dono ou a moderação (fn_comentario_bloqueio, 92046).
  @IsOptional()
  @IsBoolean()
  bloqueado?: boolean;
}
