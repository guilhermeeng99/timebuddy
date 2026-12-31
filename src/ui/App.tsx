import { Settings2, Share2 } from 'lucide-react';
import { useEffect } from 'react';
import { saveCity, savedName } from '../board/board';
import { cityByCode } from '../cities/catalog';
import { zones } from '../time/zone-table';
import { AskBox } from './AskBox';
import { Board } from './Board';
import { Button } from './controls';
import icon from './icon.svg';
import { Legend } from './Legend';
import { CONTENT_ID, NoticeBar, PreviewBanner, UnsavedWarning } from './Notices';
import { Summary } from './Summary';
import {
  useAccount,
  useBoard,
  useLanguage,
  usePreferences,
  useServices,
  useText,
  useView,
} from './services';
import { useAddCity } from './use-add-city';
import { usePanels } from './use-panels';

const WIDTH = 'mx-auto max-w-[1400px] px-4 sm:px-8';

export function App() {
  useDocument();
  const hasLeftovers = useAccount().leftovers.length > 0;
  const panel = useView((view) => view.panel);
  const panels = usePanels(panel, hasLeftovers);
  return (
    <>
      <header className="bg-bar pt-4 pb-3 text-on-bar sm:pt-5">
        <div className={WIDTH}>
          <TopBar />
          <div className="mt-3">
            <Summary />
          </div>
        </div>
      </header>
      <main
        id={CONTENT_ID}
        tabIndex={-1}
        className={`${WIDTH} grid gap-4 py-4 pb-28 outline-none sm:py-6`}
      >
        <PreviewBanner />
        <UnsavedWarning />
        {hasLeftovers && panels && <panels.Leftovers />}
        <UnknownHome />
        <Board />
        <FirstCities />
        <Legend />
      </main>
      {panels && panel?.kind === 'city' && <panels.CityPanel cityKey={panel.key} />}
      {panels && panel?.kind === 'settings' && <panels.SettingsPanel />}
      {panels && panel?.kind === 'share' && <panels.SharePanel />}
      <NoticeBar />
    </>
  );
}

function TopBar() {
  const text = useText();
  const { view } = useServices();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <h1 className="flex items-center gap-2.5 font-bold text-xl tracking-tight">
        <img src={icon} alt="" width="38" height="38" />
        TimeBuddy
      </h1>
      <div className="order-last flex w-full lg:order-none lg:mx-auto lg:w-auto lg:max-w-xl lg:flex-1">
        <AskBox />
      </div>
      <div className="ml-auto flex gap-2 lg:ml-0">
        <Button look="bar" onClick={() => view.setState({ panel: { kind: 'share' } })}>
          <Share2 size={18} aria-hidden />
          <span className="max-sm:sr-only">{text.bar.share}</span>
        </Button>
        <Button look="bar" onClick={() => view.setState({ panel: { kind: 'settings' } })}>
          <Settings2 size={18} aria-hidden />
          <span className="max-sm:sr-only">{text.bar.settings}</span>
        </Button>
      </div>
    </div>
  );
}

/** The language and the theme belong to the whole page, not to a component. */
function useDocument(): void {
  const language = useLanguage();
  const { theme } = usePreferences();
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && system.matches);
      const page = document.documentElement;
      page.dataset.theme = isDark ? 'dark' : 'light';
      // The browser's own bar continues ours.
      const bar = getComputedStyle(page).getPropertyValue('--bar').trim();
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', bar);
    };
    apply();
    system.addEventListener('change', apply);
    return () => system.removeEventListener('change', apply);
  }, [theme]);
}

function UnknownHome() {
  const text = useText();
  const { home } = useBoard();
  if (zones.has(home.zoneId)) return null;
  return (
    <p className="rounded-3xl border border-line bg-surface px-5 py-3">{text.board.unknownHome}</p>
  );
}

const SUGGESTED = [
  'sao-paulo',
  'new-york',
  'lisbon',
  'london',
  'dubai',
  'mumbai',
  'tokyo',
  'sydney',
];

/** Until there is a second city there is nothing to compare, so this offers some. */
function FirstCities() {
  const text = useText();
  const language = useLanguage();
  const board = useBoard();
  const addCity = useAddCity();
  const isPreview = useView((view) => view.preview !== null);
  // These buttons add to the person's own board, which a preview hides.
  if (board.cities.length || isPreview) return null;
  const offered = SUGGESTED.map(cityByCode)
    .filter((city) => city !== null)
    .filter(({ code }) => code !== board.home.key);
  return (
    <section className="py-2">
      <h2 className="font-bold text-2xl tracking-tight">{text.board.empty}</h2>
      <p className="mt-1 mb-4 text-ink-soft">{text.board.emptyHint}</p>
      <div className="flex flex-wrap gap-2.5">
        {offered.map(saveCity).map((city) => (
          <Button key={city.key} onClick={() => addCity(city, true)}>
            {savedName(city, language)}
          </Button>
        ))}
      </div>
    </section>
  );
}
