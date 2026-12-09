import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { UsuarioResponseAcceptedTerm } from '../dto/response/usuario.response-accepted-term';

// Aceites do Termo de Uso da conta (usuario_termo + termos_de_uso). Os aceites por contribuição ficam de fora.
@Injectable()
export class UsuarioServiceFindAllAcceptedTerms {
  constructor(private readonly database: DatabaseService) {}

  async executar(idUsuario: number): Promise<UsuarioResponseAcceptedTerm[]> {
    const linhas = await this.database
      .obterBanco()
      .selectFrom('usuario_termo')
      .innerJoin(
        'termos_de_uso',
        'termos_de_uso.id_termo',
        'usuario_termo.id_termo',
      )
      .select([
        'termos_de_uso.id_termo',
        'termos_de_uso.tipo',
        'termos_de_uso.versao',
        'usuario_termo.aceito_em',
      ])
      .where('usuario_termo.id_usuario', '=', idUsuario)
      .orderBy('usuario_termo.aceito_em', 'desc')
      .execute();

    return linhas.map((linha) => ({
      idTermo: linha.id_termo,
      tipo: linha.tipo,
      versao: linha.versao,
      aceitoEm: linha.aceito_em,
    }));
  }
}
