import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../../commons/database/database.constants';
import { executarTransacaoCurta } from '../../commons/database/transacao-curta.util';
import type { UsuarioAutenticado } from '../../commons/auth/usuario-autenticado.interface';
import { ContribuicaoResponseFind } from '../dto/response/contribuicao.response-find';

interface LinhaContribuicao {
  id_contribuicao: number;
  id_campanha: number;
  valor: string;
  meio_pagamento: string;
  status: string;
  criado_em: Date;
  termo_versao: string | null;
  termo_aceito_em: Date | null;
}

// Com conta, consulta pelo login; sem conta, pelo X-Token-Sessao, nunca só pelo id (impede enumerar). A RLS decide,
// e contribuição de outra pessoa dá o mesmo 404 da inexistente.
@Injectable()
export class ContribuicaoServiceFind {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async executar(
    idContribuicao: number,
    usuario: UsuarioAutenticado | undefined,
    tokenSessao: string | undefined,
  ): Promise<ContribuicaoResponseFind> {
    const linha = await executarTransacaoCurta<LinhaContribuicao | undefined>(
      this.pool,
      { idUsuario: usuario?.idUsuario, tokenSessao },
      async (client) => {
        const resultado = await client.query<LinhaContribuicao>(
          `SELECT c.id_contribuicao, c.id_campanha, c.valor, c.meio_pagamento, c.status, c.criado_em,
                  t.versao AS termo_versao, a.aceito_em AS termo_aceito_em
           FROM contribuicao c
           LEFT JOIN aceite_termo_contribuicao a ON a.id_contribuicao = c.id_contribuicao
           LEFT JOIN termos_de_uso t ON t.id_termo = a.id_termo
           WHERE c.id_contribuicao = $1`,
          [idContribuicao],
        );
        return resultado.rows[0];
      },
    );
    if (!linha) {
      throw new NotFoundException('Contribuição não encontrada.');
    }
    return {
      idContribuicao: linha.id_contribuicao,
      idCampanha: linha.id_campanha,
      valor: Number(linha.valor),
      meioPagamento: linha.meio_pagamento,
      status: linha.status,
      criadoEm: linha.criado_em,
      termoAceito:
        linha.termo_versao && linha.termo_aceito_em
          ? { versao: linha.termo_versao, aceitoEm: linha.termo_aceito_em }
          : null,
    };
  }
}
