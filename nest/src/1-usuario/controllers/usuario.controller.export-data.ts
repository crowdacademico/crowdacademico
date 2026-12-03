import { Controller, Get, Header, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { UsuarioGuardExportDataThrottler } from '../guards/usuario.guard.export-data-throttler';
import { UsuarioServiceExportData } from '../service/usuario.service.export-data';
import { UsuarioAtual } from '../../commons/auth/usuario-atual.decorator';
import type { UsuarioAutenticado } from '../../commons/auth/usuario-autenticado.interface';

// Exportação de dados (LGPD art. 18, RF-017). Sem :id de propósito: o ator é sempre quem está logado, para ninguém
// trocar o número e baixar a conta de outra pessoa.
@Controller('usuario')
export class UsuarioControllerExportData {
  constructor(private readonly service: UsuarioServiceExportData) {}

  // 1 exportação por hora, por CONTA (usuario.guard.export-data-throttler.ts).
  @UseGuards(UsuarioGuardExportDataThrottler)
  @Throttle({ default: { limit: 1, ttl: 3_600_000 } })
  // Nunca cacheável, em lugar nenhum do caminho (proxy, CDN, navegador) -
  // é o tipo de conteúdo que não pode ficar guardado em nenhum intermediário.
  @Header('Cache-Control', 'no-store')
  @Get('eu/exportar-dados')
  exportar(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.service.executar(usuario.idUsuario);
  }
}
