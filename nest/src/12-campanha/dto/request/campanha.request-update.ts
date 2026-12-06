import { PartialType } from '@nestjs/swagger';
import { CampanhaRequestCreate } from './campanha.request-create';

// Sem status, taxa nem aprovação: isso é das rotas de ação. O modelo muda até a aprovação (depois, 91005).
export class CampanhaRequestUpdate extends PartialType(CampanhaRequestCreate) {}
