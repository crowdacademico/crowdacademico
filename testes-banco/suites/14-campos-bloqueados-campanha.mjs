// fn_campanha_campos_bloqueados / fn_campanha_erro_congelamento e a trigger de congelamento (DOCUMENTACAO_BD.md [05-K-2-D]).
import { fileURLToPath as __url } from 'node:url';
const RAIZ_SQL = __url(new URL('../../arquivos_banco_dados', import.meta.url));
import { PGlite } from '@electric-sql/pglite';
import { EXTENSOES } from '../comum.mjs';
import fs from 'fs';
const P = (process.env.PASTA_SQL || RAIZ_SQL) + '/';
const db = new PGlite({ extensions: EXTENSOES });
for (const f of ['01_extensoes_enums_tabelas', '02_indices', '03_funcoes_seguranca', '04_rls_policies', '05_regras_negocio', '06_grants', '07_seed_dados', '08_trigger_signup_usuario']) await db.exec(fs.readFileSync(P + f + '.sql', 'utf8'));
let ok = 0, falhou = 0;
async function caso(nome, esperado, fn) {
  await db.exec('BEGIN'); let r;
  try { const v = await fn(); await db.exec('SET CONSTRAINTS ALL IMMEDIATE'); r = 'OK ' + JSON.stringify(v ?? ''); } catch (e) { r = 'ERRO ' + (e.code ?? e.message); }
  finally { await db.exec('ROLLBACK'); }
  const passou = r.startsWith(esperado); passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', r.slice(0, 190));
}
const q = async (s) => (await db.query(s)).rows;
const falha = (c) => { throw Object.assign(new Error(), { code: c }); };
const C = 10;
// Sem os marcos do seed: os casos mexem nas datas da campanha, e um marco antes do novo início barraria primeiro (90008).
await db.exec(`SET session_replication_role = replica; DELETE FROM marco_cronograma WHERE id_campanha = ${C}; SET session_replication_role = origin;`);
const estado = (sets) => db.exec(`SET LOCAL session_replication_role = replica; UPDATE campanha SET ${sets} WHERE id_campanha = ${C}; SET LOCAL session_replication_role = origin;`);
const comoAdmin = async () => { await db.exec('SET LOCAL ROLE app_nestjs'); await db.query(`select set_config('app.id_usuario_atual','1',true)`); };
const lista = async () => (await q(`SELECT public.fn_campanha_campos_bloqueados(c) AS l FROM campanha c WHERE id_campanha = ${C}`))[0].l;
const ATIVA = `status = 'ativo', aprovado_em = now() - interval '10 days', data_inicio = now() - interval '5 days', data_fim = now() + interval '20 days'`;
const EM_BREVE = `status = 'ativo', aprovado_em = now() - interval '1 day', data_inicio = now() + interval '5 days', data_fim = now() + interval '35 days'`;
const esgotar = () => db.exec(`SET LOCAL session_replication_role = replica;
  INSERT INTO historico_rejeicao (id_campanha, id_usuario_dono, titulo_campanha, id_admin, justificativa)
  SELECT ${C}, id_usuario, 't', 1, 'j' || g FROM campanha, generate_series(1, 4) g WHERE id_campanha = ${C};
  SET LOCAL session_replication_role = origin;`);
const igual = (a, b, c) => { if (JSON.stringify(a) !== JSON.stringify(b)) falha(c + '_' + JSON.stringify(a)); return a; };

const POS = ['meta_financeira', 'modelo', 'taxa_plataforma', 'titulo', 'descricao', 'video_apresentacao_url', 'id_area_conhecimento'];
await caso('status rascunho: nenhum campo bloqueado', 'OK', async () => { await estado(`status = 'rascunho'`); return igual(await lista(), [], 'LISTA'); });
// Enviada para aprovação, o conteúdo trava enquanto a curadoria analisa (a taxa não: é a aprovação que carimba).
await caso('status aguardando_aprovacao: os 9 campos de conteúdo', 'OK', async () => {
  await estado(`status = 'aguardando_aprovacao'`);
  return igual(await lista(), ['titulo', 'descricao', 'meta_financeira', 'modelo', 'data_inicio', 'data_fim', 'id_area_conhecimento', 'video_apresentacao_url', 'id_imagem_capa'], 'LISTA');
});
await caso('rejeitada com reenvios sobrando: nenhum campo bloqueado', 'OK', async () => {
  await estado(`status = 'rejeitado'`); return igual(await lista(), [], 'LISTA');
});
// A imagem de capa está na lista: esgotada a rejeição, ela trava como o resto do conteúdo.
await caso('rejeitada que esgotou os reenvios: os 9 campos de conteúdo', 'OK', async () => {
  await estado(`status = 'rejeitado'`); await esgotar();
  return igual(await lista(), ['titulo', 'descricao', 'meta_financeira', 'modelo', 'data_inicio', 'data_fim', 'id_area_conhecimento', 'video_apresentacao_url', 'id_imagem_capa'], 'LISTA');
});
await caso('ativa que já começou: 7 campos mais as duas datas, na ordem da trigger', 'OK', async () => {
  await estado(ATIVA); return igual(await lista(), [...POS, 'data_fim', 'data_inicio'], 'LISTA');
});
await caso('ativa "Em breve" (início no futuro): as datas continuam livres', 'OK', async () => {
  await estado(EM_BREVE); return igual(await lista(), POS, 'LISTA');
});
for (const st of ['sucesso', 'nao_atingido', 'encerrado', 'encerrado_moderacao']) {
  await caso(`status ${st}: lista de campanha aprovada`, 'OK', async () => {
    await estado(`status = '${st}', aprovado_em = now() - interval '30 days', data_inicio = now() - interval '25 days', data_fim = now() - interval '2 days'`);
    return igual(await lista(), [...POS, 'data_fim', 'data_inicio'], 'LISTA');
  });
}

