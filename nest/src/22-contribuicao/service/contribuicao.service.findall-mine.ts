import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';
import { ContribuicaoResponseMine } from '../dto/response/contribuicao.response-mine';

// GET /contribuicao/minhas: o histórico de contribuições da própria conta (RF-009, RF-089), com a campanha, o meio, a
// situação e se a pessoa está no Mural dos apoiadores (RF-105, contribuicao_no_mural, 05). pol_contribuicao_select (04) só devolve as linhas da sessão; o WHERE
// repete isso para a consulta usar o índice. Mais nova primeiro.
@Injectable()
export class ContribuicaoServiceFindAllMine {
  constructor(private readonly database: DatabaseService) {}

  async executar(idUsuario: number): Promise<ContribuicaoResponseMine[]> {
    const linhas = await this.database
      .obterBanco()
      .selectFrom('contribuicao as c')
      .select([
        'c.id_contribuicao',
        'c.id_campanha',
        'c.valor',
        'c.taxa_pagamento',
        'c.id_repasse',
        'c.meio_pagamento',
        'c.status',
        'c.anonima',
        'c.criado_em',
      ])
      .select(
        sql<boolean>`public.contribuicao_no_mural(c.id_contribuicao)`.as(
          'no_mural',
        ),
      )
      // Pela função: a RLS esconde a campanha encerrada pela moderação até de quem apoiou (DOCUMENTACAO_BD.md [05-K-1]).
      .select(
        sql<string | null>`public.titulo_campanha_apoiada(c.id_campanha)`.as(
          'titulo_campanha',
        ),
      )
      .where('c.id_usuario', '=', idUsuario)
      .orderBy('c.criado_em', 'desc')
      .orderBy('c.id_contribuicao', 'desc')
      .execute();

    return linhas.map((l) => ({
      idContribuicao: l.id_contribuicao,
      idCampanha: l.id_campanha,
      tituloCampanha: l.titulo_campanha,
      valor: Number(l.valor),
      taxaPagamento: Number(l.taxa_pagamento),
      idRepasse: l.id_repasse,
      meioPagamento: l.meio_pagamento,
      status: l.status,
      anonima: l.anonima,
      criadoEm: l.criado_em,
      noMural: l.no_mural,
    }));
  }
}
