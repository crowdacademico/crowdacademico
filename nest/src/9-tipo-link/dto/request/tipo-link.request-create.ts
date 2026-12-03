import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { TextoLimpo } from '../../../commons/validacao/transformacoes.decorator';

export class TipoLinkRequestCreate {
  // Chave estável, em MAIÚSCULO_COM_UNDERSCORE como as do seed (LATTES, ORCID...); a unicidade é do banco.
  @IsString()
  @MaxLength(20) // bate com tipo_link.codigo VARCHAR(20), 01_extensoes_enums_tabelas.sql
  @Matches(/^[A-Z0-9_]+$/, {
    message:
      'codigo só pode ter letras maiúsculas, números e underscore (ex.: "SITE_INSTITUCIONAL").',
  })
  codigo: string;

  @TextoLimpo()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100) // bate com tipo_link.nome VARCHAR(100)
  nome: string;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;

  // Opcional: só quando o domínio sozinho não basta (ex.: exigir um perfil, não a home). O service confere que é
  // um regex válido, para não quebrar depois quem valida links com ele.
  @IsOptional()
  @IsString()
  @MaxLength(500)
  regex?: string | null;

  // Validação principal: o host do link precisa estar na lista (um tipo pode ter vários, como github.com e
  // gist.github.com). Omitir = tipo sem domínio fixo; a coluna não aceita null.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(255, { each: true }) // bate com cada elemento de tipo_link.dominio VARCHAR(255)[]
  dominio?: string[];

  // Pelo menos um escopo TRUE (CK_TIPO_LINK_ALGUM_ESCOPO). Os padrões são os do banco: omitir os três dá um
  // tipo só de perfil.
  @IsOptional()
  @IsBoolean()
  permitePerfil?: boolean;

  @IsOptional()
  @IsBoolean()
  permiteAtualizacao?: boolean;
}
