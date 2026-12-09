import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { HistoricoRejeicaoResponse } from '../dto/response/historico-rejeicao.response';

// Motivos de rejeição da campanha, mais recente primeiro. Filtra por id_campanha sem JOIN: o histórico sobrevive à
// exclusão da campanha (pol_historicorej_select usa id_usuario_dono). LEFT JOIN em usuario: admin excluído vem null.
@Injectable()
export class HistoricoRejeicaoServiceFindAll {
  constructor(private readonly database: DatabaseService) {}

  async executar(idCampanha: number): Promise<HistoricoRejeicaoResponse[]> {
    const linhas = await this.database
      .obterBanco()
      .selectFrom('historico_rejeicao')
      .leftJoin('usuario', 'usuario.id_usuario', 'historico_rejeicao.id_admin')
      .select([
        'historico_rejeicao.id_rejeicao',
        'historico_rejeicao.id_usuario_dono',
        'historico_rejeicao.titulo_campanha',
        'usuario.nome as nome_admin',
        'historico_rejeicao.justificativa',
        'historico_rejeicao.rejeitado_em',
      ])
      .where('historico_rejeicao.id_campanha', '=', idCampanha)
      .orderBy('historico_rejeicao.rejeitado_em', 'desc')
      .execute();

    return linhas.map((linha) => ({
      idRejeicao: linha.id_rejeicao,
      idUsuarioDono: linha.id_usuario_dono,
      tituloCampanha: linha.titulo_campanha,
      nomeAdmin: linha.nome_admin,
      justificativa: linha.justificativa,
      rejeitadoEm: linha.rejeitado_em,
    }));
  }
}
