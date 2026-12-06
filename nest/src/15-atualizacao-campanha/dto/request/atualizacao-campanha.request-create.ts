import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class AtualizacaoCampanhaRequestLink {
  @IsInt()
  idTipoLink: number;

  @IsUrl({}, { message: 'URL inválida.' })
  @MaxLength(500)
  url: string;
}

// Dono, pesquisador ativo e status da campanha são conferidos no banco (DOCUMENTACAO_BD.md [05-K-2]). Os anexos
// (RF-053) entram na mesma transação; fn_valida_posse_anexo confere que o arquivo é de quem publica.
export class AtualizacaoCampanhaRequestCreate {
  @IsInt()
  idCampanha: number;

  @IsString()
  @MaxLength(150)
  titulo: string;

  @IsString()
  @MaxLength(20000)
  conteudo: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsInt({ each: true })
  idsArquivos?: number[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => AtualizacaoCampanhaRequestLink)
  links?: AtualizacaoCampanhaRequestLink[];
}
