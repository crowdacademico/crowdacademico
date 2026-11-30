interface BarraProgressoProps {
  valor: number;
  total: number;
  // O que a barra mede, para leitor de tela (ex.: "Arrecadado em relação à meta").
  rotulo: string;
}

// A porcentagem real (pode passar de 100) e o trilho com o preenchido (cheio a partir de 100%), igual nas duas barras.
function trilhoProgresso({ valor, total, rotulo }: BarraProgressoProps, classeTrilho: string) {
  const porcentagem = total > 0 ? Math.round((valor / total) * 100) : 0;
  const preenchido = Math.min(100, Math.max(0, porcentagem));
  const trilho = (
    <span
      className={classeTrilho + (porcentagem >= 100 ? ' barra-progresso__trilho--completo' : '')}
      role="progressbar"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={preenchido}
      aria-valuetext={`${porcentagem}%`}
    >
      <span className="barra-progresso__preenchido" style={{ width: `${preenchido}%` }}></span>
    </span>
  );
  return { porcentagem, trilho };
}

// Barra de quanto de um total já foi atingido, com a porcentagem ao lado. Passou de 100%: a barra fica cheia e a
// porcentagem continua mostrando o valor real (ex.: 105%). Largura fixa (CSS), para caber numa coluna curta da
// GenericTable sem entrar na medição de largura dela.
// Para uma célula da GenericTable: o texto fica onde sempre esteve e a barra fina vem por baixo dele, solta do
// layout (position: absolute), com a largura da coluna (o mesmo comprimento em todas as linhas, qualquer que seja o
// valor): não muda a largura da coluna nem a altura da linha. A
// porcentagem fica no rótulo (leitor de tela) e na dica do mouse.
export function TextoComBarraProgresso({ texto, ...props }: BarraProgressoProps & { texto: string }) {
  const { porcentagem, trilho } = trilhoProgresso(props, 'barra-progresso-sob__trilho');
  return (
    <span className="barra-progresso-sob" title={`${porcentagem}% da meta`}>
      {/* `data-medir`: a tabela mede só o texto para a largura da coluna, não a barra (que ocupa a coluna inteira). */}
      <span data-medir>{texto}</span>
      {trilho}
    </span>
  );
}

export function BarraProgresso(props: BarraProgressoProps) {
  const { porcentagem, trilho } = trilhoProgresso(props, 'barra-progresso__trilho');
  return (
    <span className="barra-progresso">
      {trilho}
      <span className="barra-progresso__porcentagem">{porcentagem}%</span>
    </span>
  );
}
