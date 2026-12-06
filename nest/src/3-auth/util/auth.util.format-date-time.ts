// Data dentro da mensagem de bloqueio ou suspensão, em pt-BR e no fuso de São Paulo (o servidor pode estar em UTC).
export function formatarDataHoraBr(data: Date): string {
  const dataFormatada = data.toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
  });
  const horaFormatada = data.toLocaleTimeString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dataFormatada} - ${horaFormatada}`;
}
