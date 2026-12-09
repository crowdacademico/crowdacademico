import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { PerfilPesquisadorResponseScore } from '../dto/response/perfil-pesquisador.response-score';

// Score de um pesquisador, público (pol_score_select, DOCUMENTACAO_BD.md [04-I-3]): sem checagem de permissão.
// score_pesquisador tem uma linha por dimensão, e o total e o rótulo vêm repetidos em todas; a resposta usa a primeira.
@Injectable()
export class PerfilPesquisadorServiceFindOneScore {
  constructor(private readonly database: DatabaseService) {}

  async executar(idUsuario: number): Promise<PerfilPesquisadorResponseScore> {
    const db = this.database.obterBanco();

    const linhas = await db
      .selectFrom('score_pesquisador as sp')
      .innerJoin(
        'score_config as sc',
        'sc.id_score_config',
        'sp.id_score_config',
      )
      .leftJoin('score_rotulo as sr', 'sr.id_rotulo', 'sp.id_rotulo')
      .select([
        'sp.pontos_obtidos',
        'sp.score_total',
        'sp.calculado_em',
        'sp.motivo',
        'sc.nome as nome_dimensao',
        'sc.descricao as descricao_dimensao',
        'sc.peso',
        'sr.rotulo',
      ])
      .where('sp.id_usuario', '=', idUsuario)
      .orderBy('sc.id_score_config')
      .execute();

    if (linhas.length === 0) {
      throw new NotFoundException(
        'Nenhum dado de score encontrado para este pesquisador.',
      );
    }

    return {
      idUsuario,
      scoreTotal: linhas[0].score_total ?? 0,
      rotulo: linhas[0].rotulo,
      dimensoes: linhas.map((linha) => ({
        nomeDimensao: linha.nome_dimensao,
        rotuloDimensao: linha.descricao_dimensao ?? linha.nome_dimensao,
        pontosObtidos: linha.pontos_obtidos,
        peso: linha.peso,
        calculadoEm: linha.calculado_em,
        motivo: linha.motivo,
      })),
    };
  }
}
