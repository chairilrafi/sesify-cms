import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { Input } from "@/shared/Input";
import { IconPlus, IconTrash } from "@/shared/icons";
import { makeId, RESOURCE_TYPE_OPTIONS, type ResourceType, type WizardResource } from "./types";

export function ResourcesStep({
  resources,
  onChange,
}: {
  resources: WizardResource[];
  onChange: (next: WizardResource[]) => void;
}) {
  function update(id: string, patch: Partial<WizardResource>) {
    onChange(resources.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function add() {
    const idx = resources.length + 1;
    onChange([
      ...resources,
      {
        id: makeId("res"),
        name: `Lapangan ${idx}`,
        type: "court",
        capacity: 4,
        duration_min: 60,
        price: 150000,
      },
    ]);
  }

  function remove(id: string) {
    if (resources.length <= 1) return;
    onChange(resources.filter((r) => r.id !== id));
  }

  return (
    <div className="space-y-4">
      {resources.map((r, index) => (
        <Card key={r.id} className="animate-fade-up">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-inkPrimary dark:text-darkInk">
              Resource #{index + 1}
            </span>
            {resources.length > 1 ? (
              <Button
                variant="ghost"
                onClick={() => remove(r.id)}
                aria-label={`Hapus resource ${index + 1}`}
              >
                <IconTrash size={14} />
                Hapus
              </Button>
            ) : null}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1 sm:col-span-2 lg:col-span-1">
              <label
                htmlFor={`res-name-${r.id}`}
                className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary"
              >
                Nama *
              </label>
              <Input
                id={`res-name-${r.id}`}
                value={r.name}
                onChange={(e) => update(r.id, { name: e.target.value })}
                placeholder="Contoh: Lapangan 1"
              />
            </div>
            <div className="space-y-1">
              <span className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
                Tipe *
              </span>
              <FilterDropdown
                value={r.type}
                onChange={(val) => update(r.id, { type: val as ResourceType })}
                options={RESOURCE_TYPE_OPTIONS}
                placeholder="Pilih tipe"
                fullWidth
                hideEmptyOption
                ariaLabel={`Tipe resource ${index + 1}`}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor={`res-cap-${r.id}`}
                className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary"
              >
                Kapasitas *
              </label>
              <Input
                id={`res-cap-${r.id}`}
                type="number"
                min={1}
                value={r.capacity}
                onChange={(e) => update(r.id, { capacity: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor={`res-dur-${r.id}`}
                className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary"
              >
                Durasi (menit) *
              </label>
              <Input
                id={`res-dur-${r.id}`}
                type="number"
                min={15}
                step={15}
                value={r.duration_min}
                onChange={(e) => update(r.id, { duration_min: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-1 sm:col-span-2 lg:col-span-2">
              <label
                htmlFor={`res-price-${r.id}`}
                className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary"
              >
                Harga per sesi (Rp)
              </label>
              <Input
                id={`res-price-${r.id}`}
                type="number"
                min={0}
                step={1000}
                value={r.price}
                onChange={(e) => update(r.id, { price: Number(e.target.value) })}
              />
            </div>
          </div>
        </Card>
      ))}
      <Button variant="secondary" onClick={add}>
        <IconPlus size={15} />
        Tambah resource
      </Button>
    </div>
  );
}
