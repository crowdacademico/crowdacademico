import { sql, type Kysely } from 'kysely';
import {
  decifrarCpf,
  mascararCpf,
} from '../../commons/seguranca/cpf-cifra.util';
import type { DB } from '../../commons/database/db.types';

// Quanto do CPF a conta logada vê (o CPF inteiro nunca sai para quem não pode): completo com
// perfil_pesquisador_visualizar_sensivel (e o próprio pesquisador, conferido pelo chamador); mascarado
// ("***.456.789-**") com usuario_visualizar_atendimento ou _sensivel; oculto (null) para o resto.
export type NivelAcessoCpf = 'completo' | 'mascarado' | 'oculto';

export async function nivelAcessoCpf(db: Kysely<DB>): Promise<NivelAcessoCpf> {
  const resultado = await sql<{ completo: boolean; mascarado: boolean }>`
    SELECT public.tem_permissao('perfil_pesquisador_visualizar_sensivel') AS completo,
           public.tem_permissao('usuario_visualizar_atendimento')
             OR public.tem_permissao('usuario_visualizar_sensivel') AS mascarado
  `.execute(db);
  // Um SELECT sem FROM devolve sempre uma linha.
  const [linha] = resultado.rows;
  if (linha.completo) return 'completo';
  if (linha.mascarado) return 'mascarado';
  return 'oculto';
}

// O CPF da resposta conforme o nível; o dono sempre vê o próprio inteiro.
export function cpfParaResposta(
  nivel: NivelAcessoCpf,
  ehDono: boolean,
  cpfCriptografado: string,
): string | null {
  if (ehDono || nivel === 'completo') return decifrarCpf(cpfCriptografado);
  if (nivel === 'mascarado') return mascararCpf(decifrarCpf(cpfCriptografado));
  return null;
}
