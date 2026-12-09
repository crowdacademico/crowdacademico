import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';

// erro -> pendente depois de a causa ter sido corrigida. O banco decide se a chave de idempotência troca (só quando o
// provedor chegou a criar uma transferência e a reportou como falha), confere a permissão pagamento_revisao_resolver
// e audita com quem fez.
@Injectable()
export class PagamentoRevisaoServiceRequeueTransfer {
  constructor(private readonly database: DatabaseService) {}

  async executar(idRepasse: number, observacao: string): Promise<void> {
    await sql`
      SELECT public.reenfileirar_repasse(${idRepasse}::int, ${observacao}::text)
    `.execute(this.database.obterBanco());
  }
}
