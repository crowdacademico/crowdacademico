import { Module } from '@nestjs/common';
import { TermoUsoControllerUpdate } from './controllers/termo-uso.controller.update';
import { TermoUsoControllerActivate } from './controllers/termo-uso.controller.activate';
import { TermoUsoControllerFindActive } from './controllers/termo-uso.controller.find-active';
import { TermoUsoControllerFindOne } from './controllers/termo-uso.controller.findone';
import { TermoUsoControllerCreate } from './controllers/termo-uso.controller.create';
import { TermoUsoControllerRemove } from './controllers/termo-uso.controller.remove';
import { TermoUsoControllerFindAll } from './controllers/termo-uso.controller.findall';
import { TermoUsoControllerAccept } from './controllers/termo-uso.controller.accept';
import { TermoUsoControllerFindPending } from './controllers/termo-uso.controller.find-pending';
import { TermoUsoServiceUpdate } from './service/termo-uso.service.update';
import { TermoUsoServiceActivate } from './service/termo-uso.service.activate';
import { TermoUsoServiceFindActive } from './service/termo-uso.service.find-active';
import { TermoUsoServiceFindOne } from './service/termo-uso.service.findone';
import { TermoUsoServiceCreate } from './service/termo-uso.service.create';
import { TermoUsoServiceRemove } from './service/termo-uso.service.remove';
import { TermoUsoServiceFindAll } from './service/termo-uso.service.findall';
import { TermoUsoServiceAccept } from './service/termo-uso.service.accept';
import { TermoUsoServiceFindPending } from './service/termo-uso.service.find-pending';

// FindActive é exportado para o cadastro (3-auth) resolver o termo ativo no servidor, nunca pelo cliente
// (registrar_aceite_termo, DOCUMENTACAO_BD.md [03-D-1]). Criar não ativa; Alterar só antes do primeiro aceite;
// Excluir só rascunho; Ativar promove ou reverte uma versão; Aceitar é o RF-015.
@Module({
  controllers: [
    // FindActive e FindPending antes de FindOne: as rotas resolvem por ordem (termo-uso.controller.findone.ts).
    TermoUsoControllerUpdate,
    TermoUsoControllerActivate,
    TermoUsoControllerFindActive,
    TermoUsoControllerFindPending,
    TermoUsoControllerFindOne,
    TermoUsoControllerCreate,
    TermoUsoControllerRemove,
    TermoUsoControllerFindAll,
    TermoUsoControllerAccept,
  ],
  providers: [
    TermoUsoServiceUpdate,
    TermoUsoServiceActivate,
    TermoUsoServiceFindActive,
    TermoUsoServiceFindOne,
    TermoUsoServiceCreate,
    TermoUsoServiceRemove,
    TermoUsoServiceFindAll,
    TermoUsoServiceAccept,
    TermoUsoServiceFindPending,
  ],
  exports: [TermoUsoServiceFindActive, TermoUsoServiceFindPending],
})
export class TermoUsoModule {}
