// Quem contribui sem conta só usa Pix, em qualquer modelo (90007); quem tem conta usa cartão
// e boleto no flexível. Todo repasse criado põe na fila o e-mail "repasse_previsto" para o dono da campanha, com o
// valor líquido, a data prevista (criação + repasse_carencia_dias) e se ele já tem chave Pix verificada.
import { montarBanco, replica } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;
const caso = (nome, obtido, esperado) => {
  const passou = String(obtido) === String(esperado);
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', obtido, passou ? '' : `(esperado ${esperado})`);
};
const um = async (sql) => Object.values((await db.query(sql)).rows[0] ?? {})[0];
const tentar = async (sql) => {
  await db.exec('BEGIN');
  try {
    await db.exec(sql);
    return 'OK';
  } catch (e) {
    return 'ERRO ' + e.code;
  } finally {
    await db.exec('ROLLBACK');
  }
};

const flexivelAtiva = await um("SELECT id_campanha FROM campanha WHERE modelo = 'flexivel' AND status = 'ativo' ORDER BY id_campanha LIMIT 1");
const tudoOuNadaAtiva = await um("SELECT id_campanha FROM campanha WHERE modelo = 'all-or-nothing' AND status = 'ativo' ORDER BY id_campanha LIMIT 1");
const contribuir = (campanha, usuario, meio) =>
  `INSERT INTO contribuicao (id_campanha, id_usuario, valor, meio_pagamento, status) VALUES (${campanha}, ${usuario}, 100, '${meio}', 'pendente')`;

caso('o seed tem campanha flexível e tudo-ou-nada ativas', flexivelAtiva !== undefined && tudoOuNadaAtiva !== undefined, true);
caso('sem conta, Pix no flexível: aceito', await tentar(contribuir(flexivelAtiva, 'NULL', 'pix')), 'OK');
caso('sem conta, cartão no flexível: 90007', await tentar(contribuir(flexivelAtiva, 'NULL', 'cartao_credito')), 'ERRO 90007');
caso('sem conta, boleto no flexível: 90007', await tentar(contribuir(flexivelAtiva, 'NULL', 'boleto')), 'ERRO 90007');
caso('com conta, cartão no flexível: aceito', await tentar(contribuir(flexivelAtiva, 23, 'cartao_credito')), 'OK');
caso('com conta, cartão no tudo-ou-nada: 90007', await tentar(contribuir(tudoOuNadaAtiva, 23, 'cartao_credito')), 'ERRO 90007');

caso('o seed avisou o dono de cada repasse criado', await um("SELECT count(*) FROM notificacao WHERE canal = 'email' AND tipo_evento = 'repasse_previsto'"), await um('SELECT count(*) FROM repasse'));

await db.exec('BEGIN');
const antes = await um("SELECT coalesce(max(id_notificacao), 0) FROM notificacao");
const dono = await um(`SELECT id_usuario FROM campanha WHERE id_campanha = ${flexivelAtiva}`);
await db.exec(`INSERT INTO repasse (id_campanha, valor_bruto, valor_liquido, meta_atingida, taxa_relativa, status) VALUES (${flexivelAtiva}, 200, 190, FALSE, 5, 'pendente')`);
const linha = (await db.query(`SELECT id_usuario, dados FROM notificacao WHERE id_notificacao > ${antes} AND canal = 'email' AND tipo_evento = 'repasse_previsto'`)).rows;
const carencia = await um("SELECT valor FROM configuracoes WHERE chave = 'repasse_carencia_dias' AND id_usuario IS NULL");
const verificada = await um(`SELECT chave_pix_verificada_em IS NOT NULL FROM perfil_pesquisador WHERE id_usuario = ${dono}`);
await db.exec('ROLLBACK');
caso('repasse novo: um e-mail para o dono', linha.length === 1 && linha[0].id_usuario === dono, true);
caso('o e-mail leva o valor líquido', linha[0]?.dados.valor, 190);
const dias = Math.round((new Date(linha[0]?.dados.data_prevista) - Date.now()) / 86400000);
caso('a data prevista é hoje + a carência', dias, Number(carencia));
caso('o e-mail diz se a chave Pix está verificada', linha[0]?.dados.tem_chave_verificada, verificada);

// Repasse concluído: o dono recebe o aviso com o valor líquido (fn_notifica_repasse_concluido, 05).
caso('o seed avisou o dono de cada repasse concluído', await um("SELECT count(*) FROM notificacao WHERE canal = 'email' AND tipo_evento = 'repasse_concluido'"), await um("SELECT count(*) FROM repasse WHERE status = 'concluido'"));
await db.exec('BEGIN');
const antesConcluido = await um('SELECT coalesce(max(id_notificacao), 0) FROM notificacao');
const pendente = (await db.query("SELECT r.id_repasse, c.id_usuario, r.valor_liquido FROM repasse r JOIN campanha c ON c.id_campanha = r.id_campanha WHERE r.status = 'processando' LIMIT 1")).rows[0];
await db.exec(`SELECT public.concluir_repasse(${pendente.id_repasse})`);
const avisos = (await db.query(`SELECT id_usuario, canal, dados FROM notificacao WHERE id_notificacao > ${antesConcluido} AND tipo_evento = 'repasse_concluido'`)).rows;
await db.exec('ROLLBACK');
caso('transferência concluída: e-mail e sino para o dono', avisos.filter((a) => a.id_usuario === pendente.id_usuario).map((a) => a.canal).sort().join(','), 'email,interna');
caso('o aviso leva o valor líquido', Number(avisos[0]?.dados.valor), Number(pendente.valor_liquido));

console.log(`\n${ok} ok, ${falhou} falha(s)`);
process.exit(falhou ? 1 : 0);
