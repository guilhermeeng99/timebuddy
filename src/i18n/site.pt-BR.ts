import type { SiteMessages } from './site.en';

export const sitePtBR: SiteMessages = {
  meta: {
    title: 'TimeBuddy: ache a hora boa para todo mundo',
    description:
      'Relógio mundial, comparação e conversor de fusos numa tela só. Veja quando dá para falar com todo mundo. De graça, sem anúncios e sem precisar de conta.',
    imageAlt:
      'TimeBuddy: que hora é boa para todo mundo? Uma fileira de pontos, um por hora, que crescem no expediente.',
  },

  otherLanguage: { name: 'English', offer: 'Read in English' },
  open: 'Abrir o TimeBuddy',
  openShort: 'Abrir o app',
  free: 'De graça, sem anúncios e sem precisar de conta.',

  hero: {
    title: 'Que hora é boa para todo mundo?',
    body: 'Coloque suas cidades numa tela só. Cada ponto é uma hora. Ele cresce no expediente e encolhe de madrugada.',
  },

  board: {
    label: 'O quadro',
    you: 'Você',
    youNote: 'onde você está',
    yourTime: 'no seu horário',
    cityTime: (city) => `no horário de ${city}`,
    span: (from, until) => `entre ${from} e ${until}`,
    shared: (span, whose) => `Dá para falar com todo mundo ${span}, ${whose}.`,
    best: (span, whose, count, total) =>
      `Hoje nenhuma hora serve para todo mundo. A melhor é ${span}, ${whose}, com ${count} de ${total} cidades.`,
    works: (spans, whose) => `Neste dia, no expediente ${spans.join(' e ')}, ${whose}.`,
    sameHour: 'mesma hora',
    yesterday: 'ontem',
    tomorrow: 'amanhã',
    liveNote:
      'Ao vivo, a partir de onde você está. Aqui o expediente é das 9h às 17h. No app, você escolhe o seu.',
    liveNoteElsewhere: 'Ao vivo. Aqui o expediente é das 9h às 17h. No app, você escolhe o seu.',
    exampleNote:
      'Um exemplo, num dia de janeiro, com expediente das 9h às 17h. No app, você escolhe o seu.',
  },

  ways: {
    title: 'Uma tela só resolve',
    look: {
      title: 'É só olhar',
      body: 'É um relógio mundial. Cada cidade mostra a hora de lá, e um ponteiro vermelho marca o agora.',
      example: 'Um exemplo, num dia de janeiro.',
    },
    pick: {
      title: 'Escolha uma hora',
      body: 'Aí ele compara. Toque em qualquer ponto e veja que horas serão em cada cidade, com os minutos certos.',
    },
    type: {
      title: 'Ou digite',
      body: 'Ele também converte. Escreva “15h em Lisboa” ou “amanhã 9h em Tóquio” e a tela inteira vai para essa hora.',
      typed: '15h em Lisboa',
    },
  },

  dots: {
    title: 'Quanto maior o ponto, melhor a hora',
    body: 'Um dia inteiro, com a meia-noite no alto. Você lê pelo tamanho, não pela cor.',
    midnight: 'meia-noite',
    noon: 'meio-dia',
    work: { name: 'Expediente', body: 'Grande, com a hora dentro. É a melhor hora para ligar.' },
    edge: { name: 'Quase', body: 'Uma hora antes ou depois. Costuma ter alguém por perto.' },
    off: { name: 'Fora do expediente', body: 'A pessoa está acordada, mas no tempo livre dela.' },
    night: { name: 'Madrugada', body: 'Um anel vazio. Deixe dormir.' },
    shared: {
      name: 'Serve para todos',
      body: 'Amarelo, no alto do quadro. É a primeira coisa que você vê.',
    },
    hours: 'Das 9h às 17h é só o ponto de partida. Quem define o expediente é você.',
  },

  care: {
    title: 'Fuso horário é complicado. Deixe com a gente.',
    half: {
      title: 'A meia hora fica no lugar certo',
      body: (here, there) =>
        `Quando são ${here} em São Paulo, são ${there} em Mumbai. Por isso a linha inteira anda meio passo para o lado, e nada é arredondado.`,
    },
    change: {
      title: 'O relógio vai mudar? Você fica sabendo antes',
      body: 'Quando uma cidade está para adiantar ou atrasar o relógio, a linha dela diz quantos dias faltam.',
    },
    rules: {
      title: 'Regras de fuso conferidas todo dia',
      body: 'Os governos mudam essas regras, às vezes em cima da hora. Todo dia conferimos as nossas com a IANA, a organização que cuida delas.',
      inUse: (release, date) => `Em uso: versão ${release}, confirmada em ${date}.`,
    },
  },

  send: {
    title: 'Mande a hora já convertida',
    link: 'Um link que abre com as suas cidades e a hora que você escolheu.',
    text: 'Os horários em texto, prontos para colar na conversa.',
    calendar: 'Um evento para o Google Agenda, ou um arquivo .ics para qualquer outra agenda.',
  },

  keep: {
    title: 'Suas cidades ficam com você',
    browser: 'Guarde até 20, além da sua. Elas ficam salvas no seu navegador.',
    account: 'Quer as mesmas cidades em outro aparelho? Entre com o Google, só se você quiser.',
    choices: 'Em português e em inglês. Claro e escuro.',
  },

  closing: { title: 'Com quais cidades você fala?' },
  footer: { label: 'Em outros lugares', code: 'Código-fonte' },

  cities: {
    dubai: 'Dubai',
    lisbon: 'Lisboa',
    london: 'Londres',
    mumbai: 'Mumbai',
    nairobi: 'Nairóbi',
    'new-york': 'Nova York',
    'sao-paulo': 'São Paulo',
    singapore: 'Singapura',
    'st-johns': "St. John's",
    sydney: 'Sydney',
    tokyo: 'Tóquio',
  },
};
