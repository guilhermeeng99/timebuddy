/** What the account needs to know about the tab, so a test can play the browser. */
export interface Page {
  isOnline(): boolean;
  /** Returns how to stop listening. */
  on(event: 'hidden' | 'visible' | 'online', listener: () => void): () => void;
  /** Another tab changed a key, null being all of them at once. */
  onStorage(listener: (key: string | null) => void): () => void;
}

export function browserPage(): Page {
  return {
    isOnline: () => navigator.onLine,
    on(event, listener) {
      const [target, name] = event === 'online' ? [window, event] : [document, 'visibilitychange'];
      const heard = () => {
        if (event === 'online' || document.visibilityState === event) listener();
      };
      target.addEventListener(name, heard);
      return () => target.removeEventListener(name, heard);
    },
    onStorage(listener) {
      const heard = (event: StorageEvent) => listener(event.key);
      window.addEventListener('storage', heard);
      return () => window.removeEventListener('storage', heard);
    },
  };
}
