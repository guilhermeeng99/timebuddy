import type { Messages } from './en';
import {
  atTime,
  capitalized,
  forCity,
  fromTime,
  inCity,
  ofCity,
  theTime,
  verbFor,
} from './pt-grammar';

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
    moment: (time, city) => `Ver ${time} ${inCity(city)}`,
    momentHere: (time, day, home) => `${time}, ${day}, ${inCity(home)}`,
    add: (city) => `Adicionar ${city}`,
    show: (city) => `Ir ${forCity(city)}`,
    compare: (city) => `Comparar com ${city}`,
    alreadyThere: 'Já no seu quadro',
    onScreen: 'Já na tela',
    now: 'Voltar para agora',
    nothing: (typed) =>
      `Nada encontrado para “${typed}”. Tente uma cidade, um país ou “15h em Lisboa”.`,
    impossible: (typed) => `“${typed}” não existe. Confira a hora ou a data.`,
  },

  summary: {
    alone: 'Digite uma cidade para comparar as horas.',
    shared: (spans, home) => `Dá para falar com todos ${list(spans)}, no horário ${ofCity(home)}.`,
    span: (from, until) => `${fromTime(from)} ${atTime(until)}`,
    best: (from, until, count, total) =>
      `Nenhuma hora serve para todos. A melhor é ${fromTime(from)} ${atTime(until)}, com ${count} de ${total} cidades.`,
    noneAtAll: 'Nenhuma hora deste dia serve para duas cidades ao mesmo tempo.',
    works: (time, home) => `${capitalized(atTime(time))} ${inCity(home)}, dá para falar com todos.`,
    fails: (time, home, cities) =>
      `${capitalized(atTime(time))} ${inCity(home)}, fora do expediente: ${list(cities)}.`,
    moreCities: (count) => `mais\u00a0${count}`,
    without: (cities) => `Sem contar ${list(cities)}.`,
  },

  day: {
    label: 'Dia do quadro',
    previous: 'Dia anterior',
    next: 'Próximo dia',
    backToNow: 'Voltar para agora',
    limit: 'O quadro vai até dez anos para cada lado.',
    pick: 'Escolher uma data',
    delta: { yesterday: 'ontem', tomorrow: 'amanhã' },
  },

  board: {
    label: 'Suas cidades',
    sharedLabel: 'Cidades compartilhadas',
    hoursOf: (city) => `Horas ${ofCity(city)}`,
    ruler: (city) => `Hora para comparar, ${inCity(city)}`,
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
    clockChanged: 'o relógio mudou hoje',
    clockChangeOn: (date) => `o relógio muda em ${date}`,
    clockChangeThatDay: 'o relógio muda neste dia',
    unknownZone: 'Este fuso não está na nossa tabela. Escolha a cidade de novo.',
    doubtful: 'Seu navegador mostra outra hora aqui. Confira antes de confiar.',
    visitor: 'Fora do seu quadro',
    justToCompare: 'Só para comparar',
    addVisitor: 'Adicionar',
    unknownHome:
      'Não conhecemos o fuso da sua cidade, então as horas do topo estão em UTC, o horário de referência.',
    empty: 'Com quais cidades você fala?',
    emptyHint: 'Digite uma lá em cima ou comece por uma destas:',
    skipped: (time, city) => `Nesse dia, o relógio ${ofCity(city)} pula ${theTime(time)}.`,
    hourAfter: 'Esta é a hora logo depois.',
    twice: (time, city) =>
      `Nesse dia, ${time} acontece duas vezes ${inCity(city)}. Esta é a primeira.`,
    seeSecond: 'Ver a segunda',
  },

  notice: {
    removed: (city) => `${city} ${verbFor(city, 'saiu', 'saíram')} do quadro.`,
    undo: 'Desfazer',
    added: (city) => `${city} ${verbFor(city, 'entrou', 'entraram')} no quadro.`,
    problem: {
      'already-there': (city) => `${city} já ${verbFor(city, 'está', 'estão')} no seu quadro.`,
      full: () => 'O quadro já tem 20 cidades além da sua. Remova uma para adicionar outra.',
    },
    unsaved:
      'Este navegador não está deixando salvar. Suas cidades somem quando você fechar a aba.',
    savedShared: (count) =>
      count === 1 ? 'Uma cidade entrou no seu quadro.' : `${count} cidades entraram no seu quadro.`,
    noRoom: ([first = '', ...others]) =>
      `Não ${others.length ? 'couberam' : verbFor(first, 'coube', 'couberam')} ${list([first, ...others])}: o limite é de 20 cidades além da sua.`,
    nothingNew: 'Seu quadro já tinha todas.',
    brokenLink: 'Este link veio incompleto. Peça para mandarem de novo.',
    notLoaded: 'Não deu para abrir. Confira sua conexão e recarregue a página.',
  },

  preview: {
    title: 'Alguém compartilhou estas cidades com você',
    body: 'Seu quadro continua guardado. Este é só uma prévia.',
    save: 'Adicionar ao meu quadro',
    leave: 'Ir para o meu quadro',
  },
};
