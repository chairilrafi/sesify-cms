import type * as React from "react";
import type { SitePayload, SiteStatus } from "@/features/site/service";
import { ActionIconButton } from "@/shared/HoverActions";
import { Input } from "@/shared/Input";
import { IconCopy } from "@/shared/icons";
import { SegmentedControl } from "@/shared/SegmentedControl";

export function SiteInfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-center gap-1.5 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[108px_minmax(0,1fr)] sm:gap-3">
      <dt className="text-xs text-inkSecondary dark:text-darkSecondary">{label}</dt>
      <dd className="min-w-0 break-words text-[13px] font-medium text-inkPrimary dark:text-darkInk">
        {children || "—"}
      </dd>
    </div>
  );
}

export function SiteFields({
  section,
  value,
  editing,
  displayStatus,
  onChange,
  onCopySlug,
}: {
  section: "identity" | "location";
  value: SitePayload;
  editing: boolean;
  displayStatus?: string;
  onChange: (next: SitePayload) => void;
  onCopySlug?: () => void;
}) {
  const input = (
    key: "name" | "slug" | "address" | "city" | "phone",
    label: string,
    required = false,
  ) =>
    editing ? (
      <Input
        aria-label={label}
        value={value[key] ?? ""}
        required={required}
        onChange={(event) => onChange({ ...value, [key]: event.target.value })}
      />
    ) : (
      value[key]
    );
  return section === "identity" ? (
    <>
      <SiteInfoRow label="Nama">{input("name", "Nama", true)}</SiteInfoRow>
      <SiteInfoRow label="Slug">
        {editing ? (
          input("slug", "Slug", true)
        ) : (
          <span className="inline-flex items-center gap-1">
            /{value.slug}
            {onCopySlug ? (
              <ActionIconButton
                label="Salin slug"
                icon={<IconCopy size={13} />}
                onClick={onCopySlug}
              />
            ) : null}
          </span>
        )}
      </SiteInfoRow>
      <SiteInfoRow label="Status">
        {editing ? (
          <SegmentedControl<SiteStatus>
            ariaLabel="Status cabang"
            value={value.status}
            onChange={(status) => onChange({ ...value, status })}
            options={[
              { value: "active", label: "Aktif" },
              { value: "disabled", label: "Nonaktif" },
            ]}
          />
        ) : (
          (displayStatus ?? value.status)
        )}
      </SiteInfoRow>
    </>
  ) : (
    <>
      <SiteInfoRow label="Alamat">{input("address", "Alamat")}</SiteInfoRow>
      <SiteInfoRow label="Kota">{input("city", "Kota")}</SiteInfoRow>
      <SiteInfoRow label="Telepon">{input("phone", "Telepon")}</SiteInfoRow>
    </>
  );
}
