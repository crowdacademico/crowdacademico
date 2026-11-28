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

// "Tornar-se pesquisador" - usuário já cadastrado (comum, Grupo 1 do
// cadastro) upgrada a própria conta. id_usuario NUNCA vem do corpo da
// requisição (mesmo padrão de 11-configuracoes/configuracoes.request-create):
// o controller pega de request.user.idUsuario, senão qualquer um poderia
// criar perfil de pesquisador em nome de outra pessoa (a RLS bloquearia via
// pol_perfil_insert, mas nem deveria chegar nesse ponto).
export class PerfilPesquisadorRequestCreate {
  // CPF em texto puro só nesta borda de entrada - o service cifra e calcula
  // o hash antes de qualquer INSERT, nunca chega perto de INSERT sem passar
  // pelas duas funções de commons/seguranca/cpf-cifra.util.ts. @IsCpf só
  // confere FORMATO (dígito verificador) - ver PENDENCIAS e correcoes.md,
  // item 745, sobre verificação de existência real (fora de escopo agora).
  @IsString()
  @IsCpf()
  cpf: string;

  @IsEnum(TIPOS_VINCULO, {
    message: `tipoVinculo precisa ser um de: ${TIPOS_VINCULO.join(', ')}.`,
  })
  tipoVinculo: TipoVinculo;

  // Espelha CK_PERFIL_VINCULO (01): institucional exige preenchido e
  // não-vazio; independente exige ausente. @ValidateIf evita cravar
  // @IsNotEmpty incondicional (quebraria o caso independente) - a palavra
  // final de qualquer combinação inválida continua sendo a CHECK constraint
  // do banco (o service traduz a violação numa mensagem amigável).
  // @TextoLimpo (28-11-2026): sem espaço nas pontas e sem espaço repetido no meio, antes do @MinLength, para duas
  // grafias que só diferem nos espaços não virarem duas sugestões do campo Instituição. O alterar herda (PickType).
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
