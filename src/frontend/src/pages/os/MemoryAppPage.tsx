import OsAppPage from "@/components/os/OsAppPage";
import MemoryControls from "@/components/os/living/MemoryControls";
import { getWindowMode, setWindowMode } from "@/hooks/useWindowState";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Lock, ShieldCheck, Users } from "lucide-react";
import { useEffect } from "react";

/**
 * Memory settings: four independent retention switches, the evolving Living
 * Profile and the private People section, through the same MemoryControls the
 * Living surface uses, so every screen reads and writes one record and always
 * agrees.
 */

const GUARANTEES = [
  {
    Icon: ShieldCheck,
    title: "Memory never grants permission",
    body: "Remembering a fact can never grant a permission, change a role or alter governance state.",
  },
  {
    Icon: Users,
    title: "No one else can read this",
    body: "Your profile is bound to your identity. Another person or Nation can never read it.",
  },
  {
    Icon: Lock,
    title: "You stay in control",
    body: "Inspect, correct, export, clear or switch off any part of memory at any time.",
  },
];

export default function MemoryAppPage() {
  const { isAuthenticated } = useInternetIdentity();

  // Opening this screen always reveals its window; a window left minimized
  // elsewhere would otherwise render this page invisible though it mounted.
  useEffect(() => {
    if (getWindowMode("living-profile") === "minimized") {
      setWindowMode("living-profile", "open");
    }
  }, []);

  return (
    <OsAppPage appKey="living-profile">
      <div
        data-ocid="memory.page"
        className="mx-auto w-full max-w-3xl space-y-5"
      >
        <header className="space-y-1">
          <h1 className="font-display text-xl font-semibold text-[oklch(var(--living-foreground))]">
            Memory
          </h1>
          <p className="text-sm text-[oklch(var(--living-muted))]">
            Choose what is kept, and see everything Kin knows about you — where
            it came from and when it changed.
          </p>
        </header>

        <MemoryControls signedIn={isAuthenticated} />

        <section
          data-ocid="memory.guarantees.panel"
          aria-label="What memory can and cannot do"
          className="grid gap-3 sm:grid-cols-3"
        >
          {GUARANTEES.map(({ Icon, title, body }) => (
            <div
              key={title}
              className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.6)] p-3"
            >
              <Icon
                className="size-5 text-[oklch(var(--living-cyan))]"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-semibold text-[oklch(var(--living-foreground))]">
                {title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
                {body}
              </p>
            </div>
          ))}
        </section>
      </div>
    </OsAppPage>
  );
}
