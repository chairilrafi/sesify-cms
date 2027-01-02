import { useNavigate, useSearch } from "@tanstack/react-router";
import * as React from "react";
import { BookingStatsCards } from "@/features/bookings/BookingStatsCards";
import { BookingsTable } from "@/features/bookings/BookingsTable";
import { Button } from "@/shared/Button";
import { Card } from "@/shared/Card";
import { DateRangePicker, type DateRangeValue } from "@/shared/DateRangePicker";
import { IconPlus } from "@/shared/icons";
import { PageHeader } from "@/shared/PageHeader";

export function ConsoleBookingsInner() {
  const navigate = useNavigate();
  const { booking: openBookingId } = useSearch({ strict: false }) as { booking?: string };
  const [dateRange, setDateRange] = React.useState<DateRangeValue>({ from: null, to: null });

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
        <BookingsTable
          kind="console"
          dateRange={dateRange}
          openBookingId={openBookingId}
          onClearBookingId={() =>
            void navigate({ to: "/console/bookings", search: {}, replace: true })
          }
        />
      </Card>
    </div>
  );
}

export default function BookingsPage() {
  const navigate = useNavigate();
  const { booking: openBookingId } = useSearch({ strict: false }) as { booking?: string };
  const [dateRange, setDateRange] = React.useState<DateRangeValue>({ from: null, to: null });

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
        <BookingsTable
          kind="tenant"
          dateRange={dateRange}
          openBookingId={openBookingId}
          onClearBookingId={() => void navigate({ to: "/bookings", search: {}, replace: true })}
        />
      </Card>
    </div>
  );
}
