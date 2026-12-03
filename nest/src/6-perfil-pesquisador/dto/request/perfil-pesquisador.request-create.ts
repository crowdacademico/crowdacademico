import {
  Equals,
  IsEnum,
  IsString,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { IsCpf } from '../../../commons/seguranca/cpf-valido.decorator';
import { TextoLimpo } from '../../../commons/validacao/transformacoes.decorator';
import {
  TIPOS_VINCULO,
  TITULOS_ACADEMICOS,
} from '../../../commons/database/db.types';
import type {
  TipoVinculo,
  TituloAcademico,
} from '../../../commons/database/db.types';

// "Tornar-se pesquisador": o id_usuario vem sempre do login, nunca do corpo.
export class PerfilPesquisadorRequestCreate {
  // CPF em texto puro só nesta borda de entrada - o service cifra e calcula
  // o hash antes de qualquer INSERT, nunca chega perto de INSERT sem passar
  // pelas duas funções de commons/seguranca/cpf-cifra.util.ts. @IsCpf só
  // confere FORMATO (dígito verificador), nunca se o CPF existe de verdade.
  @IsString()
  @IsCpf()
  cpf: string;

  @IsEnum(TIPOS_VINCULO, {
    message: `tipoVinculo precisa ser um de: ${TIPOS_VINCULO.join(', ')}.`,
  })
  tipoVinculo: TipoVinculo;

  // Espelha CK_PERFIL_VINCULO: institucional exige instituição, independente não aceita. @TextoLimpo evita que duas
  // grafias que só diferem nos espaços virem duas sugestões do campo Instituição.
  @TextoLimpo()
  @ValidateIf(
    (dto: PerfilPesquisadorRequestCreate) =>
      dto.tipoVinculo === 'institucional',
  )
  @IsString()
  @MinLength(2, {
    message: 'Nome da instituição precisa ter pelo menos 2 caracteres.',
  })
  vinculoInstitucional?: string;

  @IsEnum(TITULOS_ACADEMICOS, {
    message: `tituloAcademico precisa ser um de: ${TITULOS_ACADEMICOS.join(', ')}.`,
  })
  tituloAcademico: TituloAcademico;

  // Mesmo padrão de AuthRequestRegister (aceiteTermos): o texto do termo em si nunca chega no corpo desta
  // requisição, o backend sempre resolve sozinho a versão ATIVA do tipo 'upgrade_pesquisador'
  // (PerfilPesquisadorServiceCreate) e grava o aceite na MESMA transação da criação do perfil (ver comentário
  // lá).
  @Equals(true, {
    message: 'É preciso aceitar o Termo de Uso para fazer o upgrade de perfil.',
  })
  aceiteTermos: boolean;
}
