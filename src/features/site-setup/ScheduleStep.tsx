import { Card } from "@/shared/Card";
import { FilterDropdown } from "@/shared/FilterDropdown";
import { Input } from "@/shared/Input";
import { OpeningHoursEditor } from "@/shared/OpeningHoursEditor";
import type { WeekHours } from "@/shared/opening-hours";
import { SegmentedControl } from "@/shared/SegmentedControl";
import { TIMEZONE_OPTIONS } from "./types";

export function ScheduleStep({
  openingHours,
  months,
  startDate,
  timezone,
  onOpeningHoursChange,
  onMonthsChange,
  onStartDateChange,
  onTimezoneChange,
}: {
  openingHours: WeekHours;
  months: 1 | 2 | 3;
  startDate: string;
  timezone: string;
  onOpeningHoursChange: (next: WeekHours) => void;
  onMonthsChange: (next: 1 | 2 | 3) => void;
  onStartDateChange: (next: string) => void;
  onTimezoneChange: (next: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <Card.Header title="Jam operasional cabang" />
        <p className="mb-3 text-[12px] text-inkSecondary dark:text-darkSecondary">
          Jadwal disimpan di level cabang. Semua resource memakai jam buka ini sesuai durasi sesi
          masing-masing.
        </p>
        <OpeningHoursEditor
          value={openingHours}
          onChange={onOpeningHoursChange}
          idPrefix="site-setup-hours"
        />
      </Card>
      <Card className="space-y-4">
        <Card.Header title="Rentang slot awal" />
        <div className="space-y-2">
          <span className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
            Generate jadwal untuk
          </span>
          <SegmentedControl
            ariaLabel="Rentang bulan jadwal"
            value={String(months)}
            onChange={(v) => onMonthsChange(Number(v) as 1 | 2 | 3)}
            options={[
              { value: "1", label: "1 bulan" },
              { value: "2", label: "2 bulan" },
              { value: "3", label: "3 bulan" },
            ]}
          />
          <p className="text-[11px] text-inkSecondary dark:text-darkSecondary">
            Setara {months * 30} hari ke depan. Slot berikutnya dapat ditambah dari menu Jadwal
            setelah cabang aktif.
          </p>
        </div>
        <div className="space-y-1">
          <label
            htmlFor="site-setup-start-date"
            className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary"
          >
            Mulai tanggal
          </label>
          <Input
            id="site-setup-start-date"
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <span className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary">
            Zona waktu bisnis
          </span>
          <FilterDropdown
            value={timezone}
            onChange={onTimezoneChange}
            options={TIMEZONE_OPTIONS}
            placeholder="Pilih zona waktu"
            fullWidth
            hideEmptyOption
            ariaLabel="Zona waktu bisnis"
          />
        </div>
      </Card>
    </div>
  );
}
