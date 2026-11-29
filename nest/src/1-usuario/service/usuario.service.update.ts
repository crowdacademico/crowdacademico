import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { ArquivoServiceRemove } from '../../26-arquivo/service/arquivo.service.remove';
import { ArquivoServiceResolveAvatar } from '../../26-arquivo/service/arquivo.service.resolve-avatar';
import type { UsuarioAutenticado } from '../../commons/auth/usuario-autenticado.interface';
import { DatabaseService } from '../../commons/database/database.service';
import { mensagemDoErro } from '../../commons/logging/mensagem-do-erro.util';
import { distinguir404ou403 } from '../../commons/database/distinguir-404-ou-403.util';
import { erroNoCampo } from '../../commons/validacao/erro-de-validacao';
import {
  CUSTO_BCRYPT_SENHA,
  USUARIO_COLUNAS_SELECT,
} from '../constants/usuario.constants';
import { UsuarioConverter } from '../dto/converter/usuario.converter';
import { UsuarioRequestUpdate } from '../dto/request/usuario.request-update';
import { UsuarioResponse } from '../dto/response/usuario.response';
import { ehPesquisador } from '../util/usuario.util.is-researcher';

@Injectable()
export class UsuarioServiceUpdate {
  private readonly logger = new Logger(UsuarioServiceUpdate.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly arquivoServiceRemove: ArquivoServiceRemove,
    private readonly resolverAvatar: ArquivoServiceResolveAvatar,
  ) {}

