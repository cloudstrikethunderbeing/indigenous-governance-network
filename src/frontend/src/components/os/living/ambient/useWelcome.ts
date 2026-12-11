import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useMemo } from "react";

import {
  LivingProfileCategory,
  type LivingProfileFactView,
  MemorySource,
} from "@/backend";
import { useMyLivingProfile } from "@/hooks/useEngine";

/**
 * The welcome line for a signed-in person, built only from what they chose to
 * share: a name given as a preference ("Name: Ada", "Call me Ada") and one
 * place, expertise, interest or ambition. Suggested (AI-inferred) facts are
 * never used, nothing is guessed, and no name is shown when none was shared.
 */

const NAME_PATTERN =
  /^(?:my\s+)?(?:preferred\s+)?(?:name(?:\s+is)?|call\s+me)\s*[:\-–]?\s*(.{1,40})$/i;
const PLACE_PATTERN =
  /^(?:(?:lives?|based|from)\s+(?:in|at)?\s*|place\s*[:\-–]\s*)(.{2,60})$/i;

function shared(fact: LivingProfileFactView): boolean {
  return (
    fact.active &&
    fact.consent &&
    fact.source !== MemorySource.suggested &&
    fact.value.trim().length > 0
  );
}

const ADDRESSES_KIN = /\b(?:you|your|yours|kin)\b/i;
const FIRST_PERSON = /^i(?![a-z])/i;
const SCREEN_REQUEST =
  /\b(?:remove|show|open|delete|hide|close|clear|display|go\s+to|navigate|switch|start|stop|play|search)\b/i;
const MULTI_SENTENCE = /[!;]\s*\S|\.\s+\S/;

/**
 * Whether a fact value reads as a short personal fact that can be reflected
 * back, rather than a question, a request to Kin or a raw transcription.
 */
function suitable(raw: string): boolean {
  const value = raw.trim();
  return (
    value.length > 0 &&
    value.length <= 60 &&
    !value.includes("?") &&
    !value.endsWith("!") &&
    !ADDRESSES_KIN.test(value) &&
    !FIRST_PERSON.test(value) &&
    !SCREEN_REQUEST.test(value) &&
    !MULTI_SENTENCE.test(value)
  );
}

export interface Welcome {
  /** The name the person shared, or null. */
  name: string | null;
  /** A subtle reflection of one shared fact, or null. */
  reflection: string | null;
}

export function welcomeFromProfile(facts: LivingProfileFactView[]): Welcome {
  const usable = facts.filter(shared);
  let name: string | null = null;
  let place: string | null = null;
  for (const fact of usable) {
    const value = fact.value.trim();
    if (!name && fact.category === LivingProfileCategory.preference) {
      const match = NAME_PATTERN.exec(value);
      if (match) name = match[1].trim().replace(/[.!]+$/, "");
    }
    if (!place) {
      const match = PLACE_PATTERN.exec(value);
      const candidate = match?.[1].trim().replace(/\.+$/, "");
      if (candidate && suitable(candidate)) place = candidate;
    }
  }
  const pick = (category: LivingProfileCategory) =>
    usable
      .find((fact) => fact.category === category && suitable(fact.value))
      ?.value.trim()
      .replace(/\.+$/, "") ?? null;
  const ambition = pick(LivingProfileCategory.ambition);
  const expertise = pick(LivingProfileCategory.expertise);
  const interest = pick(LivingProfileCategory.interest);

  const reflection = place
    ? `Welcome back to ${place}.`
    : ambition
      ? `Still working toward ${ambition}?`
      : expertise
        ? `Bringing your ${expertise} to something today?`
        : interest
          ? `More on ${interest} today, or something new?`
          : null;
  return { name, reflection };
}

export function useWelcome(): Welcome & { ready: boolean } {
  const { isAuthenticated } = useInternetIdentity();
  const profile = useMyLivingProfile();
  return useMemo(() => {
    if (!isAuthenticated) return { name: null, reflection: null, ready: true };
    return {
      ...welcomeFromProfile(profile.data ?? []),
      ready: !profile.isLoading,
    };
  }, [isAuthenticated, profile.data, profile.isLoading]);
}
