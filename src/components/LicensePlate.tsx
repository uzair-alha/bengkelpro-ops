export function LicensePlate({
  plate,
  expiry = "08 · 29",
  size = "md",
}: {
  plate: string;
  expiry?: string;
  size?: "sm" | "md";
}) {
  const isSm = size === "sm";
  return (
    <div
      className={`inline-flex shrink-0 flex-col items-center justify-center border-2 border-[var(--fg-ink)] bg-white text-[var(--fg-ink)] select-none ${
        isSm ? "min-w-[136px] p-1" : "min-w-[172px] p-1.5"
      }`}
    >
      <div
        className={`flex w-full flex-col items-center justify-center border border-[var(--fg-ink)] ${
          isSm ? "px-2.5 py-1" : "px-3.5 py-1.5"
        }`}
      >
        <span
          className={`tabular-nums font-semibold tracking-[0.07em] text-[var(--fg-ink)] ${
            isSm ? "text-sm leading-tight" : "text-base leading-tight"
          }`}
        >
          {plate}
        </span>
        <span className="mt-0.5 text-[10px] font-medium tracking-[0.1em] text-[var(--fg-sec)]">
          {expiry}
        </span>
      </div>
    </div>
  );
}
