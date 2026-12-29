import { useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { BookingStatsCards } from "@/features/bookings/BookingStatsCards";
import { BookingsTable } from "@/features/bookings/BookingsTable";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DateRangePicker, type DateRangeValue, defaultDateRange } from "@/shared/DateRangePicker";
import { IconPlus } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";

export function ConsoleBookingsInner() {
  const [dateRange, setDateRange] = React.useState<DateRangeValue>(() => defaultDateRange());

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Semua booking"
        description="Lintas tenant — superadmin."
        actions={
          <DateRangePicker from={dateRange.from} to={dateRange.to} onChange={setDateRange} />
        }
      />
      <BookingStatsCards kind="console" from={dateRange.from} to={dateRange.to} />
      <Card>
        <BookingsTable kind="console" dateRange={dateRange} />
      </Card>
    </div>
  );
}

export default function BookingsPage() {
  const navigate = useNavigate();
  const [dateRange, setDateRange] = React.useState<DateRangeValue>(() => defaultDateRange());

  return (
    <div className="animate-page space-y-6">
      <PageHeader
        title="Booking & QR"
        description="Pantau status dan lakukan check-in."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <DateRangePicker from={dateRange.from} to={dateRange.to} onChange={setDateRange} />
            <Button
              size="sm"
              leadingIcon={<IconPlus size={14} />}
              onClick={() => void navigate({ to: "/bookings/new" })}
            >
              Booking
            </Button>
          </div>
        }
      />
      <BookingStatsCards kind="tenant" from={dateRange.from} to={dateRange.to} />
      <Card>
        <BookingsTable kind="tenant" dateRange={dateRange} />
      </Card>
    </div>
  );
}
