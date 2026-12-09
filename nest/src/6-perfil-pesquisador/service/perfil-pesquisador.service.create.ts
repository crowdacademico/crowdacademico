import { exigirEmailConfirmado } from '../../commons/seguranca/email-confirmado.util';
import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { prepararCpfParaGravar } from '../../commons/seguranca/cpf-cifra.util';
import { DatabaseService } from '../../commons/database/database.service';
import { TermoUsoServiceFindActive } from '../../5-termo-uso/service/termo-uso.service.find-active';
import { PERFIL_PESQUISADOR_COLUNAS_SELECT } from '../constants/perfil-pesquisador.constants';
import { PerfilPesquisadorConverter } from '../dto/converter/perfil-pesquisador.converter';
import { PerfilPesquisadorRequestCreate } from '../dto/request/perfil-pesquisador.request-create';
import { PerfilPesquisadorResponse } from '../dto/response/perfil-pesquisador.response';

// "Tornar-se pesquisador": perfil e aceite do Termo na mesma transação; se a pessoa desistir no meio, nada fica
// gravado. CPF ou perfil repetido (23505) é traduzido pelo filtro global pelo nome da constraint.
@Injectable()
export class PerfilPesquisadorServiceCreate {
  constructor(
    private readonly database: DatabaseService,
    private readonly termoUsoServiceAtivo: TermoUsoServiceFindActive,
  ) {}

  async executar(
    dto: PerfilPesquisadorRequestCreate,
    idUsuario: number,
    ip: string | undefined,
  ): Promise<PerfilPesquisadorResponse> {
    await exigirEmailConfirmado(
      this.database.obterBanco(),
      'pedir o perfil de pesquisador',
    );
    const cpf = prepararCpfParaGravar(dto.cpf);

    const db = this.database.obterBanco();

    // Institucional exige vinculoInstitucional preenchido (validado no DTO);
    // independente precisa gravar NULL de verdade (nunca string vazia) -
    // CK_PERFIL_VINCULO (01) é quem barra qualquer outra combinação.
    const linha = await db
      .insertInto('perfil_pesquisador')
      .values({
        id_usuario: idUsuario,
        cpf_criptografado: cpf.criptografado,
        cpf_hash: cpf.hash,
        tipo_vinculo: dto.tipoVinculo,
        vinculo_institucional:
          dto.tipoVinculo === 'institucional'
            ? dto.vinculoInstitucional!
            : null,
        titulo_academico: dto.tituloAcademico,
      })
      .returning(PERFIL_PESQUISADOR_COLUNAS_SELECT)
      .executeTakeFirstOrThrow();

    // trg_perfil_atribui_papel_pesquisador (05) já atribuiu o papel
    // 'pesquisador' sozinha, AFTER INSERT - nada a fazer aqui.

    // Resolvido pelo SERVIDOR, nunca aceito do corpo da requisição - mesmo
    // raciocínio de AuthServiceRegister sobre registrar_aceite_termo().
    const termoAtivo = await this.termoUsoServiceAtivo.executar(
      'upgrade_pesquisador',
    );
    await sql`SELECT public.registrar_aceite_termo(${idUsuario}, ${termoAtivo.idTermo}, ${ip ?? null})`.execute(
      db,
    );

    // Quem acabou de criar o próprio perfil sempre vê o próprio CPF de
    // volta (é o dono, não precisa da permissão de sensível pra isso -
    // mesma lógica de "ver o próprio e-mail" em qualquer outra tela).
    return PerfilPesquisadorConverter.paraResponseDto(linha, cpf.normalizado);
  }
}
