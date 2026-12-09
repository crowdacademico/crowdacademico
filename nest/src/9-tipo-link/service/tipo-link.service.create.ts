import { BadRequestException, Injectable } from '@nestjs/common';
import { DatabaseService } from '../../commons/database/database.service';
import { TipoLinkConverter } from '../dto/converter/tipo-link.converter';
import { TipoLinkRequestCreate } from '../dto/request/tipo-link.request-create';
import { TipoLinkResponse } from '../dto/response/tipo-link.response';
import { recusaDaRlsVira403 } from '../../commons/database/codigo-postgres.util';

@Injectable()
export class TipoLinkServiceCreate {
  constructor(private readonly database: DatabaseService) {}

  async executar(dto: TipoLinkRequestCreate): Promise<TipoLinkResponse> {
    // Mesmos defaults do banco (01_extensoes_enums_tabelas.sql) -
    // calculados aqui (não só deixados pro DEFAULT do INSERT) porque
    // precisam entrar na checagem de CK_TIPO_LINK_ALGUM_ESCOPO logo
    // abaixo antes de gravar.
    const permitePerfil = dto.permitePerfil ?? true;
    const permiteAtualizacao = dto.permiteAtualizacao ?? false;

    if (!permitePerfil && !permiteAtualizacao) {
      throw new BadRequestException(
        'Pelo menos um escopo (permitePerfil ou permiteAtualizacao) precisa ser verdadeiro.',
      );
    }

    // regex é NULLABLE - só validado quando informado (e não nulo).
    // dominio é NOT NULL DEFAULT '{}': não precisa de validação de
    // "vazio ou não", array vazio é um valor válido (tipo aceita
    // qualquer domínio).
    if (dto.regex !== undefined && dto.regex !== null) {
      validarRegex(dto.regex);
    }

    const db = this.database.obterBanco();
    const linha = await db
      .insertInto('tipo_link')
      .values({
        codigo: dto.codigo,
        nome: dto.nome,
        ...(dto.ativo !== undefined ? { ativo: dto.ativo } : {}),
        regex: dto.regex ?? null,
        // Omitido = cai no DEFAULT '{}' do banco (mesma lógica de
        // `ativo` acima) - dominio não aceita `null`, então não tem
        // fallback `?? null` aqui.
        ...(dto.dominio !== undefined ? { dominio: dto.dominio } : {}),
        permite_perfil: permitePerfil,
        permite_atualizacao: permiteAtualizacao,
      })
      .returningAll()
      .executeTakeFirstOrThrow()
      // Código ou nome duplicado seguem para o filtro global (mensagens-duplicidade.constants.ts).
      .catch(
        recusaDaRlsVira403(
          'Você não tem permissão para cadastrar tipo de link.',
        ),
      );

    return TipoLinkConverter.paraResponseDto(linha);
  }
}

// Também usada no update: um regex inválido gravado aqui só quebraria depois, ao validar um link.
export function validarRegex(padrao: string): void {
  try {
    new RegExp(padrao);
  } catch {
    throw new BadRequestException(
      'regex informado não é uma expressão regular válida.',
    );
  }
}
