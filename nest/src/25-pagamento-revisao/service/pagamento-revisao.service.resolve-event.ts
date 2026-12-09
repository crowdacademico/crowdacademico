import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';

// Dá baixa num evento em revisão depois de a pessoa ter agido fora do sistema. Não muda contribuição nem repasse.
// A função do banco confere a permissão pagamento_revisao_resolver (sem ela, 92037 => 403).
@Injectable()
export class PagamentoRevisaoServiceResolveEvent {
  constructor(private readonly database: DatabaseService) {}

  async executar(idEvento: number, observacao: string): Promise<void> {
    await sql`
      SELECT public.resolver_revisao_pagamento(${idEvento}::int, ${observacao}::text)
    `.execute(this.database.obterBanco());
  }
}
