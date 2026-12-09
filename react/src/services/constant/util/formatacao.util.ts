// Util único de formatação pt-BR: cada tela formatava dinheiro/percentual do seu jeito. Qualquer componente que
// precisa exibir R$ ou % chama uma função daqui, nunca `valor.toFixed(2)` nem template string solto.
const formatadorMoeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

// `| null`: `Number(null)` já é `0` em JS, então formatar `null` como zero é o comportamento certo, e o TIPO
// admite isso (evita cada tela ter sua própria cópia local `formatarReais(valor: number | null)` só para tratar
// `null` como zero).
export function formatarMoeda(valor: string | number | null): string {
  return formatadorMoeda.format(Number(valor));
}

// Compacto, para número grande em espaço pequeno (Dashboard): 78520 -> "78,5 mil", 1250000 -> "1,3 mi". O valor exato
// vai junto em outro lugar (detalhe ou dica), nunca só o compacto.
const formatadorCompacto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

export function formatarNumeroCompacto(valor: string | number | null): string {
  return formatadorCompacto.format(Number(valor));
}

// Data curta para eixo de gráfico: "16/11" (dia) ou "nov/26" (mês). `iso` = AAAA-MM-DD.
export function formatarDataEixo(iso: string, mensal: boolean): string {
  const data = paraData(iso);
  return mensal
    ? data.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('. de ', '/').replace('.', '')
    : data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

// Data sem hora vira meia-noite local: new Date('2026-10-01') leria UTC, que no Brasil ainda é o dia anterior.
function paraData(iso: string): Date {
  const soData = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return soData ? new Date(Number(soData[1]), Number(soData[2]) - 1, Number(soData[3])) : new Date(iso);
}

// `semSegundos`: "25/10/2026, 14:30" em vez de "25/10/2026, 14:30:45", para coluna estreita (a Auditoria do Consultar
// Campanha, em meia coluna). Os segundos ficam onde a ordem exata importa (logs).
export function formatarDataHora(iso: string | null | undefined, semSegundos = false): string {
  if (!iso) {
    return 'Não definida';
  }
  return semSegundos
    ? paraData(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
    : paraData(iso).toLocaleString('pt-BR');
}

export function formatarData(iso: string | null | undefined): string {
  return iso ? paraData(iso).toLocaleDateString('pt-BR') : 'Não definida';
}

// Instante (ISO) daqui a N dias de 24h, para o "suspenso até" das suspensões.
export function instanteDaquiADias(dias: number): string {
  return new Date(Date.now() + dias * 86_400_000).toISOString();
}

// Tempo de espera em dias de calendário ("hoje", "há 1 dia", "há 5 dias"): conta viradas de dia, não blocos de 24h
// (enviada ontem às 23h é "há 1 dia" hoje às 8h).
// Dias inteiros de calendário entre a data e hoje (0 = hoje), no fuso de quem usa.
export function diasDeEspera(iso: string): number {
  const inicioDoDia = (data: Date) => new Date(data.getFullYear(), data.getMonth(), data.getDate()).getTime();
  return Math.round((inicioDoDia(new Date()) - inicioDoDia(paraData(iso))) / 86_400_000);
}

export function formatarEspera(iso: string | null | undefined): string {
  if (!iso) {
    return '';
  }
  const dias = diasDeEspera(iso);
  return dias <= 0 ? 'hoje' : dias === 1 ? 'há 1 dia' : `há ${dias} dias`;
}

export function formatarMesAno(iso: string | null | undefined): string {
  return iso
    ? paraData(iso).toLocaleDateString('pt-BR', { month: '2-digit', year: 'numeric' })
    : 'Não definida';
}

// CPF: util aqui, não inline no componente, porque aparece em mais de uma tela (cadastro, perfil).
//
// `formatarCpf`: máscara progressiva enquanto digita (000.000.000-00), aceita colar com ou sem pontuação
// (`replace(/\D/g, '')` primeiro).
export function formatarCpf(valor: string | null | undefined): string {
  const digitos = String(valor ?? '')
    .replace(/\D/g, '')
    .slice(0, 11);
  const bloco1 = digitos.slice(0, 3);
  const bloco2 = digitos.slice(3, 6);
  const bloco3 = digitos.slice(6, 9);
  const digitosVerificadores = digitos.slice(9, 11);

  let resultado = bloco1;
  if (bloco2) {
    resultado += '.' + bloco2;
  }
  if (bloco3) {
    resultado += '.' + bloco3;
  }
  if (digitosVerificadores) {
    resultado += '-' + digitosVerificadores;
  }
  return resultado;
}

// Para exibir um CPF que chegou completo; formatarCpf é a máscara de digitação.
export function formatarCpfExibicao(cpf: string): string {
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

// `formatarCpfOuMotivoOculto`: formata o CPF quando visível ou explica por que não está (a API só devolve `cpf`
// de verdade para o dono ou quem tem permissão sensível); usada por `consultar-pesquisador.tsx`.
export function formatarCpfOuMotivoOculto(cpf: string | null | undefined): string {
  return cpf ? formatarCpfExibicao(cpf) : 'Não visível (sem permissão sensível ou não é o dono)';
}

// Texto exibível de um valor de tipo desconhecido, nunca "[object Object]".
export function textoSeguro(valor: unknown): string {
  if (valor === null || valor === undefined) {
    return '';
  }
  if (typeof valor === 'string' || typeof valor === 'number' || typeof valor === 'boolean' || typeof valor === 'bigint') {
    return String(valor);
  }
  // O tipo de JSON.stringify diz string, mas função e símbolo dão undefined.
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  return JSON.stringify(valor) ?? '(valor não representável)';
}

// Tamanho de arquivo guardado em bytes nos parâmetros (arquivo_*_bytes) para exibir: "8 MB", e abaixo de 1 MB, "100
// bytes" ou "512 KB". Arredonda: é texto de explicação, não conferência de limite.
export function formatarTamanhoArquivo(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / (1024 * 1024)).toLocaleString('pt-BR')} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024).toLocaleString('pt-BR')} KB`;
  return `${bytes.toLocaleString('pt-BR')} bytes`;
}

// Duração guardada em minutos nos parâmetros: "24h" quando dá hora cheia, senão "90 minutos".
export function formatarDuracaoMinutos(minutos: number): string {
  if (minutos >= 60 && minutos % 60 === 0) return `${minutos / 60}h`;
  return minutos === 1 ? '1 minuto' : `${minutos} minutos`;
}

// ---------- Área pública ----------

const DATA_PUBLICA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });
const NUMERO_VITRINE = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const SUFIXOS_VITRINE = [
  { limite: 1_000_000_000_000_000, sufixo: 'Q' },
  { limite: 1_000_000_000_000, sufixo: 'T' },
  { limite: 1_000_000_000, sufixo: 'B' },
  { limite: 1_000_000, sufixo: 'M' },
  { limite: 1_000, sufixo: 'K' },
] as const;

// Número grande da vitrine (Home): "1,2K", "R$ 3,4M". O Dashboard usa formatarNumeroCompacto, acima ("78,5 mil").
export function formatarNumeroVitrine(valor: number, moeda = false): string {
  const indiceSufixo = SUFIXOS_VITRINE.findIndex(({ limite }) => Math.abs(valor) >= limite);
  if (indiceSufixo === -1) {
    return moeda ? formatarMoeda(valor) : new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(valor);
  }

  let compacto = SUFIXOS_VITRINE[indiceSufixo];
  if (indiceSufixo > 0 && Math.abs(valor / compacto.limite) >= 999.95) {
    compacto = SUFIXOS_VITRINE[indiceSufixo - 1];
  }
  const prefixo = moeda ? 'R$ ' : '';
  return `${prefixo}${NUMERO_VITRINE.format(valor / compacto.limite)}${compacto.sufixo}`;
}

// Área pública: "29 de nov. de 2026". O painel usa formatarData, acima, em dd/mm/aaaa.
export function formatarDataPublica(valor: string | null) {
  return valor ? DATA_PUBLICA.format(new Date(valor)) : 'Não informado';
}
