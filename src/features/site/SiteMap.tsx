import { useDebounced } from "@/lib/use-debounced";
import { IconExternal, IconMapPin } from "@/shared/icons";

export function SiteMap({ address, city }: { address?: string; city?: string }) {
  const query = [address?.trim(), city?.trim()].filter(Boolean).join(", ");
  const deferredQuery = useDebounced(query, 600);
  if (!query)
    return (
      <div className="mt-4 flex min-h-32 flex-col items-center justify-center gap-2 rounded-[14px] bg-subtle px-4 text-center text-xs text-inkSecondary dark:bg-darkSubtle dark:text-darkSecondary">
        <IconMapPin size={18} />
        Isi alamat atau kota untuk melihat peta.
      </div>
    );
  return (
    <div className="mt-4 overflow-hidden rounded-[14px] border border-hairline dark:border-darkHairline">
      <iframe
        title="Pratinjau peta lokasi cabang"
        src={`https://www.google.com/maps?q=${encodeURIComponent(deferredQuery)}&output=embed`}
        loading="lazy"
        className="h-48 w-full border-0"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 bg-subtle px-3 py-2 dark:bg-darkSubtle">
        <span className="text-xs text-inkSecondary dark:text-darkSecondary">
          Lokasi perkiraan berdasarkan alamat.
        </span>
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-inkPrimary hover:underline dark:text-darkInk"
        >
          Buka di Maps <IconExternal size={12} />
        </a>
      </div>
    </div>
  );
}
