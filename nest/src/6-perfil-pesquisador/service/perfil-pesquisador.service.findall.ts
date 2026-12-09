import { ARMAZENAMENTO_SERVICE } from '../../commons/storage/storage.constants';
import type { ArmazenamentoService } from '../../commons/storage/storage.service.interface';
import { Inject, Injectable } from '@nestjs/common';
import {
  cpfParaResposta,
  nivelAcessoCpf,
} from '../util/perfil-pesquisador.util.cpf-access';
import { DatabaseService } from '../../commons/database/database.service';
import {
  ResultadoPaginado,
  paginar,
} from '../../commons/database/paginacao.util';
import { consultarPerfilComNomeEFoto } from '../util/perfil-pesquisador.util.query';
import { PerfilPesquisadorConverter } from '../dto/converter/perfil-pesquisador.converter';
import { PerfilPesquisadorRequestList } from '../dto/request/perfil-pesquisador.request-list';
import { PerfilPesquisadorResponse } from '../dto/response/perfil-pesquisador.response';

// Perfil é público (pol_perfil_select). A permissão de ver CPF é calculada uma vez; o "é o dono" é por linha.
@Injectable()
export class PerfilPesquisadorServiceFindAll {
  constructor(
    private readonly database: DatabaseService,
    @Inject(ARMAZENAMENTO_SERVICE)
    private readonly armazenamento: ArmazenamentoService,
  ) {}

  async executar(
    filtro: PerfilPesquisadorRequestList,
    idUsuarioAutenticado: number | null,
  ): Promise<ResultadoPaginado<PerfilPesquisadorResponse>> {
    const db = this.database.obterBanco();

    let query = consultarPerfilComNomeEFoto(db).orderBy(
      'perfil_pesquisador.id_usuario',
    );

    if (filtro.statusPesquisador !== undefined) {
      query = query.where(
        'perfil_pesquisador.status_pesquisador',
        '=',
        filtro.statusPesquisador,
      );
    }
    if (filtro.tipoVinculo !== undefined) {
      query = query.where(
        'perfil_pesquisador.tipo_vinculo',
        '=',
        filtro.tipoVinculo,
      );
    }

    // SEQUENCIAL, não Promise.all (mesmo motivo de paginacao.util.ts): uma conexão só por requisição, sem ganho
    // real de paralelismo e gerando o warning de depreciação do driver `pg`.
    const resultado = await paginar(query, {
      pagina: filtro.pagina,
      tamanho: filtro.tamanho,
    });
    // CPF: completo, mascarado ou oculto conforme a conta logada (util/perfil-pesquisador.util.cpf-access.ts).
    const nivelCpf = await nivelAcessoCpf(this.database.obterBanco());

    return {
      ...resultado,
      dados: resultado.dados.map((linha) => {
        const cpfDecifrado = cpfParaResposta(
          nivelCpf,
          linha.id_usuario === idUsuarioAutenticado,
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
      }),
    };
  }
}
