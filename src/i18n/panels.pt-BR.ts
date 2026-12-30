import type { PanelMessages } from './panels.en';
import { list } from './pt-BR';
import { toCity } from './pt-grammar';

export const panelsPtBR: PanelMessages = {
  city: {
    now: (time, day) => `${time}, ${day}`,
    offset: 'Em relação ao UTC',
    difference: (home) => `Em relação ${toCity(home)}`,
    nextChange: 'Próxima mudança do relógio',
    noChange: 'Nenhuma nos próximos 12 meses',
    change: (date, forward, size) => `${date}: ${forward ? 'adianta' : 'atrasa'}\u00a0${size}`,
    size: (minutes) => (minutes % 60 ? `${minutes} min` : `${minutes / 60}h`),
    nickname: 'Apelido da linha',
    nicknameHint: 'Por exemplo, com quem você fala lá. Ele não vai nos links que você compartilha.',
    up: 'Subir',
    down: 'Descer',
    makeHome: 'Usar como minha cidade',
    remove: 'Remover do quadro',
    replace: 'Escolher a cidade de novo',
    replaceHint: 'Guardamos esta linha porque não conhecemos o fuso dela. Escolha a cidade certa:',
    nothing: (typed) => `Nada encontrado para “${typed}”. Tente uma cidade ou um país.`,
  },

  settings: {
    title: 'Ajustes',
    theme: 'Tema',
    themes: { light: 'Claro', dark: 'Escuro', system: 'Do sistema' },
    language: 'Idioma',
    languages: { system: 'Do navegador', 'pt-BR': 'Português', en: 'English' },
    clock: 'Relógio',
    clocks: { h24: '15:00', h12: '3:00 PM' },
    seconds: 'Mostrar segundos',
    working: 'Expediente',
    workingHint: 'O mesmo para todas as cidades, cada uma no próprio relógio.',
    from: 'Das',
    until: 'às',
    about: 'Sobre',
    zones: (release, date) => `Regras de fuso ${release}, conferidas em ${date}.`,
    zonesOld: 'Já faz um tempo, então também comparamos suas cidades com o navegador.',
  },

  account: {
    title: 'Conta',
    why: 'Entre para ter as mesmas cidades em outros aparelhos. Você não precisa de conta para usar o TimeBuddy.',
    signIn: 'Entrar com o Google',
    checking: 'Procurando sua conta…',
    sync: {
      idle: 'Suas cidades estão salvas na sua conta.',
      syncing: 'Salvando…',
      offline: 'Sem conexão. Salvamos quando ela voltar.',
      failed: 'Não deu para salvar na sua conta. Suas cidades estão seguras neste navegador.',
    },
    signOut: 'Sair',
    signOutHint: 'Suas cidades saem deste navegador e continuam na sua conta.',
    unsentTitle: 'Sair sem salvar?',
    unsentBody:
      'Suas últimas mudanças ainda não chegaram à sua conta. Se você sair agora, elas se perdem.',
    unsentConfirm: 'Sair mesmo assim',
    working: 'Um momento…',
    remove: 'Excluir conta',
    removeTitle: 'Excluir sua conta?',
    removeBody:
      'Isso apaga suas cidades e seus ajustes da sua conta e deste navegador. Não dá para desfazer.',
    removeConfirm: 'Excluir de vez',
    leftovers: (cities) =>
      cities.length === 1
        ? `${cities[0]} estava só neste navegador.`
        : `${list(cities)} estavam só neste navegador.`,
    addLeftovers: 'Adicionar ao quadro',
    dismissLeftovers: 'Deixar de fora',
    problem: {
      'popup-blocked':
        'O navegador bloqueou a janela do Google. Permita pop-ups neste site e tente de novo.',
      'popup-closed': 'A janela do Google fechou antes de você entrar.',
      offline: 'Sem conexão. Tente de novo quando ela voltar.',
      unauthorized: 'O Google não permitiu entrar a partir deste endereço.',
      'needs-recent-login':
        'Para excluir a conta, o Google precisa que você entre de novo. Tente mais uma vez.',
      unknown: 'Algo deu errado. Tente de novo daqui a pouco.',
    },
  },

  share: {
    title: 'Compartilhar',
    now: 'Você não escolheu uma hora, então vale o momento atual.',
    link: 'Link',
    linkHint: 'Abre com suas cidades e a hora que você escolheu. Os apelidos ficam de fora.',
    linkHintNow: 'Abre com suas cidades, na hora de quem abrir.',
    copyLink: 'Copiar link',
    text: 'Texto',
    copyText: 'Copiar horários',
    copied: 'Copiado',
    copyFailed: 'O navegador não deixou copiar. Selecione o texto e copie manualmente.',
    calendar: 'Agenda',
    eventTitle: 'Título',
    eventDefault: 'Reunião',
    duration: 'Duração',
    minutes: (minutes) =>
      minutes < 60
        ? `${minutes} min`
        : minutes % 60
          ? `${Math.floor(minutes / 60)}h${minutes % 60}`
          : `${minutes / 60}h`,
    google: 'Google Agenda',
    file: 'Arquivo .ics',
    lineDay: (city, time, day) => `${city}: ${time} (${day})`,
  },
};
