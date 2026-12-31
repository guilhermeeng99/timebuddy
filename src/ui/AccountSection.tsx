import { useEffect, useState } from 'react';
import { savedName } from '../board/board';
import { panelText } from '../text/panels';
import { Button } from './controls';
import { Section } from './fields';
import { focusIfLost, focusLater } from './focus-later';
import { Leftovers } from './Leftovers';
import { CONTENT_ID } from './Notices';
import { Question } from './Question';
import { useAccount, useServices } from './services';

const TITLE_ID = 'account-title';
const SIGN_OUT_ID = 'sign-out';
const DELETE_ID = 'delete-account';

export function AccountSection() {
  const { account } = useServices();
  const { status, problem, newcomer, leaving, leftovers } = useAccount();
  const waiting = leftovers.length;
  // Any of these may take away the button that had the focus, also by itself.
  // biome-ignore lint/correctness/useExhaustiveDependencies: they say when to look, and nothing is read from them
  useEffect(() => focusIfLost(TITLE_ID), [status, newcomer, leaving, waiting]);
  return (
    <Section title={panelText.account.title} titleId={TITLE_ID}>
      {status === 'signed-in' && <SignedIn />}
      {status === 'checking' && <p className="text-ink-soft">{panelText.account.checking}</p>}
      {status === 'signed-out' && newcomer && <Newcomer email={newcomer.email} />}
      {status === 'signed-out' && !newcomer && (
        <>
          <p className="text-ink-soft">{panelText.account.why}</p>
          <Button look="solid" onClick={() => void account.signIn()}>
            {panelText.account.signIn}
          </Button>
        </>
      )}
      <p role="alert" className="font-semibold empty:hidden">
        {problem && panelText.account.problem[problem]}
      </p>
    </Section>
  );
}

/** The board here is of whoever was signed in before, and may exist nowhere else. */
function Newcomer({ email }: { email: string }) {
  const { account } = useServices();
  return (
    <Question
      title={panelText.account.replaceTitle}
      confirm={panelText.account.replaceConfirm}
      onConfirm={account.replaceBoard}
      onCancel={() => void account.keepBoard()}
    >
      <p>{panelText.account.replaceBody(email)}</p>
    </Question>
  );
}

function SignedIn() {
  const { user, sync } = useAccount();
  return (
    <>
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="grid size-11 shrink-0 place-items-center rounded-full bg-brand font-bold text-on-shared-hour text-lg"
        >
          {(user?.name || user?.email || '?').charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold">{user?.name || user?.email}</p>
          {user?.name && <p className="truncate text-ink-soft text-sm">{user.email}</p>}
        </div>
      </div>
      <p role="status" className="text-ink-soft">
        {panelText.account.sync[sync]}
      </p>
      <Leftovers />
      <SignOut />
      <DeleteAccount />
    </>
  );
}

/** For an answer that comes after the person has closed the settings. */
function useTellIfClosed() {
  const { view } = useServices();
  return (said: string) => {
    if (view.getState().panel?.kind === 'settings') return;
    const run = () => {
      // The button leaves with its notice, and closing the settings gives the focus back to
      // whatever had it.
      document.getElementById(CONTENT_ID)?.focus({ preventScroll: true });
      view.setState({ panel: { kind: 'settings' } });
    };
    view.setState({ notice: { text: said, action: { label: panelText.settings.title, run } } });
  };
}

/** Signing out empties this browser, so it asks first when that would lose something. */
function SignOut() {
  const { account } = useServices();
  const { leaving, sync } = useAccount();
  const tellIfClosed = useTellIfClosed();
  const leave = async (losingChanges: boolean) => {
    const hasLeft = await account.signOut({ losingChanges });
    if (hasLeft) focusLater(TITLE_ID);
    else tellIfClosed(panelText.account.unsentNotice);
  };
  const stay = () => {
    account.stay();
    focusLater(SIGN_OUT_ID);
  };
  if (leaving === 'asking') {
    return (
      <Question
        title={panelText.account.unsentTitle}
        confirm={panelText.account.unsentConfirm}
        onConfirm={() => leave(true)}
        onCancel={stay}
      >
        <WhatIsLost />
      </Question>
    );
  }
  return (
    <>
      <Button
        id={SIGN_OUT_ID}
        aria-disabled={leaving !== null}
        onClick={() => leaving === null && void leave(false)}
      >
        {leaving === 'sending' ? panelText.account.working : panelText.account.signOut}
      </Button>
      {sync !== 'only-here' && (
        <p className="-mt-1 text-ink-soft text-sm">{panelText.account.signOutHint}</p>
      )}
    </>
  );
}

function WhatIsLost() {
  const { sync, leftovers } = useAccount();
  const cities = leftovers.map((city) => savedName(city));
  return (
    <>
      {(sync !== 'idle' || !cities.length) && <p>{panelText.account.unsentBody}</p>}
      {cities.length > 0 && <p>{panelText.account.unsentLeftovers(cities)}</p>}
    </>
  );
}

function DeleteAccount() {
  const { account } = useServices();
  const { leaving } = useAccount();
  const tellIfClosed = useTellIfClosed();
  const [isAsking, setAsking] = useState(false);
  const remove = async () => {
    await account.deleteAccount();
    const { status, problem } = account.getState();
    if (status === 'signed-out') focusLater(TITLE_ID);
    if (problem) tellIfClosed(panelText.account.problem[problem]);
  };
  const stay = () => {
    setAsking(false);
    focusLater(DELETE_ID);
  };
  if (isAsking) {
    return (
      <Question
        title={panelText.account.removeTitle}
        confirm={panelText.account.removeConfirm}
        onConfirm={remove}
        onCancel={stay}
      >
        <p>{panelText.account.removeBody}</p>
      </Question>
    );
  }
  return (
    <button
      id={DELETE_ID}
      type="button"
      aria-disabled={leaving !== null}
      className="min-h-11 justify-self-start text-left font-semibold underline underline-offset-4"
      onClick={() => leaving === null && setAsking(true)}
    >
      {leaving === 'deleting' ? panelText.account.working : panelText.account.remove}
    </button>
  );
}
