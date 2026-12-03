import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';
import { TIPOS_CONFIGURACAO } from '../../../commons/database/db.types';
import type { TipoConfiguracao } from '../../../commons/database/db.types';

export class ConfiguracoesRequestCreate {
  @IsString()
  chave: string;

  @IsOptional()
  @IsString()
  valor?: string;

  @IsIn(TIPOS_CONFIGURACAO, {
    message: `tipo precisa ser um de: ${TIPOS_CONFIGURACAO.join(', ')}`,
  })
  tipo: TipoConfiguracao;

  @IsOptional()
  @IsString()
  descricao?: string;

  // true = parâmetro global (exige configuracao_gerenciar); false = preferência da própria conta. O id_usuario nunca
  // vem do cliente.
  @IsOptional()
  @IsBoolean()
  global?: boolean;

  // true = linha global fica visível para qualquer um (mesmo sem 'configuracao_gerenciar'); false/ausente = só
  // quem tem a permissão vê (cai no DEFAULT FALSE do banco). Sem efeito numa linha pessoal (id_usuario
  // preenchido): essa já é visível só para o dono, com ou sem esta flag.
  @IsOptional()
  @IsBoolean()
  publica?: boolean;
}
