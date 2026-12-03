// (1) O Pix pendente vence depois de configuracoes.pix_validade_horas (24); (2) a campanha
// vencida só é encerrada quando não sobra Pix pendente válido (o "Aguardando" do Catarse, sem status novo);
// (3) só se segue campanha publicada (91034); (4) a atualização é só título e texto (RF-053, sem fase nem formato).
import { montarBanco, comoUsuario, replica } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido).startsWith(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const ADMIN = 1;
const QUEM_APOIA = 12;

// Campanha 10 (ativa, da pesquisadora 13) com o prazo vencido há 1 minuto. A conta 12 (QUEM_APOIA)
// apoia e segue campanhas de outras pessoas.
const VENCIDA = replica("UPDATE campanha SET data_fim = NOW() - INTERVAL '1 minute' WHERE id_campanha = 10");
const pixPendente = (horasAtras) =>
  replica(`INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, status, criado_em) VALUES (10, ${QUEM_APOIA}, 300, 'pix', 'pendente', NOW() - INTERVAL '${horasAtras} hours')`);
const statusDa10 = "SELECT 1 FROM campanha WHERE id_campanha = 10 AND status = 'ativo'";

// O job roda como app_nestjs sem sessão (null); depois confere se a 10 continua 'ativo' (linhas=1) ou saiu (linhas=0).
const rodarJob = async (preparo) => {
  await db.exec('BEGIN');
  try {
    await db.exec(preparo);
    await db.exec('SET LOCAL ROLE app_nestjs');
    const r = await db.query('SELECT public.encerrar_campanhas_vencidas() AS n');
    await db.exec('RESET ROLE');
    const ainda = (await db.query(statusDa10)).rows.length;
    return `encerradas=${r.rows[0].n} 10_ativa=${ainda}`;
  } finally {
    await db.exec('ROLLBACK');
  }
};

caso('sem pendente: a campanha vencida é encerrada', await rodarJob(VENCIDA), 'encerradas=1 10_ativa=0');
caso('com Pix pendente de 2h (válido): espera, não encerra', await rodarJob(VENCIDA + pixPendente(2)), 'encerradas=0 10_ativa=1');
caso('com Pix pendente de 25h (vencido): encerra', await rodarJob(VENCIDA + pixPendente(25)), 'encerradas=1 10_ativa=0');
caso(
  'validade vem de configuracoes (2h): pendente de 3h já não segura',
  await rodarJob(VENCIDA + pixPendente(3) + "UPDATE configuracoes SET valor = '2' WHERE chave = 'pix_validade_horas';"),
  'encerradas=1 10_ativa=0',
);
caso(
  'pendente de cartão não segura (só o Pix tem validade)',
  await rodarJob(VENCIDA + replica(`INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, status) VALUES (10, ${QUEM_APOIA}, 300, 'cartao_credito', 'pendente')`)),
  'encerradas=1 10_ativa=0',
);

// O exemplo da decisão: faltavam R$ 300; o Pix foi gerado antes do fim e confirmado depois. A campanha espera e bate a meta.
{
  await db.exec('BEGIN');
  await db.exec(replica("UPDATE campanha SET meta_financeira = valor_bruto_arrecadado + 300 WHERE id_campanha = 10") + VENCIDA + pixPendente(1));
  const idPix = (await db.query('SELECT max(id_contribuicao) AS id FROM contribuicao')).rows[0].id;
  await db.exec('SET LOCAL ROLE app_nestjs');
  const antes = (await db.query('SELECT public.encerrar_campanhas_vencidas() AS n')).rows[0].n;
  await db.query(`SELECT public.atualizar_status_contribuicao(${idPix}, 'confirmado')`);
  const depois = (await db.query('SELECT public.encerrar_campanhas_vencidas() AS n')).rows[0].n;
  await db.exec('RESET ROLE');
  const status = (await db.query('SELECT status FROM campanha WHERE id_campanha = 10')).rows[0].status;
  await db.exec('ROLLBACK');
  caso('Pix pago no último minuto: espera, e a campanha sai como sucesso', `antes=${antes} depois=${depois} ${status}`, 'antes=0 depois=1 sucesso');
}

// expirar_contribuicoes_pendentes
{
  await db.exec('BEGIN');
  await db.exec(pixPendente(25) + pixPendente(1));
  await db.exec('SET LOCAL ROLE app_nestjs');
  const n = (await db.query('SELECT public.expirar_contribuicoes_pendentes() AS n')).rows[0].n;
  await db.exec('RESET ROLE');
  const r = (await db.query("SELECT status FROM contribuicao WHERE id_campanha = 10 AND valor = 300 ORDER BY criado_em")).rows.map((l) => l.status).join(',');
  await db.exec('ROLLBACK');
  caso('expirar: só o Pix de 25h vira expirado, o de 1h continua pendente', `n=${n} ${r}`, 'n=1 expirado,pendente');
}
caso('expirar: app_nestjs pode chamar (job sem sessão)', await comoUsuario(db, null, 'SELECT public.expirar_contribuicoes_pendentes()'), 'OK');

// seguir só campanha publicada
caso('seguir campanha ativa', await comoUsuario(db, QUEM_APOIA, 'INSERT INTO seguir_campanha (id_usuario, id_campanha) VALUES (12, 10)'), 'OK');
caso('seguir campanha encerrada normal (sucesso)', await comoUsuario(db, QUEM_APOIA, 'INSERT INTO seguir_campanha (id_usuario, id_campanha) VALUES (12, 2)'), 'OK');
caso('seguir rascunho de outra pessoa: 91034', await comoUsuario(db, QUEM_APOIA, 'INSERT INTO seguir_campanha (id_usuario, id_campanha) VALUES (12, 13)'), 'ERRO 91034');
caso(
  'seguir campanha aguardando aprovação: 91034',
  await comoUsuario(db, QUEM_APOIA, 'INSERT INTO seguir_campanha (id_usuario, id_campanha) VALUES (12, 10)', replica("UPDATE campanha SET status = 'aguardando_aprovacao' WHERE id_campanha = 10")),
  'ERRO 91034',
);
caso(
  'quem já segue continua seguindo se a campanha muda de status depois',
  await comoUsuario(db, 19, "SELECT 1 / count(*)::int FROM seguir_campanha WHERE id_campanha = 1", replica("UPDATE campanha SET status = 'encerrado_moderacao' WHERE id_campanha = 1")),
  'OK',
);

// só título e texto (RF-053)
caso(
  'atualização só com título e texto',
  await comoUsuario(db, 13, "INSERT INTO atualizacao_campanha (id_campanha, titulo, conteudo) VALUES (10, 'Completa', 'x')"),
  'OK',
);

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
