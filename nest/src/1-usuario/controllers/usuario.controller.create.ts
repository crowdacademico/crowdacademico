import { Body, Controller, Post } from '@nestjs/common';
import { AutorizacaoService } from '../../commons/seguranca/autorizacao.service';
import { UsuarioRequestCreate } from '../dto/request/usuario.request-create';
import { UsuarioServiceCreate } from '../service/usuario.service.create';

// "Criar usuário" do painel: exige login e usuario_criar. Não pode ser @Publico(): o cadastro público é
// POST /auth/cadastro, que grava o aceite do Termo (a policy de INSERT é aberta por isso, DOCUMENTACAO_BD.md [04-D-2]).
@Controller('usuario')
export class UsuarioControllerCreate {
  constructor(
    private readonly service: UsuarioServiceCreate,
    private readonly autorizacao: AutorizacaoService,
  ) {}

  @Post()
  async criar(@Body() dto: UsuarioRequestCreate) {
    await this.autorizacao.exigirPermissao(
      'usuario_criar',
      'Você não tem permissão para criar usuários.',
    );
    return this.service.executar(dto);
  }
}
