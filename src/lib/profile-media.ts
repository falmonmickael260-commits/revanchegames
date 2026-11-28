// Les imports restent contrôlés par les routes serveur et le trigger SQL.
export const PROFILE_MEDIA_ENABLED = true;
export const PROFILE_MEDIA_PAUSED_MESSAGE =
  "Les photos de profil et les bannières sont temporairement désactivées.";

export function visibleAvatar(value: string | null | undefined): string | null {
  if (!PROFILE_MEDIA_ENABLED && value && /^https?:\/\//i.test(value)) return null;
  return value ?? null;
}
