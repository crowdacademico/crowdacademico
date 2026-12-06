import { fileURLToPath as __url } from 'node:url';
const RAIZ_SQL = __url(new URL('../../arquivos_banco_dados', import.meta.url));
import { PGlite } from '@electric-sql/pglite';
import { EXTENSOES } from '../comum.mjs';
import fs from 'fs';
const P=(process.env.PASTA_SQL||RAIZ_SQL)+'/';
const db=new PGlite({ extensions: EXTENSOES });
for(const f of ['01_extensoes_enums_tabelas.sql','02_indices.sql','03_funcoes_seguranca.sql','04_rls_policies.sql','05_regras_negocio.sql','06_grants.sql','07_seed_dados.sql','08_trigger_signup_usuario.sql']) await db.exec(fs.readFileSync(P+f,'utf8'));
const extra=process.argv[2]; if(extra){const t=fs.readFileSync(extra,'utf8');await db.exec(t);await db.exec(t);console.log('aplicado 2x',extra)}
let ok=0,f=0;
async function caso(nome,esperado,fn){await db.exec('BEGIN');let r,det='';try{await fn();await db.exec('SET CONSTRAINTS ALL IMMEDIATE');r='OK'}catch(e){r='ERRO '+(e.code??e.message);det=e.detail||''}finally{await db.exec('ROLLBACK')}
 const p=r.startsWith(esperado);p?ok++:f++;console.log(p?'✔':'✘',nome,'|',r,det?('| detail='+det):'')}
const up=(k,v)=>db.exec(`UPDATE configuracoes SET valor='${v}' WHERE chave='${k}' AND id_usuario IS NULL`);
await caso('mínimo acima do máximo (prazo 70 > 60)','ERRO 90019',()=>up('prazo_minimo_campanha_dias',70));
await caso('máximo abaixo do mínimo (prazo 10 < 15)','ERRO 90019',()=>up('prazo_maximo_campanha_dias',10));
await caso('mínimo = máximo é válido','OK',async()=>{await up('prazo_minimo_campanha_dias',60)});
await caso('subir máximo e depois o mínimo, mesma transação','OK',async()=>{await up('prazo_maximo_campanha_dias',90);await up('prazo_minimo_campanha_dias',70)});
await caso('trocar os dois em ordem "errada" na mesma transação (deferido) passa','OK',async()=>{await up('prazo_minimo_campanha_dias',70);await up('prazo_maximo_campanha_dias',90)});
await caso('orçamento min 11 > max 10','ERRO 90019',()=>up('orcamento_min_itens',11));
await caso('cronograma min 21 > max 20','ERRO 90019',()=>up('cronograma_min_marcos',21));
await caso('arquivo: mínimo maior que máximo de imagem','ERRO 90019',()=>up('arquivo_tamanho_minimo_bytes',9999999999));
await caso('chave sem par não é afetada','OK',()=>up('taxa_plataforma_padrao','6.5'));
await caso('apagar uma chave do par não quebra (DELETE)','OK',()=>db.exec(`DELETE FROM configuracoes WHERE chave='prazo_maximo_campanha_dias'`));
await caso('desativar chave global é barrado (CHECK)','ERRO 23514',()=>db.exec(`UPDATE configuracoes SET ativo=false WHERE chave='prazo_maximo_campanha_dias'`));
await caso('INSERT de chave nova irrelevante','OK',()=>db.exec(`INSERT INTO configuracoes (id_usuario,chave,valor,tipo,descricao) VALUES (NULL,'chave_teste_x','1','inteiro','t')`));
console.log(`${ok} ok, ${f} falha(s)`);process.exit(f?1:0);
