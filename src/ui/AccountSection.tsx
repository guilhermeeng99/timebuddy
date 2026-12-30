import { useState } from 'react';
import { Button } from './controls';
import { Section } from './fields';
import { Leftovers } from './Leftovers';
import { usePanelText } from './panel-text';
import { useAccount, useServices } from './services';

export function AccountSection() {
  const text = usePanelText();
  const { account } = useServices();
  const { status, problem } = useAccount();
  return (
    <Section title={text.account.title}>
      {status === 'signed-in' && <SignedIn />}
      {status === 'checking' && <p className="text-ink-soft">{text.account.checking}</p>}
      {status === 'signed-out' && (
        <>
          <p className="text-ink-soft">{text.account.why}</p>
          <Button look="solid" onClick={() => account.signIn()}>
            {text.account.signIn}
          </Button>
        </>
      )}
      <p role="alert" className="font-semibold empty:hidden">
        {problem && text.account.problem[problem]}
      </p>
    </Section>
  );
}

function SignedIn() {
  const text = usePanelText();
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
        {text.account.sync[sync]}
      </p>
      <Leftovers />
      <SignOut />
      <DeleteAccount />
    </>
  );
}

/** Signing out empties this browser, so it asks first when the account is behind. */
function SignOut() {
  const text = usePanelText();
  const { account } = useServices();
  const { sync } = useAccount();
  const [isAsking, setAsking] = useState(false);
  const leave = () => {
    const isStuck = sync === 'offline' || sync === 'failed';
    if (isStuck && account.hasUnsentChanges()) setAsking(true);
    else void account.signOut();
  };
  if (isAsking) {
    return (
      <Question
        title={text.account.unsentTitle}
        body={text.account.unsentBody}
        confirm={text.account.unsentConfirm}
        onConfirm={() => account.signOut()}
        onCancel={() => setAsking(false)}
      />
    );
  }
  return (
    <>
      <Button onClick={leave}>{text.account.signOut}</Button>
      <p className="-mt-1 text-ink-soft text-sm">{text.account.signOutHint}</p>
    </>
  );
}

function DeleteAccount() {
  const text = usePanelText();
  const { account } = useServices();
  const [isAsking, setAsking] = useState(false);
  if (isAsking) {
    return (
      <Question
        title={text.account.removeTitle}
        body={text.account.removeBody}
        confirm={text.account.removeConfirm}
        onConfirm={() => account.deleteAccount()}
        onCancel={() => setAsking(false)}
      />
    );
  }
  return (
    <button
      type="button"
      className="min-h-11 justify-self-start text-left font-semibold underline underline-offset-4"
      onClick={() => setAsking(true)}
    >
      {text.account.remove}
    </button>
  );
}

interface QuestionProps {
  title: string;
  body: string;
  confirm: string;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

/** Asks in place, before something that cannot be undone. */
function Question({ title, body, confirm, onConfirm, onCancel }: QuestionProps) {
  const text = usePanelText();
  const [isBusy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    await onConfirm();
    setBusy(false);
  };
  return (
    <fieldset aria-label={title} disabled={isBusy} className="rounded-3xl bg-canvas p-4">
      <h4 className="font-bold">{title}</h4>
      <p className="mt-1 mb-3">{body}</p>
      <div className="flex flex-wrap gap-2.5">
        <Button look="solid" onClick={() => void go()}>
          {isBusy ? text.account.working : confirm}
        </Button>
        <Button autoFocus onClick={onCancel}>
          {text.cancel}
        </Button>
      </div>
    </fieldset>
  );
}
