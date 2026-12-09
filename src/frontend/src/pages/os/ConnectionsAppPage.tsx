import OsAppPage from "@/components/os/OsAppPage";
import ConnectionsPanel from "@/components/os/living/ConnectionsPanel";
import { getWindowMode, setWindowMode } from "@/hooks/useWindowState";
import { useEffect } from "react";

/**
 * The connections screen: connect, review permissions, and disconnect or
 * revoke external accounts securely.
 *
 * Opening this screen always reveals its window. Window mode is remembered
 * per session, so a window left minimized elsewhere would otherwise render
 * this page invisible (opacity 0, aria-hidden) even though it mounted.
 */
export default function ConnectionsAppPage() {
  useEffect(() => {
    if (getWindowMode("connections") === "minimized") {
      setWindowMode("connections", "open");
    }
  }, []);

  return (
    <OsAppPage appKey="connections">
      <div className="mx-auto w-full max-w-2xl">
        <header className="mb-4">
          <h1 className="font-display text-xl font-semibold tracking-tight text-[oklch(var(--living-foreground))]">
            Connections
          </h1>
          <p className="mt-1 text-sm text-[oklch(var(--living-muted))]">
            Link your own accounts so the Sidekick can help with them — on your
            terms, and revocable at any time.
          </p>
        </header>
        <ConnectionsPanel />
      </div>
    </OsAppPage>
  );
}
