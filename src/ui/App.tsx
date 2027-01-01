import { useEffect } from 'react';
import { text } from '../text/app';
import { zones } from '../time/zone-table';
import { Board } from './Board';
import { Legend } from './Legend';
import { CONTENT_ID, NoticeBar, PreviewBanner, UnsavedWarning } from './Notices';
import { SkyHeader } from './SkyHeader';
import { useAccount, useBoard, usePreferences, useView } from './services';
import { usePanels } from './use-panels';

export function App() {
  usePageTheme();
  const hasLeftovers = useAccount().leftovers.length > 0;
  const isAlone = !useBoard().cities.length;
  const panel = useView((view) => view.panel);
  const panels = usePanels(panel, hasLeftovers || isAlone);
  return (
    <div className="page">
      <SkyHeader />
      <main id={CONTENT_ID} tabIndex={-1} className="grid grid-cols-1 gap-3 pb-28 outline-none">
        <PreviewBanner />
        <UnsavedWarning />
        {hasLeftovers && panels && <panels.Leftovers />}
        <UnknownHome />
        <Board />
        {isAlone && panels && <panels.FirstCities />}
        {/* Under them, so it waits for them and does not jump when they come. */}
        {(!isAlone || panels) && <Legend />}
      </main>
      {panels && panel?.kind === 'city' && <panels.CityPanel cityKey={panel.key} />}
      {panels && panel?.kind === 'home' && <panels.HomePanel />}
      {panels && panel?.kind === 'settings' && <panels.SettingsPanel />}
      {panels && panel?.kind === 'share' && <panels.SharePanel />}
      <NoticeBar />
    </div>
  );
}

/** The theme belongs to the whole page, not to a component. */
function usePageTheme(): void {
  const { theme } = usePreferences();
  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && system.matches);
      const page = document.documentElement;
      page.dataset.theme = isDark ? 'dark' : 'light';
      // The browser's own bar continues the page, and the sky is a tile on it.
      const canvas = getComputedStyle(page).getPropertyValue('--canvas').trim();
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', canvas);
    };
    apply();
    system.addEventListener('change', apply);
    return () => system.removeEventListener('change', apply);
  }, [theme]);
}

function UnknownHome() {
  const { home } = useBoard();
  if (zones.has(home.zoneId)) return null;
  return <p className="tile px-5 py-3">{text.board.unknownHome}</p>;
}
