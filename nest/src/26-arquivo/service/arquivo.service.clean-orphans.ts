import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Pool } from 'pg';
import { PG_POOL } from '../../commons/database/database.constants';
import { ARMAZENAMENTO_SERVICE } from '../../commons/storage/storage.constants';
import type { ArmazenamentoService } from '../../commons/storage/storage.service.interface';
import { mensagemDoErro } from '../../commons/logging/mensagem-do-erro.util';

// Arquivo que ninguém adotou em arquivo_horas_para_vincular (0 = desligado): desativar_arquivos_orfaos()
// (DOCUMENTACAO_BD.md [05-G]) desativa e devolve as chaves, e aqui só se apagam os objetos. PG_POOL: roda fora do HTTP.
@Injectable()
export class ArquivoServiceCleanOrphans {
  private readonly logger = new Logger(ArquivoServiceCleanOrphans.name);

  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(ARMAZENAMENTO_SERVICE)
    private readonly armazenamento: ArmazenamentoService,
  ) {}

  // 1x por dia, de madrugada, uma hora depois da limpeza do log (03h).
  @Cron('0 4 * * *')
  async executar(): Promise<void> {
    // try/catch: sem ele, uma exceção vira unhandledRejection e derruba o processo por causa de um job de limpeza.
    try {
      const resultado = await this.pool.query<{
        id_arquivo: number;
        chave: string;
      }>('SELECT id_arquivo, chave FROM public.desativar_arquivos_orfaos()');
      for (const { id_arquivo, chave } of resultado.rows) {
        await this.armazenamento.excluirObjeto(chave).catch((erro) => {
          this.logger.warn(
            `Falha ao apagar objeto órfão do armazenamento (arquivo=${id_arquivo}, chave=${chave}): ${mensagemDoErro(erro)}`,
          );
        });
      }
      if (resultado.rows.length > 0) {
        this.logger.log(
          `${resultado.rows.length} arquivo(s) sem dono desativado(s) e apagado(s) do armazenamento.`,
        );
      }
    } catch (erro) {
      this.logger.error(
        `Falha ao limpar arquivos órfãos: ${mensagemDoErro(erro)}`,
      );
    }
  }
}
