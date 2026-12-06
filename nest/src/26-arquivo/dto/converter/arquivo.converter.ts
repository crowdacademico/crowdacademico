import { Selectable } from 'kysely';
import { ArquivoTable } from '../../../commons/database/db.types';
import type { ArmazenamentoService } from '../../../commons/storage/storage.service.interface';
import { ArquivoResponse } from '../response/arquivo.response';

export class ArquivoConverter {
  // Recebe o armazenamento porque a URL pública depende de STORAGE_PUBLIC_BASE_URL.
  static paraResponseDto(
    linha: Selectable<ArquivoTable>,
    armazenamento: ArmazenamentoService,
  ): ArquivoResponse {
    return {
      idArquivo: linha.id_arquivo,
      url: armazenamento.montarUrlPublica(linha.chave),
      nomeOriginal: linha.nome_original,
      tipoMime: linha.tipo_mime,
      tamanhoBytes: linha.tamanho_bytes,
      ativo: linha.ativo,
      criadoEm: linha.criado_em,
      desativadoEm: linha.desativado_em,
    };
  }
}
