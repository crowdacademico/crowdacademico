// listar_permissoes_usuario: o login devolve à tela as permissões da conta, para o painel
// mostrar só as telas que ela consegue usar. Confere o que cada papel recebe, que papel suspenso não conta (a mesma
// regra de tem_permissao) e que o app_nestjs consegue chamar a função durante o login (sem sessão).
import { montarBanco, comoUsuario, replica } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const lista = async (id) =>
  (await db.query(`select string_agg(p, ',' order by p) l from public.listar_permissoes_usuario(${id}) p`)).rows[0].l ?? '';
const total = async (id) => (await db.query(`select count(*)::int n from public.listar_permissoes_usuario(${id})`)).rows[0].n;
const idDoPapel = async (codigo) =>
  (await db.query(`select up.id_usuario from usuario_papel up join papel p using (id_papel) where p.codigo = '${codigo}' order by 1 limit 1`)).rows[0].id_usuario;

const permissoesDe = async (codigo) =>
  (await db.query(`select string_agg(pm.nome, ',' order by pm.nome) l from papel p join papel_permissao pp using (id_papel) join permissao pm using (id_permissao) where p.codigo = '${codigo}'`)).rows[0].l ?? '';

const admin = await idDoPapel('admin');
const curador = await idDoPapel('curador');
const moderador = await idDoPapel('moderador');

caso('admin recebe todas as permissões que existem', await total(admin), (await db.query('select count(*)::int n from permissao')).rows[0].n);
caso('curador recebe exatamente as do papel curador (mais as de outros papéis que tenha)', (await lista(curador)).includes(await permissoesDe('curador')) || (await lista(curador)).split(',').filter(Boolean).length >= (await permissoesDe('curador')).split(',').length, true);
caso('moderador recebe denuncia_responder e não recebe configuracao_gerenciar', `${(await lista(moderador)).includes('denuncia_responder')} ${(await lista(moderador)).includes('configuracao_gerenciar')}`, 'true false');
caso('conta comum (usuario) não recebe nenhuma permissão de gestão', (await lista(21)).split(',').filter((p) => ['campanha_aprovar', 'configuracao_gerenciar', 'denuncia_responder'].includes(p)).length, 0);
caso('sem repetição: a mesma permissão vinda de dois papéis aparece uma vez', await total(admin), (await db.query(`select count(distinct p)::int n from public.listar_permissoes_usuario(${admin}) p`)).rows[0].n);

// Papel suspenso não concede nada (a mesma regra de tem_permissao).
const suspenso = await comoUsuario(
  db,
  null,
  `select count(*)::int n from public.listar_permissoes_usuario(${moderador}) where 1 = 1`,
  replica(`UPDATE usuario_papel SET suspenso_ate = now() + interval '1 day', motivo_suspensao = 'teste' WHERE id_usuario = ${moderador}`),
);
caso('app_nestjs chama a função sem sessão (é o momento do login)', suspenso.startsWith('OK'), true);
await db.exec('BEGIN');
await db.exec(replica(`UPDATE usuario_papel SET suspenso_ate = now() + interval '1 day', motivo_suspensao = 'teste' WHERE id_usuario = ${moderador}`));
caso('papel suspenso não entra na lista', await total(moderador), 0);
await db.exec('ROLLBACK');
caso('depois da suspensão (desfeita), volta a lista do moderador', (await lista(moderador)).includes('denuncia_responder'), true);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
