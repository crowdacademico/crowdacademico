import { Module } from '@nestjs/common';
import { TermoUsoModule } from '../5-termo-uso/termo-uso.module';
import { PagamentoModule } from '../23-pagamento/pagamento.module';
import { EmailModule } from '../4-mail/email.module';
import { ContaRecebimentoModule } from '../24-conta-recebimento/conta-recebimento.module';
import { CampanhaServiceFindOne } from '../12-campanha/service/campanha.service.findone';
import { PerfilPesquisadorServiceFindOne } from '../6-perfil-pesquisador/service/perfil-pesquisador.service.findone';
import { CampanhaControllerCreateForOther } from './controllers/campanha.controller.create-for-other';
import { CampanhaControllerForceRemove } from './controllers/campanha.controller.force-remove';
import { PagamentoControllerBancada } from './controllers/pagamento.controller.bancada';
import { EmailControllerCaixa } from './controllers/email.controller.caixa';
import { PerfilPesquisadorControllerCreateForOther } from './controllers/perfil-pesquisador.controller.create-for-other';
import { CampanhaServiceCreateForOther } from './service/campanha.service.create-for-other';
import { CampanhaServiceForceRemove } from './service/campanha.service.force-remove';
import { PagamentoServiceBancada } from './service/pagamento.service.bancada';
import { EmailServiceCaixa } from './service/email.service.caixa';
import { PerfilPesquisadorServiceCreateForOther } from './service/perfil-pesquisador.service.create-for-other';

// Ferramentas do Campo de Testes (criar em nome de outra conta, forçar exclusão, bancada de pagamento, caixa de
// e-mails). Usa o sistema, que nunca importa daqui. Só carregado fora de produção (app.module.ts).
@Module({
  imports: [
    TermoUsoModule,
    PagamentoModule,
    ContaRecebimentoModule,
    EmailModule,
  ],
  controllers: [
    CampanhaControllerCreateForOther,
    CampanhaControllerForceRemove,
    PerfilPesquisadorControllerCreateForOther,
    PagamentoControllerBancada,
    EmailControllerCaixa,
  ],
  providers: [
    CampanhaServiceCreateForOther,
    CampanhaServiceForceRemove,
    PerfilPesquisadorServiceCreateForOther,
    PagamentoServiceBancada,
    EmailServiceCaixa,
    CampanhaServiceFindOne,
    PerfilPesquisadorServiceFindOne,
  ],
})
export class CampoTestesModule {}
