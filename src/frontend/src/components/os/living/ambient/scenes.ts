import { AmbienceScene } from "@/backend";

/** The canvas `data-scene` for each ambience scene Kin may choose. */
export const AMBIENCE_SCENES: Record<AmbienceScene, string> = {
  [AmbienceScene.riverbank]: "riverbank",
  [AmbienceScene.cedar]: "cedar",
  [AmbienceScene.meadow]: "meadow",
  [AmbienceScene.shoreline]: "shoreline",
  [AmbienceScene.aurora]: "aurora",
};

/**
 * The scene to show: Kin's ambience scene while dynamic visuals are on,
 * otherwise the person's own Kin environment scene.
 */
export function ambientScene(
  base: string,
  scene: AmbienceScene | undefined,
  enabled: boolean,
): string {
  if (!enabled || !scene) return base;
  return AMBIENCE_SCENES[scene] ?? base;
}
