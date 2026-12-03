import { IsInt, IsOptional, IsString, MinLength } from 'class-validator';
import {
  MENSAGEM_NOME_CURTO,
  NOME_MINIMO_CARACTERES,
} from '../../../commons/validacao/minimos.constants';
import {
  MENSAGEM_SENHA_CURTA,
  SENHA_MINIMO_CARACTERES,
} from '../../../commons/seguranca/senha.constants';

export class UsuarioRequestUpdate {
  // Só estes campos estão no GRANT UPDATE de usuario (DOCUMENTACAO_BD.md [06-D-2]); o resto muda por função do banco.
  @IsOptional()
  @IsString()
  @MinLength(NOME_MINIMO_CARACTERES, { message: MENSAGEM_NOME_CURTO })
  nome?: string;

  // `null` de propósito (botão "Remover foto"): @IsOptional() já pula toda validação quando o valor é null ou
  // undefined (comportamento documentado do class-validator), então @IsInt() só roda de verdade quando alguém
  // manda um id numérico para trocar de foto.
  @IsOptional()
  @IsInt()
  idImagemPerfil?: number | null;

  @IsOptional()
  @IsString()
  @MinLength(SENHA_MINIMO_CARACTERES, { message: MENSAGEM_SENHA_CURTA })
  novaSenha?: string;

  // Obrigatória para trocar a senha da PRÓPRIA conta (o service confere). Em conta de outra pessoa (reset
  // administrativo, com `usuario_suspender`) fica ausente: mesmo endpoint, dois usos.
  @IsOptional()
  @IsString()
  senhaAtual?: string;
}
