import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';
import { PagamentoRevisaoResponseTransferAttention } from '../dto/response/pagamento-revisao.response-transfer-attention';

interface LinhaRepasse {
  id_repasse: number;
  id_campanha: number;
  titulo: string;
  status: string;
  valor_liquido: string;
  tentativas: number;
  id_transferencia_api: string | null;
  ultimo_motivo: string | null;
  aguardando_conta: boolean;
}

// Repasses que pedem olhar humano: em 'erro', ou esperando o dono da campanha cadastrar a chave Pix. A função do banco
// confere a permissão evento_pagamento_visualizar.
@Injectable()
export class PagamentoRevisaoServiceFindAllTransfersAttention {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    limite = 100,
  ): Promise<PagamentoRevisaoResponseTransferAttention[]> {
    const resultado = await sql<LinhaRepasse>`
      SELECT * FROM public.listar_repasses_atencao(${limite}::int)
    `.execute(this.database.obterBanco());
    return resultado.rows.map((linha) => ({
      idRepasse: linha.id_repasse,
      idCampanha: linha.id_campanha,
      titulo: linha.titulo,
      status: linha.status,
      valorLiquido: Number(linha.valor_liquido),
      tentativas: linha.tentativas,
      idTransferenciaApi: linha.id_transferencia_api,
      ultimoMotivo: linha.ultimo_motivo,
      aguardandoConta: linha.aguardando_conta,
    }));
  }
}
