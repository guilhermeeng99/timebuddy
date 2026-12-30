import type { Messages } from '../i18n/en';
import icon from './icon.svg';

export function App({ text }: { text: Messages }) {
  return (
    <>
      <header className="bg-bar text-on-bar">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-4 sm:px-8">
          <img src={icon} alt="" width="40" height="40" />
          <span className="font-bold text-xl tracking-tight">TimeBuddy</span>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8">
        <div className="rounded-3xl border border-line bg-surface p-6 sm:p-10">
          <h1 className="font-bold text-2xl tracking-tight">{text.app.comingTitle}</h1>
          <p className="mt-2 text-ink-soft text-lg">{text.app.comingBody}</p>
        </div>
      </main>
    </>
  );
}
