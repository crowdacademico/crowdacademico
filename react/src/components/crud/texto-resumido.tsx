import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

// Texto longo numa célula: uma linha, com "ler tudo" quando não cabe (medido na tela). semEspaco deixa link e
// e-mail quebrarem em qualquer ponto; link transforma o texto em link.
export function TextoResumido({ texto, semEspaco, link }: { texto: string | null; semEspaco?: boolean; link?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [cortado, setCortado] = useState(false);
  const [expandido, setExpandido] = useState(false);

  useLayoutEffect(() => {
    const elemento = ref.current;
    if (!elemento || expandido) {
      return;
    }
    const medir = () => setCortado(elemento.scrollHeight > elemento.clientHeight + 1);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [texto, expandido]);

  if (!texto) {
    return <>-</>;
  }
  return (
    <span className={'texto-resumido' + (expandido ? ' texto-resumido--aberto' : '') + (semEspaco ? ' texto-resumido--sem-espaco' : '')}>
      <span ref={ref} className={expandido ? 'texto-resumido__inteiro' : 'texto-resumido__uma-linha'}>
        {link ? <Link to={link} className="link-texto">{texto}</Link> : texto}
      </span>
      {(cortado || expandido) && (
        <button type="button" className="link-texto texto-resumido__botao" aria-expanded={expandido} onClick={() => setExpandido((atual) => !atual)}>
          {expandido ? 'ler menos' : 'ler tudo'}
        </button>
      )}
    </span>
  );
}
