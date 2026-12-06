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

// Barra fina por baixo do texto da célula, fora do layout (absolute): não muda a largura da coluna nem a altura
// da linha. Passou de 100%, fica cheia e o número mostra o real. A porcentagem vai no rótulo e na dica.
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
