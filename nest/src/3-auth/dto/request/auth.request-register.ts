import { Equals, IsEmail, IsString, MinLength } from 'class-validator';
import {
  MENSAGEM_NOME_CURTO,
  NOME_MINIMO_CARACTERES,
} from '../../../commons/validacao/minimos.constants';
import { EmailNormalizado } from '../../../commons/validacao/transformacoes.decorator';
import {
  MENSAGEM_SENHA_CURTA,
  SENHA_MINIMO_CARACTERES,
} from '../../../commons/seguranca/senha.constants';

// Mesmas regras de UsuarioRequestCreate (1-usuario) - o cadastro público
// cria a mesma linha em `usuario`, só que auto-serviço, com um passo a
// mais (aceite de termo) e terminando já logado.
export class AuthRequestRegister {
  @IsString()
  @MinLength(NOME_MINIMO_CARACTERES, { message: MENSAGEM_NOME_CURTO })
  nome: string;

  @EmailNormalizado()
  @IsEmail({}, { message: 'E-mail inválido.' })
  email: string;

  @IsString()
  @MinLength(SENHA_MINIMO_CARACTERES, { message: MENSAGEM_SENHA_CURTA })
  senha: string;

  // Precisa ser exatamente true (RF-011). A versão do termo é sempre a ativa, resolvida no backend.
  @Equals(true, {
    message: 'É preciso aceitar o Termo de Uso para criar a conta.',
  })
  aceiteTermos: boolean;
}
