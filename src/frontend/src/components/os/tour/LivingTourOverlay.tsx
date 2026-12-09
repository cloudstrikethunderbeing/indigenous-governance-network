import GuidedDiscoveryPlayer, {
  type PlayerSurface,
} from "@/components/os/tour/GuidedDiscoveryPlayer";

/**
 * Discovery on the Living surface (and the public demo). A thin wrapper
 * around the one Guided Discovery player, kept so existing hosts compile
 * until they mount the player directly. The Living host opens each scene's
 * app in place from the shared store.
 */
export default function LivingTourOverlay({
  onClose,
  onAskCompanion,
  lifted = false,
  surface = "living",
}: {
  onClose?: () => void;
  onAskCompanion?: () => void;
  lifted?: boolean;
  surface?: Extract<PlayerSurface, "living" | "demo">;
}) {
  return (
    <GuidedDiscoveryPlayer
      surface={surface}
      onExit={onClose}
      onAskCompanion={onAskCompanion}
      lifted={lifted}
    />
  );
}