  async executar(
    idUsuario: number,
    dto: UsuarioRequestUpdate,
    quemPede: UsuarioAutenticado,
  ): Promise<UsuarioResponse> {
    const db = this.database.getDb();
    const propriaConta = idUsuario === quemPede.idUsuario;

    // Na própria conta, trocar a senha exige a senha atual (RF-008): sem isso, quem pegasse uma sessão aberta
    // tomaria a conta. Em conta de outra pessoa é o reset administrativo, que a RLS de `usuario` só deixa para
    // quem tem permissão, e aí a senha atual não é pedida.
    if (
      dto.novaSenha !== undefined &&
      propriaConta &&
      dto.senhaAtual === undefined
    ) {
      throw erroNoCampo(
        'senhaAtual',
        'Para trocar a sua senha, informe a senha atual.',
      );
    }

    // Uma leitura só da linha como está ANTES do UPDATE: a senha (para conferir) e a foto (para limpar a antiga).
    const atual =
      dto.novaSenha !== undefined || dto.idImagemPerfil !== undefined
        ? await db
            .selectFrom('usuario')
            .select(['senha_hash', 'id_imagem_perfil'])
            .where('id_usuario', '=', idUsuario)
            .executeTakeFirst()
        : undefined;

    if (dto.novaSenha !== undefined) {
      // Conta criada pelo Google, ainda sem senha (18-11-2026): não há senha atual para conferir. Criar a primeira
      // senha é pela recuperação de senha, que prova o dono pelo e-mail (pedir só a sessão aberta deixaria quem pegou
      // um computador logado pôr uma senha na conta).
      const senhaHashAtual = atual?.senha_hash ?? null;
      if (propriaConta && senhaHashAtual === null) {
        throw erroNoCampo(
          'senhaAtual',
          "A sua conta entra pelo Google e ainda não tem senha. Para criar uma, use 'Esqueceu a senha?' na tela de entrar.",
        );
      }
      if (
        dto.senhaAtual !== undefined &&
        !(
          senhaHashAtual !== null &&
          (await bcrypt.compare(dto.senhaAtual, senhaHashAtual))
        )
      ) {
        throw erroNoCampo('senhaAtual', 'Senha atual incorreta.');
      }
      if (
        senhaHashAtual !== null &&
        (await bcrypt.compare(dto.novaSenha, senhaHashAtual))
      ) {
        throw erroNoCampo(
          'novaSenha',
          'A nova senha precisa ser diferente da senha atual.',
        );
      }
    }

    const senhaHash = dto.novaSenha
      ? await bcrypt.hash(dto.novaSenha, CUSTO_BCRYPT_SENHA)
      : undefined;

    // Limpa a foto ANTERIOR quando a pessoa está trocando de foto (não só cadastrando pela primeira vez): sem
    // isso, cada troca deixaria a foto antiga órfã (linha `ativo=true` no banco e bytes para sempre no bucket,
    // sem referência apontando para eles).
    //
    // ORDEM IMPORTA: isto precisa rodar ANTES do UPDATE de usuario logo abaixo, enquanto
    // usuario.id_imagem_perfil AINDA aponta para a foto antiga: pol_arquivo_update (04_rls_policies.sql) só
    // permite desativar um arquivo enquanto esse vínculo de posse existe. Depois que o UPDATE trocar o vínculo
    // para a foto nova, ninguém sem a permissão 'arquivo_gerenciar' conseguiria mais desativar a antiga.
    if (dto.idImagemPerfil !== undefined) {
      const fotoAntiga = atual?.id_imagem_perfil ?? null;
      if (fotoAntiga !== null && fotoAntiga !== dto.idImagemPerfil) {
        // Best-effort: um problema aqui (corrida rara, permissão, etc.) não pode travar o resto da atualização:
        // nome/senha/foto nova continuam valendo mesmo que a limpeza da antiga não role agora. LOGADO, não
        // engolido em silêncio: best-effort não é o mesmo que invisível.
        await this.arquivoServiceRemove.executar(fotoAntiga).catch((erro) => {
          this.logger.warn(
            `Falha ao limpar foto antiga (id_arquivo=${fotoAntiga}) do usuário ${idUsuario}: ${mensagemDoErro(erro)}`,
          );
        });
      }
    }

    const campos = {
      ...(dto.nome !== undefined ? { nome: dto.nome } : {}),
      ...(dto.idImagemPerfil !== undefined
        ? { id_imagem_perfil: dto.idImagemPerfil }
        : {}),
      ...(senhaHash !== undefined ? { senha_hash: senhaHash } : {}),
    };
    if (Object.keys(campos).length === 0) {
      // `UPDATE usuario SET WHERE ...` sem coluna nenhuma é SQL inválido -
      // melhor um 400 claro do que deixar o Postgres estourar um erro de
      // sintaxe genérico.
      throw new BadRequestException('Nenhum campo para atualizar.');
    }

    const usuario = await db
      .updateTable('usuario')
      .set(campos)
      .where('id_usuario', '=', idUsuario)
      .returning(USUARIO_COLUNAS_SELECT)
      .executeTakeFirst();

    if (!usuario) {
      // pol_usuario_update (04_rls_policies.sql) exige id_usuario_atual() =
      // id_usuario (dono) OU permissão 'usuario_suspender'. Controller já
      // passa pela guarda global de login (3-auth), então chegar aqui sem afetar
      // linha nenhuma só acontece pra quem está logado mas não é dono nem
      // tem a permissão - RLS bloqueou o UPDATE (0 linhas, sem erro do
      // Postgres). Diferencia de "não existe" checando a existência à parte.
      return await distinguir404ou403(
        db,
        'usuario',
        { id_usuario: idUsuario, deletado: false },
        `Usuário ${idUsuario} não encontrado`,
        'Sem permissão para editar este usuário.',
      );
    }

    // Senha trocada: as outras sessões abertas da conta caem, só fica a de quem trocou (na própria conta). No
    // reset administrativo caem todas, inclusive a de quem esqueceu ou teve a senha exposta.
    if (senhaHash !== undefined) {
      let sessoes = db
        .updateTable('sessao')
        .set({ revogado_em: new Date() })
        .where('id_usuario', '=', idUsuario)
        .where('revogado_em', 'is', null);
      if (propriaConta) {
        sessoes = sessoes.where('id_sessao', '!=', quemPede.idSessao);
      }
      await sessoes.execute();
    }

    // Resposta já vem com a avatarUrl fresca: quem chama (ex.: Minha Conta > aoSalvar) só passa este objeto
    // para auth.atualizarUsuarioLocal() e o cabeçalho/faixa de identidade refletem a troca na hora, sem
    // recalcular nada no cliente.
    const avatar = await this.resolverAvatar.executar(usuario.id_imagem_perfil);

    return {
      ...UsuarioConverter.paraResponseDto(usuario),
      avatarUrl: avatar.url,
      ehPesquisador: await ehPesquisador(db, idUsuario),
    };
  }
}
