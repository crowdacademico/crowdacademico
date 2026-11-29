import type { Selectable } from 'kysely';
import type { TermosDeUsoTable } from '../../../commons/database/db.types';
import { TermoUsoResponse } from '../response/termo-uso.response';
import { TermoUsoResponseActive } from '../response/termo-uso.response-active';

type LinhaTermo = Pick<
  Selectable<TermosDeUsoTable>,
  'id_termo' | 'tipo' | 'versao' | 'conteudo' | 'ativo' | 'criado_em'
>;

export class TermoUsoConverter {
  static paraResponseDto(linha: LinhaTermo): TermoUsoResponse {
    return {
      idTermo: linha.id_termo,
      tipo: linha.tipo,
      versao: linha.versao,
      conteudo: linha.conteudo,
      ativo: linha.ativo,
      criadoEm: linha.criado_em,
    };
  }

  // O texto a ler e aceitar (a vigente de um tipo, ou a pendente da conta).
  static paraResponseAtivo(
    linha: Pick<LinhaTermo, 'id_termo' | 'tipo' | 'versao' | 'conteudo'>,
  ): TermoUsoResponseActive {
    return {
      idTermo: linha.id_termo,
      tipo: linha.tipo,
      versao: linha.versao,
      conteudo: linha.conteudo,
    };
  }
}
