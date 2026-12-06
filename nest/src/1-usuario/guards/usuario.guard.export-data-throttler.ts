import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';

// Limite da exportação de dados por CONTA, não por IP: protege contra raspar uma conta roubada sem travar quem
// divide IP (escritório, faculdade). getTracker usa req.user.idUsuario, que a guarda global de login já preenche.
@Injectable()
export class UsuarioGuardExportDataThrottler extends ThrottlerGuard {
  // Assinatura herdada de ThrottlerGuard exige Promise<string>; aqui não há
  // nada pra aguardar (AuthGuardRequireAuth já populou req.user antes deste
  // guard rodar).
  // eslint-disable-next-line @typescript-eslint/require-await
  protected async getTracker(req: Request): Promise<string> {
    return String(req.user!.idUsuario);
  }
}
