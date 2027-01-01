import { useMutation } from "@tanstack/react-query";
import * as React from "react";
import { ConsoleUserAvatarSection } from "@/features/console-users/ConsoleUserAvatarSection";
import {
  type ConsoleUser,
  type ConsoleUserFieldErrors,
  type ConsoleUserFormState,
  createConsoleUser,
  deleteConsoleUser,
  getConsoleUserErrorMessage,
  initialConsoleUserForm,
  isUserRole,
  ROLE_OPTIONS,
  roleRequiresTenant,
  STATUS_OPTIONS,
  type TenantOption,
  updateConsoleUser,
  validateConsoleUserForm,
} from "@/features/console-users/service";
import { Banner } from "@/shared/Banner";
import { Button } from "@/shared/Button";
import { ConfirmDialog } from "@/shared/Dialog";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { Field, Input } from "@/shared/Input";
import { IconTrash } from "@/shared/icons";
import { SidePanel } from "@/shared/SidePanel";
import { useToast } from "@/shared/Toast";

export function ConsoleUserSidePanel({
  open,
  mode,
  user,
  tenants,
  currentUserId,
  onClose,
  onSaved,
}: {
  open: boolean;
  mode: "create" | "edit";
  user: ConsoleUser | null;
  tenants: TenantOption[];
  currentUserId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const isEdit = mode === "edit" && user !== null;
  const isSelf = isEdit && Boolean(currentUserId) && user.id === currentUserId;

  const [form, setForm] = React.useState<ConsoleUserFormState>(() =>
    initialConsoleUserForm(mode, user),
  );
  const [fieldErrors, setFieldErrors] = React.useState<ConsoleUserFieldErrors>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setForm(initialConsoleUserForm(mode, user));
    setFieldErrors({});
    setSubmitError(null);
    setConfirmDelete(false);
  }, [open, mode, user]);

  const tenantOptions = React.useMemo(
    () => tenants.map((t) => ({ value: t.id, label: t.name })),
    [tenants],
  );
  const requiresTenant = roleRequiresTenant(form.role);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (isEdit && user) {
        return updateConsoleUser(user.id, {
          name: form.name.trim(),
          phone: form.phone.trim(),
          role: form.role,
          tenant_id: form.tenantId,
          is_active: form.isActive,
          avatar_url: form.avatarUrl,
        });
      }
      return createConsoleUser({
        email: form.email.trim(),
        password: form.password,
        name: form.name.trim(),
        phone: form.phone.trim() || undefined,
        role: form.role,
        tenant_id: form.tenantId || null,
        avatar_url: form.avatarUrl || null,
        is_active: true,
      });
    },
    onSuccess: () => {
      toast({ title: isEdit ? "User diperbarui" : "User ditambahkan" });
      onSaved();
      onClose();
    },
    onError: (err) => {
      const msg = getConsoleUserErrorMessage(
        err,
        isEdit ? "Gagal memperbarui user." : "Gagal menambahkan user.",
      );
      setSubmitError(msg);
      toast({
        title: isEdit ? "Gagal memperbarui user" : "Gagal menambahkan user",
        description: msg,
        tone: "danger",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!user) return;
      await deleteConsoleUser(user.id);
    },
    onSuccess: () => {
      toast({ title: "User dihapus" });
      setConfirmDelete(false);
      onSaved();
      onClose();
    },
    onError: (err) => {
      const msg = getConsoleUserErrorMessage(err, "Gagal menghapus user.");
      setSubmitError(msg);
      setConfirmDelete(false);
      toast({ title: "Gagal menghapus user", description: msg, tone: "danger" });
    },
  });

  const busy = saveMutation.isPending || deleteMutation.isPending || uploadingAvatar;

  function handleSubmit() {
    setSubmitError(null);
    const errors = validateConsoleUserForm(form, isEdit);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    saveMutation.mutate();
  }

  return (
    <>
      <SidePanel
        open={open}
        onClose={busy ? () => undefined : onClose}
        width="w-full sm:w-[460px]"
        title={isEdit ? "Detail & ubah user" : "Tambah user"}
        description={
          isEdit
            ? "Perbarui profil, role, tenant, atau status akun."
            : "Buat akun baru lintas tenant."
        }
        footer={
          <div className="flex w-full items-center justify-between gap-2.5">
            <div>
              {isEdit ? (
                <Button
                  size="sm"
                  variant="danger"
                  disabled={busy || isSelf}
                  title={isSelf ? "Anda tidak dapat menghapus akun sendiri." : undefined}
                  leadingIcon={<IconTrash size={13} />}
                  onClick={() => setConfirmDelete(true)}
                >
                  Hapus
                </Button>
              ) : null}
            </div>
            <div className="flex items-center gap-2.5">
              <Button variant="ghost" onClick={onClose} disabled={busy}>
                Batal
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={busy}
                loading={saveMutation.isPending}
                loadingLabel="Menyimpan"
              >
                {isEdit ? "Simpan perubahan" : "Buat user"}
              </Button>
            </div>
          </div>
        }
      >
        {submitError ? (
          <Banner tone="danger" title="Permintaan gagal" onDismiss={() => setSubmitError(null)}>
            {submitError}
          </Banner>
        ) : null}

        <ConsoleUserAvatarSection
          key={`${mode}-${user?.id ?? "new"}`}
          name={form.name || user?.name || ""}
          email={form.email || user?.email || ""}
          role={form.role}
          isActive={form.isActive}
          avatarUrl={form.avatarUrl}
          isEdit={isEdit}
          disabled={saveMutation.isPending || deleteMutation.isPending}
          onAvatarChange={(url) => setForm((prev) => ({ ...prev, avatarUrl: url }))}
          onUploadingChange={setUploadingAvatar}
        />

        <div className="space-y-4">
          <Field
            label="Email"
            htmlFor="cu-email"
            required={!isEdit}
            hint={isEdit ? "Email tidak dapat diubah setelah akun dibuat." : undefined}
            error={fieldErrors.email}
          >
            <Input
              id="cu-email"
              type="email"
              value={form.email}
              disabled={isEdit || busy}
              readOnly={isEdit}
              placeholder="nama@domain.id"
              onChange={(e) => {
                setForm((prev) => ({ ...prev, email: e.target.value }));
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }}
            />
          </Field>

          {!isEdit ? (
            <Field
              label="Password"
              htmlFor="cu-password"
              required
              hint="Minimal 8 karakter."
              error={fieldErrors.password}
            >
              <Input
                id="cu-password"
                type="password"
                value={form.password}
                disabled={busy}
                autoComplete="new-password"
                placeholder="Minimal 8 karakter"
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, password: e.target.value }));
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }
                }}
              />
            </Field>
          ) : null}

          <Field label="Nama" htmlFor="cu-name" required error={fieldErrors.name}>
            <Input
              id="cu-name"
              value={form.name}
              disabled={busy}
              placeholder="Nama lengkap user"
              onChange={(e) => {
                setForm((prev) => ({ ...prev, name: e.target.value }));
                if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: undefined }));
              }}
            />
          </Field>

          <Field label="No. Telepon" htmlFor="cu-phone" hint="Opsional.">
            <Input
              id="cu-phone"
              type="tel"
              value={form.phone}
              disabled={busy}
              placeholder="0812xxxxxxxx"
              onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Role" htmlFor="cu-role" required>
              <FilterDropdown
                fullWidth
                hideEmptyOption
                ariaLabel="Pilih role user"
                placeholder="Pilih role"
                value={form.role}
                options={ROLE_OPTIONS}
                onChange={(val) => {
                  if (!isUserRole(val)) return;
                  setForm((prev) => ({ ...prev, role: val }));
                  if (!roleRequiresTenant(val) && fieldErrors.tenantId) {
                    setFieldErrors((prev) => ({ ...prev, tenantId: undefined }));
                  }
                }}
              />
            </Field>

            {isEdit ? (
              <Field label="Status" htmlFor="cu-status">
                <FilterDropdown
                  fullWidth
                  hideEmptyOption
                  ariaLabel="Pilih status user"
                  placeholder="Pilih status"
                  value={form.isActive ? "active" : "inactive"}
                  options={STATUS_OPTIONS}
                  onChange={(val) => setForm((prev) => ({ ...prev, isActive: val === "active" }))}
                />
              </Field>
            ) : null}
          </div>

          <Field
            label="Tenant"
            htmlFor="cu-tenant"
            required={requiresTenant}
            hint={
              requiresTenant
                ? "Wajib dipilih untuk role owner dan staff."
                : "Opsional untuk superadmin dan customer."
            }
            error={fieldErrors.tenantId}
          >
            <FilterDropdown
              fullWidth
              hideEmptyOption={requiresTenant}
              ariaLabel="Pilih tenant user"
              placeholder={requiresTenant ? "Pilih tenant" : "Tanpa tenant"}
              value={form.tenantId}
              options={tenantOptions}
              onChange={(val) => {
                setForm((prev) => ({ ...prev, tenantId: val }));
                if (fieldErrors.tenantId) {
                  setFieldErrors((prev) => ({ ...prev, tenantId: undefined }));
                }
              }}
            />
          </Field>

          {isSelf ? (
            <p className="text-[12px] text-inkSecondary dark:text-darkSecondary">
              Akun yang sedang Anda gunakan tidak dapat dihapus dari panel ini.
            </p>
          ) : null}
        </div>
      </SidePanel>

      <ConfirmDialog
        open={confirmDelete}
        title="Hapus user ini?"
        description={
          user ? `${user.email} akan dinonaktifkan secara permanen (soft delete).` : undefined
        }
        confirmLabel="Hapus user"
        destructive
        busy={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}
