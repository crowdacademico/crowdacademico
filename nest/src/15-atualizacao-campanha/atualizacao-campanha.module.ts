import { Module } from '@nestjs/common';
import { AtualizacaoCampanhaControllerCreate } from './controllers/atualizacao-campanha.controller.create';
import { AtualizacaoCampanhaControllerFindAll } from './controllers/atualizacao-campanha.controller.findall';
import { AtualizacaoCampanhaControllerFindAllModeration } from './controllers/atualizacao-campanha.controller.findall-moderation';
import { AtualizacaoCampanhaControllerRemove } from './controllers/atualizacao-campanha.controller.remove';
import { AtualizacaoCampanhaControllerUpdate } from './controllers/atualizacao-campanha.controller.update';
import { AnexoAtualizacaoServiceFindAll } from './service/anexo-atualizacao.service.findall';
import { AtualizacaoCampanhaServiceCreate } from './service/atualizacao-campanha.service.create';
import { AtualizacaoCampanhaServiceFindAll } from './service/atualizacao-campanha.service.findall';
import { AtualizacaoCampanhaServiceFindAllModeration } from './service/atualizacao-campanha.service.findall-moderation';
import { AtualizacaoCampanhaServiceRemove } from './service/atualizacao-campanha.service.remove';
import { AtualizacaoCampanhaServiceUpdate } from './service/atualizacao-campanha.service.update';

// Um só @Module para a atualização e os seus anexos (as tabelas link_atualizacao e arquivo_atualizacao). Os anexos
// não têm rota própria: são gravados junto com a atualização, na mesma transação (service.create), e lidos pelo
// AnexoAtualizacaoServiceFindAll.
@Module({
  controllers: [
    AtualizacaoCampanhaControllerCreate,
    AtualizacaoCampanhaControllerFindAllModeration,
    AtualizacaoCampanhaControllerFindAll,
    AtualizacaoCampanhaControllerUpdate,
    AtualizacaoCampanhaControllerRemove,
  ],
  providers: [
    AnexoAtualizacaoServiceFindAll,
    AtualizacaoCampanhaServiceCreate,
    AtualizacaoCampanhaServiceFindAll,
    AtualizacaoCampanhaServiceFindAllModeration,
    AtualizacaoCampanhaServiceUpdate,
    AtualizacaoCampanhaServiceRemove,
  ],
})
export class AtualizacaoCampanhaModule {}
