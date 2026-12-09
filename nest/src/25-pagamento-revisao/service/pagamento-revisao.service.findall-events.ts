import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';
import { type SituacaoRevisao } from '../dto/request/pagamento-revisao.request-list';
import { PagamentoRevisaoResponseEvent } from '../dto/response/pagamento-revisao.response-event';

interface LinhaRevisao {
  id_evento_pagamento: number;
  provedor: string;
  tipo_evento: string;
  recebido_em: Date;
  situacao: PagamentoRevisaoResponseEvent['situacao'];
  motivo: string | null;
  revisao_manual_em: Date | null;
  id_contribuicao: number | null;
  id_repasse: number | null;
  valor: string | null;
  sentido: PagamentoRevisaoResponseEvent['sentido'];
  arrecadado: string | null;
  resolvido_em: Date | null;
  id_resolvido_por: number | null;
  nome_resolvido_por: string | null;
}

// Todos os avisos do provedor, do mais novo para o mais antigo (a tela Eventos de Pagamento). A permissão é conferida
// DENTRO da função do banco (evento_pagamento_visualizar; sem ela, 92037 => 403), com a sessão do usuário que o
// interceptor global já montou (SET LOCAL app.id_usuario_atual): este service não decide quem pode.
@Injectable()
export class PagamentoRevisaoServiceFindAllEvents {
  constructor(private readonly database: DatabaseService) {}

  async executar(
    situacao: SituacaoRevisao | undefined,
    limite = 500,
  ): Promise<PagamentoRevisaoResponseEvent[]> {
    const resultado = await sql<LinhaRevisao>`
      SELECT * FROM public.listar_revisoes_pagamento(${situacao ?? null}::text, ${limite}::int)
    `.execute(this.database.obterBanco());
    return resultado.rows.map((linha) => ({
      idEvento: linha.id_evento_pagamento,
      provedor: linha.provedor,
      tipoEvento: linha.tipo_evento,
      recebidoEm: linha.recebido_em,
      situacao: linha.situacao,
      motivo: linha.motivo,
      revisaoManualEm: linha.revisao_manual_em,
      idContribuicao: linha.id_contribuicao,
      idRepasse: linha.id_repasse,
      valor: linha.valor === null ? null : Number(linha.valor),
      sentido: linha.sentido,
      arrecadado: linha.arrecadado === null ? null : Number(linha.arrecadado),
      resolvidoEm: linha.resolvido_em,
      idResolvidoPor: linha.id_resolvido_por,
      nomeResolvidoPor: linha.nome_resolvido_por,
    }));
  }
}
