// [05-G]: a foto de perfil só aceita arquivo ativo, enviado por quem está logado e sem outro dono; arquivo que
// ninguém adotou no prazo (configuracoes.arquivo_horas_para_vincular) é desativado pelo job diário.
import { montarBanco, comoUsuario } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
function caso(nome, obtido, esperado) {
  const passou = obtido === esperado;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
}

const A = 2;
const B = 3;
// Arquivos de teste com id fixo, fora da faixa do seed.
const arquivo = (id, dono, extra = '') =>
  `INSERT INTO arquivo (id_arquivo, chave, nome_original, tipo_mime, tamanho_bytes, id_usuario_upload${extra ? ', ' + extra.split('=')[0] : ''})
   VALUES (${id}, 'publico/teste-${id}.webp', 'f.webp', 'image/webp', 100, ${dono}${extra ? ', ' + extra.split('=')[1] : ''});`;
const fotoDe = (u, id) => `UPDATE usuario SET id_imagem_perfil = ${id} WHERE id_usuario = ${u}`;

caso('usar arquivo que eu mesmo enviei', await comoUsuario(db, A, fotoDe(A, 9001), arquivo(9001, A)), 'OK linhas=1');
caso('usar arquivo enviado por outra pessoa', await comoUsuario(db, B, fotoDe(B, 9001), arquivo(9001, A)), 'ERRO 92025');
caso('usar arquivo já removido', await comoUsuario(db, A, fotoDe(A, 9002), arquivo(9002, A, 'ativo=FALSE')), 'ERRO 90022');
caso('usar arquivo que não existe', await comoUsuario(db, A, fotoDe(A, 9999)), 'ERRO 90022');
caso(
  'usar arquivo que já é foto de outra pessoa',
  await comoUsuario(db, A, fotoDe(A, 9003), arquivo(9003, A) + `UPDATE usuario SET id_imagem_perfil = 9003 WHERE id_usuario = ${B};`),
  'ERRO 91029',
);
caso(
  'usar arquivo que já é anexo de atualização',
  await comoUsuario(db, A, fotoDe(A, 9004), arquivo(9004, A) + 'INSERT INTO arquivo_atualizacao (id_arquivo, id_atualizacao) VALUES (9004, 1);'),
  'ERRO 91029',
);
caso('tirar a foto (NULL) sempre pode', await comoUsuario(db, A, `UPDATE usuario SET id_imagem_perfil = NULL WHERE id_usuario = ${A}`), 'OK linhas=1');

// Anexo de atualização (fn_valida_posse_anexo): a atualização 1 é da campanha 1; o dono é lido do seed.
const DONO_ATU = (await db.query('SELECT c.id_usuario AS u FROM atualizacao_campanha a JOIN campanha c USING (id_campanha) WHERE a.id_atualizacao = 1')).rows[0].u;
const anexar = (id) => `INSERT INTO arquivo_atualizacao (id_arquivo, id_atualizacao) VALUES (${id}, 1)`;
caso('anexar arquivo que eu mesmo enviei', await comoUsuario(db, DONO_ATU, anexar(9201), arquivo(9201, DONO_ATU)), 'OK linhas=1');
caso('anexar arquivo enviado por outra pessoa', await comoUsuario(db, DONO_ATU, anexar(9202), arquivo(9202, A)), 'ERRO 92025');
caso('anexar arquivo já removido', await comoUsuario(db, DONO_ATU, anexar(9203), arquivo(9203, DONO_ATU, 'ativo=FALSE')), 'ERRO 90022');
caso(
  'anexar arquivo que é foto de alguém',
  await comoUsuario(db, DONO_ATU, anexar(9204), arquivo(9204, DONO_ATU) + `UPDATE usuario SET id_imagem_perfil = 9204 WHERE id_usuario = ${B};`),
  'ERRO 91029',
);
caso(
  'anexar arquivo que já é anexo de outra atualização',
  await comoUsuario(db, DONO_ATU, anexar(9205), arquivo(9205, DONO_ATU) + 'INSERT INTO arquivo_atualizacao (id_arquivo, id_atualizacao) VALUES (9205, 2);'),
  'ERRO 91029',
);
caso(
  'trocar o arquivo de um anexo pelo de outra pessoa (UPDATE)',
  await comoUsuario(db, DONO_ATU, 'UPDATE arquivo_atualizacao SET id_arquivo = 9206 WHERE id_arquivo = 9208',
    arquivo(9206, A) + arquivo(9208, DONO_ATU) + 'INSERT INTO arquivo_atualizacao (id_arquivo, id_atualizacao) VALUES (9208, 1);'),
  'ERRO 92025',
);
caso(
  'regra de valor único segura o mesmo arquivo em duas atualizações, mesmo sem sessão',
  await comoUsuario(db, 1, 'SELECT 1', arquivo(9207, DONO_ATU) + 'INSERT INTO arquivo_atualizacao (id_arquivo, id_atualizacao) VALUES (9207, 1), (9207, 2);'),
  'ERRO 23505',
);
const sobrepostos = await db.query(`SELECT count(*)::INT AS n FROM arquivo a
  WHERE (SELECT count(*) FROM usuario u WHERE u.id_imagem_perfil = a.id_arquivo)
      + (SELECT count(*) FROM arquivo_atualizacao x WHERE x.id_arquivo = a.id_arquivo) > 1`);
caso('no seed, nenhum arquivo mora em dois lugares', sobrepostos.rows[0].n, 0);

// Job de órfãos: roda como app_nestjs sem sessão, igual ao @Cron.
async function orfaos(preparo) {
  await db.exec('BEGIN');
  try {
    await db.exec(preparo);
    await db.exec('SET LOCAL ROLE app_nestjs');
    const r = await db.query('SELECT id_arquivo FROM public.desativar_arquivos_orfaos() ORDER BY 1');
    await db.exec('RESET ROLE');
    const rastro = await db.query("SELECT count(*)::INT AS n FROM log_auditoria WHERE tabela = 'arquivo' AND identidade_registro LIKE 'órfãos%'");
    return r.rows.map((x) => x.id_arquivo).join(',') + ` rastro=${rastro.rows[0].n}`;
  } catch (e) {
    return 'ERRO ' + (e.code ?? e.message);
  } finally {
    await db.exec('ROLLBACK').catch(() => {});
  }
}
const velho = "criado_em=NOW() - INTERVAL '2 days'";
const cenario =
  arquivo(9101, A, velho) + // órfão velho: sai
  arquivo(9102, A) + // órfão novo, dentro do prazo: fica
  arquivo(9103, A, velho) + // velho, mas é foto de A: fica
  arquivo(9104, A, velho) + // velho, mas é anexo: fica
  `UPDATE usuario SET id_imagem_perfil = 9103 WHERE id_usuario = ${A};` +
  'INSERT INTO arquivo_atualizacao (id_arquivo, id_atualizacao) VALUES (9104, 1);';
caso('job desativa só o órfão fora do prazo, com rastro', await orfaos(cenario), '9101 rastro=1');
caso(
  'job desligado com prazo 0',
  await orfaos(cenario + "UPDATE configuracoes SET valor = '0' WHERE chave = 'arquivo_horas_para_vincular';"),
  ' rastro=0',
);
caso('o seed não tem arquivo órfão', await orfaos("UPDATE arquivo SET criado_em = NOW() - INTERVAL '30 days';"), ' rastro=0');

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
