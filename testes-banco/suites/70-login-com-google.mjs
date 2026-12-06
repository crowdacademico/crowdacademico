// Login com Google: entrar_com_google() decide a conta a partir do que o ID token diz (o Nest já conferiu
// o token). Confere os 4 caminhos (sub conhecido, e-mail existente, e-mail ligado a outro Google, e-mail novo), a conta
// sem e-mail confirmado (a senha antiga cai), a conta excluída, o CHECK de "toda conta ativa tem como entrar" e que só
// a função escreve google_sub. Tudo como app_nestjs, sem sessão (o login roda antes de existir uma).
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
async function caso(nome, esperado, fn) {
  await db.exec('BEGIN');
  let r;
  try {
    await db.exec('SET LOCAL ROLE app_nestjs');
    const v = await fn();
    r = 'OK ' + JSON.stringify(v ?? '');
  } catch (e) {
    r = 'ERRO ' + (e.code ?? e.message);
  } finally {
    await db.exec('ROLLBACK');
  }
  const passou = r.startsWith(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', r.slice(0, 180));
}
const q = async (s, p) => (await db.query(s, p)).rows;
const erro = (code) => Object.assign(new Error(), { code });
const entrar = async (sub, email, nome = 'Pessoa Google') =>
  (await q('select public.entrar_com_google($1, $2, $3) id', [sub, email, nome]))[0].id;
// Leitura como postgres (o app_nestjs não lê google_sub nem usuario_papel de outra conta).
const comoDono = async (fn) => {
  await db.exec('RESET ROLE');
  try {
    return await fn();
  } finally {
    await db.exec('SET LOCAL ROLE app_nestjs');
  }
};
const conta = (id) =>
  comoDono(async () => (await q(`select nome, email, senha_hash, email_verificado, google_sub, deletado from usuario where id_usuario = ${id}`))[0]);

// Uma conta do seed com e-mail confirmado e uma sem (criada aqui, como o cadastro faz).
const verificada = (await q(`select id_usuario, email, senha_hash from usuario where email_verificado and not deletado and email = 'fernanda.souza@gmail.com'`))[0];
if (!verificada) throw new Error('seed sem fernanda.souza@gmail.com verificada');

await caso('e-mail novo: cria a conta confirmada, sem senha, com o papel padrão e o Termo de Uso pendente', 'OK', async () => {
  const id = await entrar('sub-novo-1', 'Nova.Pessoa@Gmail.com ', 'Nova Pessoa');
  const c = await conta(id);
  const papel = await comoDono(async () => (await q(`select string_agg(p.codigo, ',') l from usuario_papel up join papel p using (id_papel) where up.id_usuario = ${id}`))[0].l);
  const termo = (await q(`select public.fn_termo_uso_pendente(${id}) t`))[0].t;
  if (c.email !== 'nova.pessoa@gmail.com' || c.senha_hash !== null || !c.email_verificado || c.google_sub !== 'sub-novo-1' || c.nome !== 'Nova Pessoa' || papel !== 'usuario' || termo === null)
    throw erro('CRIOU_' + JSON.stringify({ c, papel, termo }));
  return { id, papel };
});

await caso('mesmo sub de novo: entra na mesma conta, sem criar outra', 'OK', async () => {
  const a = await entrar('sub-novo-2', 'repetida@gmail.com');
  const b = await entrar('sub-novo-2', 'repetida@gmail.com');
  const n = await comoDono(async () => (await q(`select count(*)::int n from usuario where email = 'repetida@gmail.com'`))[0].n);
  if (a !== b || n !== 1) throw erro(`DUPLICOU_${a}_${b}_${n}`);
});

await caso('sub conhecido com o e-mail do Google trocado: entra pela conta do sub', 'OK', async () => {
  const a = await entrar('sub-novo-3', 'antigo@gmail.com');
  const b = await entrar('sub-novo-3', 'novo-endereco@gmail.com');
  if (a !== b) throw erro(`OUTRA_CONTA_${a}_${b}`);
});

await caso('e-mail já cadastrado e confirmado: grava o vínculo e a senha não muda', 'OK', async () => {
  const id = await entrar('sub-fernanda', 'FERNANDA.SOUZA@gmail.com');
  const c = await conta(id);
  if (id !== verificada.id_usuario || c.google_sub !== 'sub-fernanda' || c.senha_hash !== verificada.senha_hash) throw erro('VINCULO_' + JSON.stringify(c));
});

await caso('e-mail cadastrado e NUNCA confirmado: confirma, apaga a senha antiga e derruba as sessões', 'OK', async () => {
  const [{ id_usuario: id }] = await q(`insert into usuario (nome, email, senha_hash) values ('Quem cadastrou', 'sem-confirmar@gmail.com', 'hash-de-quem-cadastrou') returning id_usuario`);
  await comoDono(() => q(`insert into sessao (id_usuario, refresh_token_hash, expira_em, origem) values (${id}, 'x', now() + interval '1 day', 'login')`));
  const r = await entrar('sub-dono-de-verdade', 'sem-confirmar@gmail.com');
  const c = await conta(id);
  const abertas = await comoDono(async () => (await q(`select count(*)::int n from sessao where id_usuario = ${id} and revogado_em is null`))[0].n);
  if (r !== id || c.senha_hash !== null || !c.email_verificado || c.google_sub !== 'sub-dono-de-verdade' || abertas !== 0) throw erro('PRE_SEQUESTRO_' + JSON.stringify({ c, abertas }));
});

await caso('e-mail ligado a OUTRA conta Google: recusa (91062)', 'ERRO 91062', async () => {
  await entrar('sub-primeiro', 'dois-googles@gmail.com');
  await entrar('sub-segundo', 'dois-googles@gmail.com');
});

await caso('conta excluída: devolve NULL (o login responde como e-mail sem conta)', 'OK', async () => {
  const id = await entrar('sub-excluida', 'excluida@gmail.com');
  await comoDono(() => q(`update usuario set deletado = true where id_usuario = ${id}`));
  const porEmail = await entrar('sub-outro', 'excluida@gmail.com');
  if (porEmail !== null) throw erro('ENTROU_EXCLUIDA_' + porEmail);
});

// RF-016 do TCC final (carência): na solicitação, o vínculo com o Google FICA, para a pessoa poder
// reativar a conta entrando pelo Google durante a carência; ele sai no fim do prazo (finalizar_exclusoes_vencidas, 03).
// Entrar de novo não cria outra conta: a função devolve vazio, e o Nest oferece a reativação.
await caso('excluir a própria conta: o vínculo com o Google fica durante a carência e entrar de novo não cria outra conta', 'OK', async () => {
  const id = await entrar('sub-vai-excluir', 'vai-excluir@gmail.com');
  await q(`select set_config('app.id_usuario_atual', '${id}', true)`);
  await q(`select public.excluir_conta_usuario(${id})`);
  const c = await conta(id);
  if (!c.deletado || c.google_sub !== 'sub-vai-excluir') throw erro('VINCULO_' + JSON.stringify(c));
  const de_novo = await entrar('sub-vai-excluir', 'vai-excluir@gmail.com');
  if (de_novo !== null) throw erro('VOLTOU_' + de_novo);
});

await caso('sub ou e-mail vazio: recusa (90042)', 'ERRO 90042', async () => {
  await entrar('  ', 'alguem@gmail.com');
});

await caso('conta ativa sem senha e sem Google: o banco recusa (CHECK)', 'ERRO 23514', async () => {
  await q(`insert into usuario (nome, email, senha_hash) values ('Sem jeito de entrar', 'sem-jeito@gmail.com', NULL)`);
});

await caso('a conta só do Google cria senha pela recuperação (senha_hash é editável)', 'OK', async () => {
  const id = await entrar('sub-cria-senha', 'cria-senha@gmail.com');
  await comoDono(() => q(`insert into recuperacao_senha (id_usuario, token_hash, expira_em) values (${id}, 'tok-google', now() + interval '1 hour')`));
  const r = (await q(`select public.redefinir_senha_por_token('tok-google', 'hash-novo') r`))[0].r;
  const c = await conta(id);
  if (!r || c.senha_hash !== 'hash-novo' || c.google_sub !== 'sub-cria-senha') throw erro('SENHA_' + JSON.stringify({ r, c }));
});

await caso('o app_nestjs não escreve google_sub direto (só pela função)', 'ERRO 42501', async () => {
  await q(`update usuario set google_sub = 'forjado' where id_usuario = ${verificada.id_usuario}`);
});

await caso('o app_nestjs não lê google_sub (o Nest não precisa)', 'ERRO 42501', async () => {
  await q(`select google_sub from usuario limit 1`);
});

await caso('PUBLIC não executa a função; o app_nestjs executa', 'OK', async () => {
  const r = await comoDono(async () => (await q(`select has_function_privilege('public', 'public.entrar_com_google(text,text,text)', 'EXECUTE') p, has_function_privilege('app_nestjs', 'public.entrar_com_google(text,text,text)', 'EXECUTE') a`))[0]);
  if (r.p || !r.a) throw erro('GRANT_' + JSON.stringify(r));
});

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
