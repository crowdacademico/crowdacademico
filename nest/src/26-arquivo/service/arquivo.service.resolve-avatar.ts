import { Inject, Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { ARMAZENAMENTO_SERVICE } from '../../commons/storage/storage.constants';
import type { ArmazenamentoService } from '../../commons/storage/storage.service.interface';

export interface AvatarResolvido {
  // null = sem foto. Não há avatar padrão: o front desenha as iniciais (AvatarUsuario).
  url: string | null;
}

// Exportado do módulo (ver arquivo.module.ts), hoje usado pelo endpoint
// GET /arquivo/avatar/:idUsuario, mas pensado pra 1-usuario (ou qualquer
// outro módulo que precise mostrar um avatar) poder injetar isto
// diretamente no futuro, sem duplicar a regra de fallback em dois lugares.
@Injectable()
export class ArquivoServiceResolveAvatar {
  constructor(
    private readonly database: DatabaseService,
    @Inject(ARMAZENAMENTO_SERVICE)
    private readonly armazenamento: ArmazenamentoService,
  ) {}

  async executar(idImagemPerfil: number | null): Promise<AvatarResolvido> {
    if (idImagemPerfil === null) {
      return { url: null };
    }

    const arquivo = await this.database
      .obterBanco()
      .selectFrom('arquivo')
      .select('chave')
      .where('id_arquivo', '=', idImagemPerfil)
      .where('ativo', '=', true)
      .executeTakeFirst();

    // Sem `arquivo` (removido/desativado) cai no mesmo `null` de quem
    // nunca cadastrou nenhuma foto. O front trata os dois casos do
    // mesmo jeito (iniciais com fundo colorido).
    return {
      url: arquivo ? this.armazenamento.montarUrlPublica(arquivo.chave) : null,
    };
  }
}
