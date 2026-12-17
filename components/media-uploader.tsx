"use client";

import { useEffect, useState } from "react";
import { isInvitationMediaObjectPath } from "@/lib/media-reference";

export function MediaUploader({
  kind,
  name,
  label,
  invitationId,
  portalScope,
  initialPath = "",
  hasLegacyReference = false,
  required = false,
}: {
  kind: "image" | "audio";
  name: string;
  label: string;
  invitationId?: string;
  portalScope?: "customer" | "admin";
  initialPath?: string;
  hasLegacyReference?: boolean;
  required?: boolean;
}) {
  const [path, setPath] = useState(initialPath);
  const [previewUrl, setPreviewUrl] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadPreview() {
      setPreviewUrl("");

      if (!path || !invitationId || !isInvitationMediaObjectPath(path)) {
        return;
      }

      try {
        const params = new URLSearchParams({
          path,
          invitationId,
        });

        if (portalScope) params.set("portalScope", portalScope);

        const response = await fetch(`/api/media?${params.toString()}`);
        const result = (await response.json()) as {
          url?: string | null;
          error?: string;
        };

        if (!response.ok || !result.url) {
          throw new Error(result.error ?? "Preview tidak tersedia.");
        }

        if (!cancelled) setPreviewUrl(result.url);
      } catch (error) {
        if (!cancelled) {
          setMessage(
            error instanceof Error ? error.message : "Preview gagal dimuat.",
          );
        }
      }
    }

    void loadPreview();

    return () => {
      cancelled = true;
    };
  }, [path, invitationId, portalScope]);

  async function upload(file?: File) {
    if (!file) return;

    setBusy(true);
    setMessage("");
    setPreviewUrl("");

    try {
      const body = new FormData();
      body.set("file", file);
      body.set("kind", kind);

      if (invitationId) body.set("invitationId", invitationId);
      if (portalScope) body.set("portalScope", portalScope);

      const response = await fetch("/api/media", {
        method: "POST",
        body,
      });

      const result = (await response.json()) as {
        path?: string;
        error?: string;
      };

      if (!response.ok || !isInvitationMediaObjectPath(result.path)) {
        throw new Error(result.error ?? "Upload gagal.");
      }

      setPath(result.path);
      setMessage("File berhasil diunggah.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="upload-field">
      <label htmlFor={`${name}-file`}>{label}</label>

      <input
        id={`${name}-file`}
        type="file"
        accept={
          kind === "image"
            ? "image/jpeg,image/png,image/webp,image/avif"
            : "audio/mpeg,audio/mp4,audio/ogg,audio/wav"
        }
        onChange={(event) => upload(event.currentTarget.files?.[0])}
        disabled={busy}
      />

      {path && <input type="hidden" name={name} value={path} />}

      {!path && !hasLegacyReference && (
        <input type="hidden" name={name} value="" />
      )}

      {previewUrl && kind === "image" && (
        <img
          src={previewUrl}
          alt={`Preview ${label}`}
          style={{
            display: "block",
            width: "100%",
            maxWidth: "360px",
            maxHeight: "240px",
            objectFit: "contain",
            marginTop: "12px",
            borderRadius: "8px",
          }}
        />
      )}

      {previewUrl && kind === "audio" && (
        <audio
          controls
          preload="metadata"
          src={previewUrl}
          style={{ display: "block", width: "100%", marginTop: "12px" }}
        />
      )}

      <small>
        {path ||
          (hasLegacyReference
            ? "Referensi lama dipertahankan tanpa ditampilkan. Unggah file baru untuk menggantinya."
            : "Belum ada file.")}
      </small>

      {required && !path && (
        <small className="field-note">Unggah file untuk melanjutkan.</small>
      )}

      {message && (
        <small
          className={
            message.includes("berhasil") ? "success-text" : "error-text"
          }
        >
          {message}
        </small>
      )}
    </div>
  );
}
