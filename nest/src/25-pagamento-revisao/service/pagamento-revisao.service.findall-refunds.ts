import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';
import { PagamentoRevisaoResponseRefund } from '../dto/response/pagamento-revisao.response-refund';

interface LinhaReembolso {
  id_contribuicao: number;
  id_campanha: number;
  id_usuario: number | null;
  valor_bruto: string;
  valor_a_devolver: string;
  meio_pagamento: string;
  tentativas: number;
  ultimo_motivo: string | null;
  contribuinte_tem_conta_verificada: boolean;
}

// Contribuições em 'reembolso_manual': o estorno automático desistiu e uma pessoa devolve o dinheiro pelo painel do
// provedor de pagamento. Aqui só se lista; o registro da devolução é o pagamento-revisao.service.complete-refund.
// A função do banco confere a permissão evento_pagamento_visualizar.
@Injectable()
export class PagamentoRevisaoServiceFindAllRefunds {
  constructor(private readonly database: DatabaseService) {}

  async executar(limite = 100): Promise<PagamentoRevisaoResponseRefund[]> {
    const resultado = await sql<LinhaReembolso>`
      SELECT * FROM public.listar_reembolsos_manuais(${limite}::int)
    `.execute(this.database.obterBanco());
    return resultado.rows.map((linha) => ({
      idContribuicao: linha.id_contribuicao,
      idCampanha: linha.id_campanha,
      idUsuario: linha.id_usuario,
      valorBruto: Number(linha.valor_bruto),
      valorADevolver: Number(linha.valor_a_devolver),
      meioPagamento: linha.meio_pagamento,
      tentativas: linha.tentativas,
      ultimoMotivo: linha.ultimo_motivo,
      contribuinteTemContaVerificada: linha.contribuinte_tem_conta_verificada,
    }));
  }
}
