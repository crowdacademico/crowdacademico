import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

// Lê de configuracoes os números das regras que só existem no Nest (limites de upload, por exemplo); as regras
// do banco usam config_numero(). Global, como o StorageModule.
@Injectable()
export class ConfiguracaoValorService {
  constructor(private readonly database: DatabaseService) {}

  // Só configuração global. Chave ausente, inativa ou inválida devolve o padrão: nunca vira 500.
  async buscarNumero(chave: string, valorPadrao: number): Promise<number> {
    const linha = await this.database
      .obterBanco()
      .selectFrom('configuracoes')
      .select('valor')
      .where('chave', '=', chave)
      .where('id_usuario', 'is', null)
      .where('ativo', '=', true)
      .executeTakeFirst();

    if (!linha || linha.valor === null) {
      return valorPadrao;
    }
    const numero = Number(linha.valor);
    return Number.isFinite(numero) ? numero : valorPadrao;
  }
}
