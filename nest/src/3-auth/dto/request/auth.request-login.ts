import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { EmailNormalizado } from '../../../commons/validacao/transformacoes.decorator';

export class AuthRequestLogin {
  @EmailNormalizado()
  @IsEmail({}, { message: 'E-mail inválido.' })
  email: string;

  // Sem @MinLength: login só compara com o hash; o piso de 8 é da criação de senha.
  @IsString()
  @MinLength(1, { message: 'Senha é obrigatória.' })
  senha: string;

  // Prazo de carência: TRUE quando a pessoa clicou "Reativar minha conta" no modal de exclusão agendada.
  @IsOptional()
  @IsBoolean()
  reativar?: boolean;
}
