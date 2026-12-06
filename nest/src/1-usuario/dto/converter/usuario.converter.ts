import { UsuarioEntity } from '../../../commons/database/db.types';
import { UsuarioResponse } from '../response/usuario.response';

// Pick, não a entity inteira: as consultas nunca selecionam senha_hash.
type UsuarioParaConverter = Pick<
  UsuarioEntity,
  | 'id_usuario'
  | 'nome'
  | 'email'
  | 'id_imagem_perfil'
  | 'criado_em'
  | 'email_verificado'
  | 'ultimo_login_em'
>;

export class UsuarioConverter {
  static paraResponseDto(entity: UsuarioParaConverter): UsuarioResponse {
    return {
      idUsuario: entity.id_usuario,
      nome: entity.nome,
      email: entity.email,
      idImagemPerfil: entity.id_imagem_perfil,
      criadoEm: entity.criado_em,
      emailVerificado: entity.email_verificado,
      ultimoLoginEm: entity.ultimo_login_em,
    };
  }
}