// comportamento da trigger (mesmos códigos de antes)
const MUDANCAS = [['titulo', "titulo = 'outro'", '91007'], ['descricao', "descricao = 'outra'", '91008'], ['meta_financeira', 'meta_financeira = meta_financeira + 1', '91004'],
  ['id_area_conhecimento', 'id_area_conhecimento = (SELECT a.id_area_conhecimento FROM area_conhecimento a WHERE a.id_pai IS NOT NULL AND a.id_area_conhecimento <> (SELECT id_area_conhecimento FROM campanha WHERE id_campanha = 10) LIMIT 1)', '91024'],
  ['video_apresentacao_url', "video_apresentacao_url = 'https://exemplo.com/v'", '91023'], ['data_fim', "data_fim = data_fim + interval '1 day'", '91009'], ['data_inicio', "data_inicio = data_inicio - interval '1 day'", '91010']];
for (const [campo, set, cod] of MUDANCAS) {
  await caso(`ativa que começou: mudar ${campo} continua dando ${cod}`, 'ERRO ' + cod, async () => {
    await estado(ATIVA); await comoAdmin(); await db.exec(`UPDATE campanha SET ${set} WHERE id_campanha = ${C}`);
  });
}
await caso('ativa: mudar modelo continua dando 91005 (escrita direta, como no SQL Editor)', 'ERRO 91005', async () => {
  await estado(ATIVA);
  await db.exec(`UPDATE campanha SET modelo = (CASE WHEN modelo = 'all-or-nothing' THEN 'flexivel' ELSE 'all-or-nothing' END)::modelo_campanha WHERE id_campanha = ${C}`);
});
await caso('ativa: mudar taxa_plataforma continua dando 91006 (escrita direta, como no SQL Editor)', 'ERRO 91006', async () => {
  await estado(ATIVA); await db.exec(`UPDATE campanha SET taxa_plataforma = COALESCE(taxa_plataforma, 0) + 1 WHERE id_campanha = ${C}`);
});
await caso('mudar dois campos de uma vez: aparece o erro do primeiro da ordem (meta 91004, antes de título)', 'ERRO 91004', async () => {
  await estado(ATIVA); await comoAdmin(); await db.exec(`UPDATE campanha SET titulo = 'x', meta_financeira = meta_financeira + 1 WHERE id_campanha = ${C}`);
});
await caso('"Em breve": reagendar datas é permitido', 'OK', async () => {
  await estado(EM_BREVE); await comoAdmin(); await db.exec(`UPDATE campanha SET data_fim = data_fim + interval '2 days' WHERE id_campanha = ${C}`);
});
await caso('rejeitada esgotada: mudar o título dá 91027 para qualquer perfil (admin)', 'ERRO 91027', async () => {
  await estado(`status = 'rejeitado'`); await esgotar(); await comoAdmin(); await db.exec(`UPDATE campanha SET titulo = 'novo' WHERE id_campanha = ${C}`);
});
await caso('taxa_plataforma nula que não muda não trava outra coluna (NULL tratado como antes)', 'OK', async () => {
  await estado(`${ATIVA}, taxa_plataforma = NULL`);
  await db.exec(`UPDATE campanha SET encerrado_em = NULL WHERE id_campanha = ${C}`);
});
await caso('app_nestjs executa as duas funções (grant)', 'OK', async () => {
  await estado(ATIVA); await comoAdmin();
  const l = await lista();
  const e = (await q(`SELECT * FROM public.fn_campanha_erro_congelamento('titulo', FALSE)`))[0];
  if (e.errcode !== '91007' || !l.includes('titulo')) falha('FUNCOES');
  return e.errcode;
});

console.log(`${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
