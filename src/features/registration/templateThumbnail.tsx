// Static artwork copied from the approved prototype; no user data enters this markup.
export function TemplateThumbnail({ id }: { id: string }) {
  if (id === "sporty") {
    return (
      <div
        className="relative aspect-[16/10] rounded-[16px] overflow-hidden p-4 flex flex-col justify-between text-white select-none"
        style={{ background: "linear-gradient(135deg, #16A34A 0%, #0E8A3B 58%, #0C6F30 100%)" }}
      >
        <div className="absolute -top-6 -right-4 w-32 h-32 rounded-full bg-white/15"></div>
        <div className="absolute -bottom-10 right-2 w-40 h-40 rounded-full bg-[#095926]/55"></div>
        <div className="relative z-10 space-y-2">
          <div className="w-5 h-1 rounded-full bg-white/90"></div>
          <svg aria-hidden="true" className="w-16 h-8 text-white" viewBox="0 0 72 36" fill="none">
            <path
              d="M4 32L24 8L44 26L56 16L68 28"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <div className="relative z-10">
          <div className="text-[20px] font-extrabold tracking-[-0.02em] leading-none">Sporty</div>
          <div className="mt-1 text-[9.5px] text-white/85">Tegas &amp; energik · padel, futsal</div>
          <div className="mt-2 w-12 h-1.5 rounded-full bg-white/60"></div>
        </div>
      </div>
    );
  }
  if (id === "clinical") {
    return (
      <div
        className="relative aspect-[16/10] rounded-[16px] overflow-hidden p-4 flex flex-col justify-between text-white select-none"
        style={{ background: "linear-gradient(180deg, #35AEF4 0%, #1594E2 35%, #0D86D6 100%)" }}
      >
        <div className="absolute top-3 left-8 w-36 h-36 rounded-full bg-white/12"></div>
        <svg
          aria-hidden="true"
          className="absolute right-4 top-1/2 -translate-y-1/2 w-16 h-12 text-white/90"
          viewBox="0 0 64 48"
          fill="none"
        >
          <rect x="4" y="6" width="56" height="36" rx="2" stroke="currentColor" strokeWidth="2.2" />
          <path d="M32 2v44" stroke="currentColor" strokeWidth="2.2" />
        </svg>
        <div className="relative z-10">
          <div className="w-5 h-1 rounded-full bg-white/90"></div>
        </div>
        <div className="relative z-10">
          <div className="text-[20px] font-extrabold tracking-[-0.02em] leading-none">Clinical</div>
          <div className="mt-1 text-[9.5px] text-white/85">
            Bersih &amp; presisi · klinik, dokter
          </div>
          <div className="mt-2 w-12 h-1.5 rounded-full bg-white/65"></div>
        </div>
      </div>
    );
  }
  if (id === "wellness") {
    return (
      <div
        className="relative aspect-[16/10] rounded-[16px] overflow-hidden p-4 flex flex-col justify-between text-white select-none"
        style={{ background: "linear-gradient(135deg, #7A8B6F 0%, #6B7B60 100%)" }}
      >
        <div className="absolute -top-6 right-4 w-32 h-32 rounded-full bg-white/14"></div>
        <div className="absolute -bottom-8 -right-4 w-28 h-28 rounded-full bg-white/10"></div>
        <svg
          aria-hidden="true"
          className="absolute right-8 top-1/2 -translate-y-1/2 w-10 h-8 text-[#E8E2D5]"
          viewBox="0 0 40 32"
          fill="currentColor"
        >
          <path d="M4 16C9 6 31 6 36 16C31 26 9 26 4 16Z" />
        </svg>
        <div className="relative z-10">
          <div className="w-5 h-1 rounded-full bg-[#E8E2D5]"></div>
        </div>
        <div className="relative z-10">
          <div className="text-[20px] font-extrabold tracking-[-0.02em] leading-none">Wellness</div>
          <div className="mt-1 text-[9.5px] text-white/85">Hangat &amp; tenang · pilates, yoga</div>
          <div className="mt-2 w-12 h-1.5 rounded-full bg-[#E8E2D5]/75"></div>
        </div>
      </div>
    );
  }
  if (id === "athletic") {
    return (
      <div className="relative aspect-[16/10] rounded-[16px] overflow-hidden p-4 flex flex-col justify-between text-white select-none bg-[#B13E11]">
        <div
          className="absolute inset-0 bg-[#EE5C18]"
          style={{ clipPath: "polygon(0 0, 100% 0, 100% 62%, 0 36%)" }}
        ></div>
        <svg
          aria-hidden="true"
          className="absolute right-5 top-1/2 -translate-y-1/2 w-10 h-12 text-white/95"
          viewBox="0 0 40 48"
          fill="currentColor"
        >
          <polygon points="4,24 36,6 36,42" />
        </svg>
        <div className="relative z-10">
          <div className="w-5 h-1 rounded-full bg-white/90"></div>
        </div>
        <div className="relative z-10">
          <div className="text-[20px] font-extrabold tracking-[-0.02em] leading-none">Athletic</div>
          <div className="mt-1 text-[9.5px] text-white/85">
            Full-width energik · padel, sport club
          </div>
          <div className="mt-2 w-12 h-1.5 rounded-full bg-white/55"></div>
        </div>
      </div>
    );
  }
  if (id === "daun-raga") {
    return (
      <div
        className="relative aspect-[16/10] rounded-[16px] overflow-hidden p-4 flex flex-col justify-between text-[#2C2A27] select-none"
        style={{ background: "linear-gradient(180deg, #EBE0D2 0%, #F4E9DE 100%)" }}
      >
        <div className="absolute -top-6 -right-4 w-32 h-32 rounded-full bg-[#E2B49A]/70"></div>
        <svg
          aria-hidden="true"
          className="absolute right-3 bottom-3 w-20 h-12 text-[#63705C]"
          viewBox="0 0 80 48"
          fill="currentColor"
        >
          <path d="M4 34C22 8 58 8 76 34C58 46 22 46 4 34Z" />
        </svg>
        <div className="relative z-10">
          <div className="w-5 h-1 rounded-full bg-[#D98254]"></div>
        </div>
        <div className="relative z-10">
          <div className="text-[19px] font-extrabold tracking-[-0.02em] leading-none">
            Daun &amp; Raga
          </div>
          <div className="mt-1 text-[9.5px] text-[#5C544B]">
            Botanikal sage hangat · spa, recovery
          </div>
          <div className="mt-2 w-12 h-1.5 rounded-full bg-[#D98254]/80"></div>
        </div>
      </div>
    );
  }
  return (
    <div className="relative aspect-[16/10] rounded-[16px] overflow-hidden p-4 flex flex-col justify-between text-white select-none bg-[#1B64DA]">
      <div className="absolute top-0 bottom-0 right-0 w-[44%] bg-[#B0E643] border-l-2 border-white/95">
        <div className="absolute top-0 bottom-0 left-[55%] w-px bg-white/75"></div>
      </div>
      <div className="relative z-10">
        <div className="w-5 h-1 rounded-full bg-white/90"></div>
      </div>
      <div className="relative z-10 flex items-end justify-between gap-2">
        <div>
          <div className="text-[20px] font-extrabold tracking-[-0.02em] leading-none">Korta</div>
          <div className="mt-1 text-[9px] text-white/85">Court blue &amp; lime · padel, tenis</div>
        </div>
        <div className="text-[19px] font-extrabold tracking-[-0.02em] leading-none text-[#1B64DA] pr-2 pb-1">
          Club
        </div>
      </div>
    </div>
  );
}
