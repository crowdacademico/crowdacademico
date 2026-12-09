import { ARMAZENAMENTO_SERVICE } from '../../commons/storage/storage.constants';
import type { ArmazenamentoService } from '../../commons/storage/storage.service.interface';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  cpfParaResposta,
  nivelAcessoCpf,
} from '../util/perfil-pesquisador.util.cpf-access';
import { DatabaseService } from '../../commons/database/database.service';
import { consultarPerfilComNomeEFoto } from '../util/perfil-pesquisador.util.query';
import { PerfilPesquisadorConverter } from '../dto/converter/perfil-pesquisador.converter';
import { PerfilPesquisadorResponse } from '../dto/response/perfil-pesquisador.response';

@Injectable()
export class PerfilPesquisadorServiceFindOne {
  constructor(
    private readonly database: DatabaseService,
    @Inject(ARMAZENAMENTO_SERVICE)
    private readonly armazenamento: ArmazenamentoService,
  ) {}

  // Perfil é público; o login só decide o CPF: o dono sempre vê o próprio, e os outros conforme a permissão.
  async executar(
    idUsuarioAlvo: number,
    idUsuarioAutenticado: number | null,
  ): Promise<PerfilPesquisadorResponse> {
    const db = this.database.obterBanco();

    const linha = await consultarPerfilComNomeEFoto(db)
      .where('perfil_pesquisador.id_usuario', '=', idUsuarioAlvo)
      .executeTakeFirst();

    if (!linha) {
      throw new NotFoundException('Perfil de pesquisador não encontrado.');
    }

    // CPF: completo (dono ou admin), mascarado (quem trabalha com contas) ou oculto
    // (util/perfil-pesquisador.util.cpf-access.ts).
    const cpfDecifrado = cpfParaResposta(
      await nivelAcessoCpf(this.database.obterBanco()),
      idUsuarioAutenticado !== null && idUsuarioAutenticado === idUsuarioAlvo,
      linha.cpf_criptografado,
    );

    return PerfilPesquisadorConverter.paraResponseDto(
      linha,
      cpfDecifrado,
      linha.nome,
      linha.foto_chave
        ? this.armazenamento.montarUrlPublica(linha.foto_chave)
        : null,
    );
  }
}
