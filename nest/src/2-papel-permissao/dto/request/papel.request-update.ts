import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

// Só nome e descricao, nunca codigo, que é o que as triggers de RBAC leem (DOCUMENTACAO_BD.md [01-B]).
export class PapelRequestUpdate {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50) // bate com papel.nome VARCHAR(50), 01_extensoes_enums_tabelas.sql
  // As telas juntam os papéis de uma conta com vírgula ("admin, pesquisador") e o filtro separa por ela.
  @Matches(/^[^,]+$/, { message: 'O nome do papel não pode ter vírgula.' })
  nome: string;

  // Vazio ou ausente: o papel fica sem descrição.
  @IsOptional()
  @IsString()
  @MaxLength(500) // bate com papel.descricao VARCHAR(500)
  descricao?: string;
}
