import type { Messages } from './en';

export const list = (names: string[]): string =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;

export const ptBR: Messages = {
  close: 'Fechar',
  cancel: 'Cancelar',

  bar: {
    share: 'Compartilhar',
    settings: 'Ajustes',
  },

  ask: {
    label: 'Digite uma cidade, ou uma hora e uma cidade',
    placeholder: 'Uma cidade, ou 15h em Lisboa',
    clear: 'Limpar',
    options: 'Sugestões',
    moment: (time, city) => `Ver ${time} em ${city}`,
    momentHere: (time, day, home) => `${time}, ${day}, em ${home}`,
    add: (city) => `Adicionar ${city}`,
    show: (city) => `Ir para ${city}`,
    alreadyThere: 'Já está no seu quadro',
    now: 'Voltar para agora',
    nothing: (typed) =>
      `Nada encontrado para “${typed}”. Tente uma cidade, um país ou “15h em Lisboa”.`,
    impossible: (typed) => `“${typed}” não existe. Confira a hora ou a data.`,
  },

  summary: {
    alone: 'Adicione uma cidade para comparar as horas.',
    shared: (spans, home) => `Dá para falar com todos ${list(spans)}, no horário de ${home}.`,
    span: (from, until) => `das ${from} às ${until}`,
    wholeDay: 'o dia todo',
    best: (from, until, count, total) =>
      `Nenhuma hora serve para todos. A melhor é das ${from} às ${until}, com ${count} de ${total} cidades.`,
    noneAtAll: 'Nenhuma hora deste dia serve para duas cidades ao mesmo tempo.',
    works: (time, home) => `Às ${time} em ${home}, dá para falar com todos.`,
    fails: (time, home, cities) => `Às ${time} em ${home}, está fora de hora em ${list(cities)}.`,
    moreCities: (count) => `mais ${count}`,
  },

  day: {
    label: 'Dia do quadro',
    previous: 'Dia anterior',
    next: 'Próximo dia',
    today: 'Hoje',
    backToNow: 'Voltar para agora',
    limit: 'O quadro vai até dez anos para cada lado.',
    pick: 'Escolher uma data',
    delta: { yesterday: 'ontem', today: 'hoje', tomorrow: 'amanhã' },
  },

  board: {
    label: 'Suas cidades',
    hoursOf: (city) => `Horas de ${city}`,
    ruler: (city) => `Hora para comparar, em ${city}`,
    home: 'sua cidade',
    band: {
      work: 'expediente',
      edge: 'quase expediente',
      off: 'fora do expediente',
      night: 'madrugada',
    },
    hour: (hour, band) => `${hour}, ${band}`,
    shared: 'serve para todos',
    now: 'agora',
    open: (city) => `${city}: detalhes e opções`,
    sameHour: 'mesma hora',
    clockChange: (days) =>
      days === 0
        ? 'o relógio muda hoje'
        : days === 1
          ? 'o relógio muda amanhã'
          : `o relógio muda em ${days} dias`,
    unknownZone: 'Este fuso não está na nossa tabela. Escolha a cidade de novo.',
    doubtful: 'Seu navegador mostra outra hora aqui. Confira antes de confiar.',
    visitor: 'Fora do seu quadro',
    addVisitor: 'Adicionar',
    unknownHome:
      'Não conhecemos o fuso da sua cidade, então as horas do topo estão em UTC, o horário de referência.',
    empty: 'Com quais cidades você fala?',
    emptyHint: 'Digite uma lá em cima ou comece por uma destas:',
    skipped: (time, city) =>
      `Nesse dia, o relógio de ${city} pula as ${time}. Esta é a hora logo depois.`,
    twice: (time, city) => `Nesse dia, ${time} acontece duas vezes em ${city}. Esta é a primeira.`,
    seeSecond: 'Ver a segunda',
  },

  notice: {
    removed: (city) => `${city} saiu do quadro.`,
    undo: 'Desfazer',
    added: (city) => `${city} entrou no quadro.`,
    problem: {
      'already-there': (city) => `${city} já está no seu quadro.`,
      full: () => 'O quadro já tem 20 cidades. Remova uma para adicionar outra.',
    },
    unsaved:
      'Este navegador não está deixando salvar. Suas cidades somem quando você fechar a aba.',
    savedShared: (count) =>
      count === 1 ? 'Uma cidade entrou no seu quadro.' : `${count} cidades entraram no seu quadro.`,
    nothingNew: 'Seu quadro já tinha todas.',
  },

  preview: {
    title: 'Alguém compartilhou estas cidades com você',
    body: 'Seu quadro continua guardado. Este é só uma prévia.',
    save: 'Adicionar ao meu quadro',
    leave: 'Ir para o meu quadro',
  },
};
