import { Module } from '@nestjs/common';
import { AtualizacaoCampanhaControllerCreate } from './controllers/atualizacao-campanha.controller.create';
import { AtualizacaoCampanhaControllerFindAll } from './controllers/atualizacao-campanha.controller.findall';
import { AtualizacaoCampanhaControllerFindAllModeracao } from './controllers/atualizacao-campanha.controller.findall-moderacao';
import { AtualizacaoCampanhaControllerRemove } from './controllers/atualizacao-campanha.controller.remove';
import { AtualizacaoCampanhaControllerUpdate } from './controllers/atualizacao-campanha.controller.update';
import { AnexoAtualizacaoService } from './service/anexo-atualizacao.service';
import { AtualizacaoCampanhaServiceCreate } from './service/atualizacao-campanha.service.create';
import { AtualizacaoCampanhaServiceFindAll } from './service/atualizacao-campanha.service.findall';
import { AtualizacaoCampanhaServiceFindAllModeracao } from './service/atualizacao-campanha.service.findall-moderacao';
import { AtualizacaoCampanhaServiceRemove } from './service/atualizacao-campanha.service.remove';
import { AtualizacaoCampanhaServiceUpdate } from './service/atualizacao-campanha.service.update';

// Um só @Module para a atualização e os seus anexos (as tabelas link_atualizacao e arquivo_atualizacao). Os anexos
// não têm rota própria: são gravados junto com a atualização, na mesma transação (service.create), e lidos pelo
// AnexoAtualizacaoService.
@Module({
  controllers: [
    AtualizacaoCampanhaControllerCreate,
    AtualizacaoCampanhaControllerFindAllModeracao,
    AtualizacaoCampanhaControllerFindAll,
    AtualizacaoCampanhaControllerUpdate,
    AtualizacaoCampanhaControllerRemove,
  ],
  providers: [
    AnexoAtualizacaoService,
    AtualizacaoCampanhaServiceCreate,
    AtualizacaoCampanhaServiceFindAll,
    AtualizacaoCampanhaServiceFindAllModeracao,
    AtualizacaoCampanhaServiceUpdate,
    AtualizacaoCampanhaServiceRemove,
  ],
})
export class AtualizacaoCampanhaModule {}
