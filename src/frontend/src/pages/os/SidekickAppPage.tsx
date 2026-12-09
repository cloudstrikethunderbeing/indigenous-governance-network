import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

/**
 * The legacy Nation Sidekick page at /os/sidekick is retired. The Living Canvas
 * at /os is the single conversation surface, so this route redirects there
 * instead of rendering a second conversation renderer. It keeps the route
 * reachable for every existing link, bookmark and dock entry.
 */
export default function SidekickAppPage() {
  const navigate = useNavigate();

  useEffect(() => {
    void navigate({ to: "/os", replace: true });
  }, [navigate]);

  return (
    <div
      data-ocid="sidekick.redirecting"
      aria-live="polite"
      className="flex min-h-[60vh] items-center justify-center px-4 text-center text-sm text-[oklch(var(--living-muted))]"
    >
      Opening the Living Canvas…
    </div>
  );
}
