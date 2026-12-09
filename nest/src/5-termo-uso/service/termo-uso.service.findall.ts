import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { DatabaseService } from '../../commons/database/database.service';
import { TermoUsoResponse } from '../dto/response/termo-uso.response';
import { TermoUsoConverter } from '../dto/converter/termo-uso.converter';

// Todas as versões, de todos os tipos, por id. pol_termos_select é aberta; a tela decide o que mostrar.
@Injectable()
export class TermoUsoServiceFindAll {
  constructor(private readonly database: DatabaseService) {}

  async executar(): Promise<TermoUsoResponse[]> {
    const db = this.database.obterBanco();
    const linhas = await db
      .selectFrom('termos_de_uso')
      .select(['id_termo', 'tipo', 'versao', 'conteudo', 'ativo', 'criado_em'])
      .orderBy('id_termo')
      .execute();
    const aceites = await this.contarAceites();

    return linhas.map((linha) => ({
      ...TermoUsoConverter.paraResponseDto(linha),
      aceites: aceites.get(linha.id_termo),
    }));
  }

  // Quantos aceites cada versão tem (contar_aceites_termo, 03): a tela decide por ela se a versão ainda pode ser
  // editada ou excluída.
  private async contarAceites(): Promise<Map<number, number>> {
    const resultado = await sql<{ id_termo: number; aceites: number }>`
      SELECT id_termo, public.contar_aceites_termo(id_termo) AS aceites FROM termos_de_uso`.execute(
      this.database.obterBanco(),
    );
    return new Map(
      resultado.rows.map((linha) => [linha.id_termo, linha.aceites]),
    );
  }
}
