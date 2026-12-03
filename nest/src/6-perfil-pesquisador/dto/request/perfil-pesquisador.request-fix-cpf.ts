import { IsString } from 'class-validator';
import { IsCpf } from '../../../commons/seguranca/cpf-valido.decorator';

// Correção de CPF é ação de suporte (RF-017), pela função corrigir_cpf_pesquisador() (DOCUMENTACAO_BD.md
// [03-P-1]), com permissão própria. @IsCpf só confere o dígito verificador.
export class PerfilPesquisadorRequestFixCpf {
  @IsString()
  @IsCpf()
  cpf: string;
}
