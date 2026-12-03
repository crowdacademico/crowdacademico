// As funções de moderação do 03 (suspender, desbloquear, excluir conta, criar para outro...) recusam com código
// próprio, não com o P0001 genérico: sem permissão = 92xxx (o Nest responde 403), dado inválido = 90xxx (400).
// Quem não tem permissão é o Pesquisador Sistema (id 7); o admin (id 1) tem todas.
import { montarBanco, comoUsuario } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
function caso(nome, obtido, esperado) {
  const passou = obtido === esperado;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
}

const SEM_PERMISSAO = 7;
const ADMIN = 1;
const amanha = "now() + interval '1 day'";

caso('desbloquear login sem permissão', await comoUsuario(db, SEM_PERMISSAO, 'SELECT public.liberar_bloqueio_login(2)'), 'ERRO 92012');
caso('excluir conta de outro sem permissão', await comoUsuario(db, SEM_PERMISSAO, 'SELECT public.excluir_conta_usuario(2)'), 'ERRO 92013');
caso('suspender pesquisador sem permissão', await comoUsuario(db, SEM_PERMISSAO, `SELECT public.suspender_pesquisador(3, ${amanha}, 'x')`), 'ERRO 92014');
caso('suspender pesquisador sem motivo', await comoUsuario(db, ADMIN, `SELECT public.suspender_pesquisador(3, ${amanha}, '  ')`), 'ERRO 90020');
caso('reativar pesquisador sem permissão', await comoUsuario(db, SEM_PERMISSAO, 'SELECT public.reativar_pesquisador(3)'), 'ERRO 92015');
caso('forçar exclusão de campanha sem permissão', await comoUsuario(db, SEM_PERMISSAO, 'SELECT public.forcar_exclusao_campanha(1)'), 'ERRO 92019');
caso('suspender usuário sem permissão', await comoUsuario(db, SEM_PERMISSAO, `SELECT public.suspender_usuario(2, ${amanha}, 'x')`), 'ERRO 92020');
caso('suspender usuário sem motivo', await comoUsuario(db, ADMIN, `SELECT public.suspender_usuario(2, ${amanha}, '')`), 'ERRO 90020');
caso('revogar suspensão de usuário sem permissão', await comoUsuario(db, SEM_PERMISSAO, 'SELECT public.revogar_suspensao_usuario(2)'), 'ERRO 92021');
const valido = await comoUsuario(db, ADMIN, `SELECT public.suspender_usuario(2, ${amanha}, 'teste')`);
caso('suspender usuário com motivo, como admin, passa', valido.startsWith('OK') ? 'OK' : valido, 'OK');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
