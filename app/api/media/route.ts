import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { findProfile, getAdminIdentity, getCustomerIdentity } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createInvitationMediaSignedUrl } from "@/lib/media";
import { isInvitationMediaObjectPath } from "@/lib/media-reference";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const AUDIO_TYPES = new Set(["audio/mpeg", "audio/mp4", "audio/ogg", "audio/wav"]);
const FILE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
};

async function matchesFileType(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  switch (file.type) {
    case "image/jpeg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/png":
      return bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10";
    case "image/webp":
      return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
    case "image/avif":
      return ascii(4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(8, 12));
    case "audio/mpeg":
      return ascii(0, 3) === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
    case "audio/mp4":
      return ascii(4, 8) === "ftyp";
    case "audio/ogg":
      return ascii(0, 4) === "OggS";
    case "audio/wav":
      return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE";
    default:
      return false;
  }
}

export async function POST(request: NextRequest) {

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > 16 * 1024 * 1024) {
    return NextResponse.json({ error: "Upload request is too large." }, { status: 413 });
  }

  const formData = await request.formData();
  const portalScope = formData.get("portalScope");
  const identity = portalScope === "customer" ? await getCustomerIdentity() : await getAdminIdentity() ?? await getCustomerIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const file = formData.get("file");
  const kind = formData.get("kind");
  const invitationId = formData.get("invitationId");

  if (!(file instanceof File) || !(kind === "image" || kind === "audio")) {
    return NextResponse.json({ error: "A valid media file and kind are required." }, { status: 400 });
  }

  const allowedTypes = kind === "image" ? IMAGE_TYPES : AUDIO_TYPES;
  const maxBytes = kind === "image" ? 8 * 1024 * 1024 : 15 * 1024 * 1024;
  if (
    !allowedTypes.has(file.type) ||
    file.size === 0 ||
    file.size > maxBytes ||
    !(await matchesFileType(file))
  ) {
    return NextResponse.json(
      { error: `Unsupported file. Maximum size is ${maxBytes / 1024 / 1024} MB.` },
      { status: 400 },
    );
  }

  const folder = kind === "image" ? "images" : "audio";
  const supabase = await createClient();
  let mediaOwnerId = identity.id;

  if (identity.role === "customer" || invitationId !== null) {
    if (typeof invitationId !== "string" || !invitationId) {
      return NextResponse.json({ error: "A valid invitation is required for this upload." }, { status: 400 });
    }

    const { data: invitation, error: ownershipError } = await supabase
      .from("invitations")
      .select("id, owner_id")
      .eq("id", invitationId)
      .maybeSingle();

    if (ownershipError) return NextResponse.json({ error: ownershipError.message }, { status: 400 });
    if (!invitation) return NextResponse.json({ error: "Invitation not found." }, { status: 404 });

    if (identity.role === "customer" && invitation.owner_id !== identity.id) {
      return NextResponse.json({ error: "Invitation not found." }, { status: 404 });
    }

    mediaOwnerId = typeof invitation.owner_id === "string" ? invitation.owner_id : identity.id;
  }

  const path = `${mediaOwnerId}/${folder}/${randomUUID()}.${FILE_EXTENSIONS[file.type]}`;
  const { data, error } = await supabase.storage
    .from("invitation-media")
    .upload(path, file, { contentType: file.type, upsert: false });

  if (error) {
    return NextResponse.json({ error: `Upload failed: ${error.message}` }, { status: 400 });
  }

  return NextResponse.json({
    path: data.path,
    invitationId: typeof invitationId === "string" ? invitationId : null,
  });
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const path = params.get("path");
    const invitationId = params.get("invitationId");
    const portalScope = params.get("portalScope");

    const identity =
      portalScope === "customer"
        ? await getCustomerIdentity()
        : (await getAdminIdentity()) ?? (await getCustomerIdentity());

    if (!identity) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!invitationId || !isInvitationMediaObjectPath(path)) {
      return NextResponse.json({ error: "Invalid media reference." }, { status: 400 });
    }

    const profile = await findProfile(identity.id);
    const isAdmin = profile?.role === "admin";

    if (portalScope !== "customer" && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const supabase = await createClient();
    const { data: invitation, error } = await supabase
      .from("invitations")
      .select("id, owner_id")
      .eq("id", invitationId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: "Could not verify invitation." }, { status: 400 });
    }

    if (
      !invitation ||
      (!isAdmin && invitation.owner_id !== identity.id) ||
      path.split("/")[0] !== invitation.owner_id
    ) {
      return NextResponse.json({ error: "Media not found." }, { status: 404 });
    }

    const signedUrl = await createInvitationMediaSignedUrl(supabase, path);

    return NextResponse.json({ url: signedUrl });
  } catch {
    return NextResponse.json({ error: "Could not create media preview." }, { status: 500 });
  }
}
