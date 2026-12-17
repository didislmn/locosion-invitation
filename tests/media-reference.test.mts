import assert from "node:assert/strict";
import { describe, it } from "node:test";

const {
  isInvitationMediaObjectPath,
  mediaReferenceLabel,
  requireInvitationMediaObjectPath,
  requireMediaOwner,
} = await import(new URL("../lib/media-reference.ts", import.meta.url).href);

const ownerId = "9c2a8e3d-7b6f-4d12-8f34-abcdef012345";
const otherOwnerId = "123e4567-e89b-42d3-a456-426614174000";

describe("private invitation media references", () => {
  it("accepts image and audio object paths in the expected owner folders", () => {
    assert.equal(
      isInvitationMediaObjectPath(`${ownerId}/images/aa01.jpg`),
      true,
    );
    assert.equal(
      isInvitationMediaObjectPath(`${ownerId}/audio/track.m4a`),
      true,
    );
  });

  it("rejects public URLs, signed URLs, external URLs, and malformed paths", () => {
    assert.equal(
      isInvitationMediaObjectPath(
        "https://project.supabase.co/storage/v1/object/public/invitation-media/path.jpg",
      ),
      false,
    );
    assert.equal(
      isInvitationMediaObjectPath(
        "https://project.supabase.co/storage/v1/object/sign/invitation-media/path.jpg?token=secret",
      ),
      false,
    );
    assert.equal(isInvitationMediaObjectPath("https://example.com/image.jpg"), false);
    assert.equal(
      isInvitationMediaObjectPath(`${ownerId}/images/../private.jpg`),
      false,
    );
    assert.equal(
      isInvitationMediaObjectPath(`invitation-media/${ownerId}/images/photo.jpg`),
      false,
    );
    assert.equal(
      isInvitationMediaObjectPath(`${ownerId}/videos/clip.mp4`),
      false,
    );
  });

  it("rejects an uploaded path owned by a different customer", () => {
    const path = `${otherOwnerId}/images/photo.webp`;

    assert.throws(
      () => requireMediaOwner(path, [ownerId], "Gallery image"),
      /must belong to this invitation/,
    );
    assert.equal(requireMediaOwner(path, [ownerId, otherOwnerId], "Gallery image"), path);
  });

  it("does not echo invalid legacy URLs in labels or accept them for persistence", () => {
    const signedUrl =
      "https://project.supabase.co/storage/v1/object/sign/invitation-media/photo.jpg?token=secret";

    assert.equal(mediaReferenceLabel(signedUrl), "Legacy media reference requires manual review");
    assert.throws(
      () => requireInvitationMediaObjectPath(signedUrl, "Gallery image"),
      /must be an invitation-media object path/,
    );
  });
});
