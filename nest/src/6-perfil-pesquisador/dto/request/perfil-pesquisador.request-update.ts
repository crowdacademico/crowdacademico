import { PickType } from '@nestjs/swagger';
import { PerfilPesquisadorRequestCreate } from './perfil-pesquisador.request-create';

// Sem cpf: o CPF não está no GRANT UPDATE e só muda por corrigir_cpf_pesquisador() (RF-017). As regras dos campos
// são as do criar (PickType).
export class PerfilPesquisadorRequestUpdate extends PickType(
  PerfilPesquisadorRequestCreate,
  ['tipoVinculo', 'vinculoInstitucional', 'tituloAcademico'] as const,
) {}
