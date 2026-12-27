// Chrome tells a page when it can be installed, and lets it ask with one tap. It tells it only once, soon after
// loading, so it is kept here until the person opens "Put the app on your phone". Safari never does.

type InstallEvent = Event & { prompt(): Promise<{ outcome: "accepted" | "dismissed" }> };

let waiting: InstallEvent | null = null;
const listeners = new Set<() => void>();
const set = (event: InstallEvent | null) => {
  waiting = event;
  for (const listener of listeners) listener();
};

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // no banner while somebody is working
    set(event as InstallEvent);
  });
  window.addEventListener("appinstalled", () => set(null));
}

/** For useSyncExternalStore. */
export const installPrompt = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  isReady: () => waiting !== null,
  /** Lets the browser ask; true when the person said yes. */
  async ask(): Promise<boolean> {
    const event = waiting;
    if (!event) return false;
    set(null); // it can be used once
    return (await event.prompt()).outcome === "accepted";
  },
};
