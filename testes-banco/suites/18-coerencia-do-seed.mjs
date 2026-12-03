// O seed conta uma história possível: nada acontece antes de a conta existir, todo pesquisador passou pelo
// upgrade (perfil + aceite do termo de pesquisador), todo aceite é da versão que valia naquela data, e só as 3
// contas comuns zeradas (21, 22 e 23) ficam com o e-mail não verificado. A demonstração mostra cada situação do
// sistema (todo status, todo meio de pagamento com fluxo), sem ninguém nascer suspenso, e o dinheiro dela nunca
// passa por um provedor de verdade.
import { montarBanco } from '../comum.mjs';

const db = await montarBanco();
let ok = 0;
let falhou = 0;

// Cada regra é uma consulta que devolve as linhas que a violam: passa quando não devolve nenhuma.
const REGRAS = {
  'todo papel pesquisador tem perfil': `SELECT up.id_usuario FROM usuario_papel up JOIN papel p USING (id_papel)
    WHERE p.codigo = 'pesquisador' AND NOT EXISTS (SELECT 1 FROM perfil_pesquisador pp WHERE pp.id_usuario = up.id_usuario)`,
  'todo perfil tem o papel pesquisador': `SELECT pp.id_usuario FROM perfil_pesquisador pp WHERE NOT EXISTS (
    SELECT 1 FROM usuario_papel up JOIN papel p USING (id_papel) WHERE up.id_usuario = pp.id_usuario AND p.codigo = 'pesquisador')`,
  'todo perfil aceitou o termo de pesquisador': `SELECT pp.id_usuario FROM perfil_pesquisador pp WHERE NOT EXISTS (
    SELECT 1 FROM usuario_termo ut JOIN termos_de_uso t USING (id_termo) WHERE ut.id_usuario = pp.id_usuario AND t.tipo = 'upgrade_pesquisador')`,
  'toda conta aceitou o termo da conta': `SELECT u.id_usuario FROM usuario u WHERE NOT EXISTS (
    SELECT 1 FROM usuario_termo ut JOIN termos_de_uso t USING (id_termo) WHERE ut.id_usuario = u.id_usuario AND t.tipo = 'cadastro')`,
  'aceite é da versão vigente na data': `SELECT ut.id_usuario FROM usuario_termo ut JOIN termos_de_uso t USING (id_termo)
    WHERE ut.aceito_em < t.criado_em OR EXISTS (SELECT 1 FROM termos_de_uso t2 WHERE t2.tipo = t.tipo AND t2.criado_em > t.criado_em AND t2.criado_em <= ut.aceito_em)`,
  'aceite por contribuição é da versão vigente na data': `SELECT a.id_contribuicao FROM aceite_termo_contribuicao a JOIN termos_de_uso t USING (id_termo)
    WHERE t.tipo <> 'cadastro' OR a.aceito_em < t.criado_em
       OR EXISTS (SELECT 1 FROM termos_de_uso t2 WHERE t2.tipo = t.tipo AND t2.criado_em > t.criado_em AND t2.criado_em <= a.aceito_em)`,
  'toda contribuição tem aceite': `SELECT c.id_contribuicao FROM contribuicao c
    WHERE NOT EXISTS (SELECT 1 FROM aceite_termo_contribuicao a WHERE a.id_contribuicao = c.id_contribuicao)`,
  'aceite não vem antes da conta': `SELECT ut.id_usuario FROM usuario_termo ut JOIN usuario u USING (id_usuario) WHERE ut.aceito_em < u.criado_em`,
  'perfil não vem antes da conta': `SELECT pp.id_usuario FROM perfil_pesquisador pp JOIN usuario u USING (id_usuario) WHERE pp.ativado_em < u.criado_em`,
  'campanha não vem antes do perfil do dono': `SELECT c.id_campanha FROM campanha c LEFT JOIN perfil_pesquisador pp USING (id_usuario)
    WHERE pp.id_usuario IS NULL OR c.criado_em < pp.ativado_em`,
  'contribuição não vem antes da conta nem da campanha': `SELECT c.id_contribuicao FROM contribuicao c JOIN campanha ca USING (id_campanha)
    LEFT JOIN usuario u ON u.id_usuario = c.id_usuario WHERE c.criado_em < u.criado_em OR c.criado_em < ca.criado_em`,
  'denúncia não vem antes da conta': `SELECT d.id_denuncia FROM denuncia d JOIN usuario u USING (id_usuario) WHERE d.criado_em < u.criado_em`,
  'seguir não vem antes das duas pontas': `SELECT s.id_seg_pesquisador FROM seguir_pesquisador s JOIN usuario u ON u.id_usuario = s.id_usuario
    JOIN perfil_pesquisador pp ON pp.id_usuario = s.id_pesquisador WHERE s.seguido_em < u.criado_em OR s.seguido_em < pp.ativado_em`,
  'comentário não vem antes do perfil': `SELECT co.id_comentario FROM comentario co JOIN perfil_pesquisador pp ON pp.id_usuario = co.id_pesquisador
    WHERE co.criado_em < pp.ativado_em`,
  'link acadêmico só de quem tem perfil': `SELECT l.id_link_academico FROM link_academico l
    WHERE NOT EXISTS (SELECT 1 FROM perfil_pesquisador pp WHERE pp.id_usuario = l.id_usuario)`,
  'e-mail verificado tem confirmação registrada': `SELECT u.id_usuario FROM usuario u WHERE u.email_verificado
    AND NOT EXISTS (SELECT 1 FROM verificacao_email v WHERE v.id_usuario = u.id_usuario AND v.confirmado_em IS NOT NULL)`,
  'só as contas zeradas têm e-mail não verificado': `SELECT u.id_usuario FROM usuario u
    WHERE u.email_verificado = (u.id_usuario IN (21, 22, 23))`,
  'ninguém nasce suspenso': `SELECT u.id_usuario FROM usuario u LEFT JOIN perfil_pesquisador pp USING (id_usuario)
    WHERE u.suspenso_ate IS NOT NULL OR pp.status_pesquisador = 'suspenso'`,
  'ninguém passa do limite de campanhas simultâneas': `SELECT id_usuario FROM campanha WHERE status IN ('aguardando_aprovacao', 'ativo')
    GROUP BY id_usuario HAVING count(*) > public.config_numero('limite_campanhas_simultaneas', 2)`,
  'duração de toda campanha dentro do mínimo e do máximo': `SELECT id_campanha FROM campanha WHERE data_inicio IS NOT NULL
    AND (data_fim - data_inicio < public.config_numero('prazo_minimo_campanha_dias', 15) * INTERVAL '1 day'
      OR data_fim - data_inicio > public.config_numero('prazo_maximo_campanha_dias', 60) * INTERVAL '1 day')`,
  'todo status aparece na demonstração': `SELECT t.typname, e.enumlabel FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname IN ('status_campanha', 'status_contribuicao', 'status_repasse', 'status_encerramento', 'status_denuncia',
                        'status_contestacao', 'status_notificacao', 'meio_pagamento', 'modelo_campanha')
      AND (t.typname, e.enumlabel) NOT IN (('status_denuncia', 'em_analise'), ('meio_pagamento', 'cartao_debito'))
      AND NOT EXISTS (SELECT 1 FROM (
            SELECT 'status_campanha' tipo, status::text v FROM campanha UNION ALL SELECT 'modelo_campanha', modelo::text FROM campanha
            UNION ALL SELECT 'status_contribuicao', status::text FROM contribuicao UNION ALL SELECT 'meio_pagamento', meio_pagamento::text FROM contribuicao
            UNION ALL SELECT 'status_repasse', status::text FROM repasse UNION ALL SELECT 'status_encerramento', status::text FROM solicitacao_encerramento
            UNION ALL SELECT 'status_denuncia', status::text FROM denuncia UNION ALL SELECT 'status_contestacao', contestacao_status::text FROM denuncia
            UNION ALL SELECT 'status_notificacao', status::text FROM notificacao) u WHERE u.tipo = t.typname AND u.v = e.enumlabel)`,
  'a caixa de avisos tem cada situação': `SELECT s FROM (VALUES ('processado'), ('tentar de novo'), ('em revisão'), ('revisão resolvida')) v(s)
    WHERE NOT EXISTS (SELECT 1 FROM evento_pagamento e WHERE CASE v.s
      WHEN 'processado' THEN e.processado_em IS NOT NULL AND e.revisao_manual_em IS NULL
      WHEN 'tentar de novo' THEN e.processado_em IS NULL AND e.revisao_manual_em IS NULL
      WHEN 'em revisão' THEN e.processado_em IS NULL AND e.revisao_manual_em IS NOT NULL
      ELSE e.processado_em IS NOT NULL AND e.revisao_manual_em IS NOT NULL END)`,
  'o dinheiro da demonstração nunca passa por um provedor de verdade': `SELECT 'contribuicao', id_contribuicao FROM contribuicao WHERE provedor <> 'seed'
    UNION ALL SELECT 'repasse', id_repasse FROM repasse WHERE provedor IS DISTINCT FROM 'seed'
    UNION ALL SELECT 'evento', id_evento_pagamento FROM evento_pagamento WHERE provedor <> 'seed'`,
  'toda contribuição com fluxo de pagamento tem a tarifa do provedor': `SELECT id_contribuicao FROM contribuicao WHERE taxa_pagamento <= 0`,
  'nenhum registro financeiro no futuro': `SELECT 'auditoria', id_auditoria FROM auditoria_financeira WHERE timestamp > NOW()
    UNION ALL SELECT 'evento', id_evento_pagamento FROM evento_pagamento WHERE recebido_em > NOW() OR processado_em > NOW()
    UNION ALL SELECT 'repasse', id_repasse FROM repasse WHERE repassado_em > NOW()`,
};

for (const [nome, sql] of Object.entries(REGRAS)) {
  const linhas = (await db.query(sql)).rows;
  const passou = linhas.length === 0;
  passou ? ok++ : falhou++;
  console.log(passou ? '✔' : '✘', nome, '|', passou ? 'nenhuma violação' : JSON.stringify(linhas.slice(0, 5)));
}

console.log(`\n${ok} ok, ${falhou} falha(s)`);
if (falhou > 0) process.exitCode = 1;
