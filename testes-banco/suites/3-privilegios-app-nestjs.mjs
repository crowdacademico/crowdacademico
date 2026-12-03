import { fileURLToPath as __url } from 'node:url';
const RAIZ_SQL = __url(new URL('../../arquivos_banco_dados', import.meta.url));
import { PGlite } from '@electric-sql/pglite';
import { EXTENSOES } from '../comum.mjs';
import fs from 'fs';
const P=(process.env.PASTA_SQL||RAIZ_SQL)+'/';
const db=new PGlite({ extensions: EXTENSOES });
for(const f of ['01_extensoes_enums_tabelas.sql','02_indices.sql','03_funcoes_seguranca.sql','04_rls_policies.sql','05_regras_negocio.sql','06_grants.sql','07_seed_dados.sql','08_trigger_signup_usuario.sql']) await db.exec(fs.readFileSync(P+f,'utf8'));
if(process.argv[2]){const t=fs.readFileSync(process.argv[2],'utf8');await db.exec(t);await db.exec(t);console.log('aplicado 2x',process.argv[2])}
const como=(id)=>db.query(`select set_config('app.id_usuario_atual','${id}',true)`);
let ok=0,f=0;
async function caso(n,esp,fn){await db.exec('BEGIN');let r;try{const v=await fn();await db.exec('SET CONSTRAINTS ALL IMMEDIATE');r='OK '+JSON.stringify(v??'')}catch(e){r='ERRO '+(e.code??e.message)}finally{await db.exec('ROLLBACK')}const p=r.startsWith(esp);p?ok++:f++;console.log(p?'✔':'✘',n,'|',r.slice(0,140))}
await caso('app_nestjs (dono 17) chama situação de reenvio','OK',async()=>{await db.exec('SET LOCAL ROLE app_nestjs');await como(17);return (await db.query('select * from public.fn_campanha_situacao_reenvio(6)')).rows[0]});
await caso('app_nestjs (anônimo) chama situação de reenvio','OK',async()=>{await db.exec('SET LOCAL ROLE app_nestjs');return (await db.query('select * from public.fn_campanha_situacao_reenvio(6)')).rows[0]});
await caso('app_nestjs: trigger de congelamento usa fn_status_pos_aprovacao (título de ativa barrado)','ERRO 91007',async()=>{
  await db.exec(`SET LOCAL session_replication_role = replica; UPDATE campanha SET status='ativo', aprovado_em=now()-interval '10 days', data_inicio=now()-interval '5 days', data_fim=now()+interval '20 days' WHERE id_campanha=6; SET LOCAL session_replication_role = origin;`);
  await db.exec('SET LOCAL ROLE app_nestjs');await como(1);await db.exec(`UPDATE campanha SET titulo='x' WHERE id_campanha=6`)});
await caso('app_nestjs: status terminal carimba encerrado_em (moderação)','OK',async()=>{
  await db.exec(`SET LOCAL session_replication_role = replica; UPDATE campanha SET status='ativo', aprovado_em=now()-interval '10 days', data_inicio=now()-interval '5 days', data_fim=now()+interval '20 days', encerrado_em=NULL WHERE id_campanha=10; SET LOCAL session_replication_role = origin;`);
  await db.exec('SET LOCAL ROLE app_nestjs');await como(1);await db.exec(`UPDATE campanha SET status='encerrado_moderacao' WHERE id_campanha=10`);
  await db.exec('RESET ROLE');const r=(await db.query('select encerrado_em is not null e from campanha where id_campanha=10')).rows[0];if(!r.e)throw Object.assign(new Error(),{code:'SEM_ENCERRADO_EM'});return r});
console.log(`${ok} ok, ${f} falha(s)`);process.exit(f?1:0);
