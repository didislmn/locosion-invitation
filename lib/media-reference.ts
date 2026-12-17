const USER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PATH_SEGMENT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,255}$/;
const IMAGE_EXTENSIONS = new Set(["jpg", "png", "webp", "avif"]);
const AUDIO_EXTENSIONS = new Set(["mp3", "m4a", "ogg", "wav"]);

export function isInvitationMediaObjectPath(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    value.length > 1024 ||
    value.trim() !== value ||
    value.includes("%") ||
    value.includes("\\") ||
    value.includes("?") ||
    value.includes("#") ||
    value.includes(":")
  ) {
    return false;
  }

  const segments = value.split("/");
  if (
    segments.length < 3 ||
    !USER_ID_PATTERN.test(segments[0]) ||
    !["images", "audio"].includes(segments[1]) ||
    segments.some(
      (segment) =>
        !PATH_SEGMENT_PATTERN.test(segment) || segment === "." || segment === "..",
    )
  ) {
    return false;
  }

  const extension = segments.at(-1)?.split(".").at(-1)?.toLowerCase();
  return segments[1] === "images"
    ? Boolean(extension && IMAGE_EXTENSIONS.has(extension))
    : Boolean(extension && AUDIO_EXTENSIONS.has(extension));
}

export function requireInvitationMediaObjectPath(
  value: string,
  fieldName: string,
): string | null {
  if (!value) return null;
  if (!isInvitationMediaObjectPath(value)) {
    throw new Error(`${fieldName} must be an invitation-media object path.`);
  }
  return value;
}

export function requireMediaOwner(
  path: string | null,
  allowedOwnerIds: readonly string[],
  fieldName: string,
): string | null {
  if (!path) return null;
  const mediaOwnerId = path.split("/", 1)[0];
  if (!allowedOwnerIds.includes(mediaOwnerId)) {
    throw new Error(`${fieldName} must belong to this invitation or an authorized admin upload.`);
  }
  return path;
}

export function mediaReferenceLabel(value: unknown): string {
  if (!value) return "";
  return isInvitationMediaObjectPath(value)
    ? value
    : "Legacy media reference requires manual review";
}
