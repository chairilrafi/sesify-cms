import * as React from "react";
import {
  getConsoleUserErrorMessage,
  roleBadgeTone,
  statusBadgeTone,
  uploadConsoleUserAvatar,
  validateAvatarFile,
} from "@/features/console-users/service";
import { Avatar } from "@/shared/Avatar";
import { Badge } from "@/shared/Badge";
import { Button } from "@/shared/Button";
import { DropArea, IMAGE_TYPES } from "@/shared/ImageDropzone";
import { IconTrash, IconUpload } from "@/shared/icons";
import { useToast } from "@/shared/Toast";

export function ConsoleUserAvatarSection({
  name,
  email,
  role,
  isActive,
  avatarUrl,
  isEdit,
  disabled,
  onAvatarChange,
  onUploadingChange,
}: {
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  avatarUrl: string;
  isEdit: boolean;
  disabled: boolean;
  onAvatarChange: (url: string) => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  const { toast } = useToast();
  const [uploading, setUploading] = React.useState(false);
  const [avatarError, setAvatarError] = React.useState<string | null>(null);
  const replaceInputRef = React.useRef<HTMLInputElement>(null);

  async function handleAvatarFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    const bad = validateAvatarFile(file);
    if (bad) {
      setAvatarError(bad);
      return;
    }
    setAvatarError(null);
    setUploading(true);
    onUploadingChange(true);
    try {
      const { url } = await uploadConsoleUserAvatar(file);
      onAvatarChange(url);
      toast({ title: "Avatar diunggah" });
    } catch (err) {
      const msg = getConsoleUserErrorMessage(err, "Gagal mengunggah avatar.");
      setAvatarError(msg);
      toast({ title: "Unggah avatar gagal", description: msg, tone: "danger" });
    } finally {
      setUploading(false);
      onUploadingChange(false);
    }
  }

  const busy = disabled || uploading;

  return (
    <div className="space-y-3 rounded-[16px] border border-hairline bg-subtle/60 p-4 dark:border-darkHairline dark:bg-darkSubtle/60">
      <div className="flex items-center gap-3.5">
        <Avatar name={name} email={email} src={avatarUrl || null} size="lg" />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate text-[14px] font-bold text-inkPrimary dark:text-darkInk">
            {name.trim() || email.trim() || "User baru"}
          </p>
          <p className="truncate text-[12px] text-inkSecondary dark:text-darkSecondary">
            {email.trim() || "Email belum diisi"}
          </p>
          {isEdit ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <Badge tone={roleBadgeTone(role)}>{role}</Badge>
              <Badge tone={statusBadgeTone(isActive)}>{isActive ? "Aktif" : "Nonaktif"}</Badge>
            </div>
          ) : null}
        </div>
      </div>

      {avatarUrl ? (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            ref={replaceInputRef}
            type="file"
            accept={IMAGE_TYPES.join(",")}
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length) void handleAvatarFiles(files);
              e.target.value = "";
            }}
          />
          <Button
            size="xs"
            variant="secondary"
            disabled={busy}
            leadingIcon={<IconUpload size={12} />}
            onClick={() => replaceInputRef.current?.click()}
          >
            {uploading ? "Mengunggah…" : "Ganti avatar"}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            disabled={busy}
            leadingIcon={<IconTrash size={12} />}
            onClick={() => {
              setAvatarError(null);
              onAvatarChange("");
            }}
          >
            Hapus foto
          </Button>
        </div>
      ) : (
        <DropArea
          compact
          disabled={busy}
          hint={uploading ? "Mengunggah avatar…" : "PNG · JPG · WebP, maks 2 MB"}
          onFiles={(files) => void handleAvatarFiles(files)}
        />
      )}

      {avatarError ? (
        <p role="alert" className="text-[12px] text-danger">
          {avatarError}
        </p>
      ) : null}
    </div>
  );
}
