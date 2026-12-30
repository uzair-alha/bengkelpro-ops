export const WORKSHOP_CLOSE_HOUR = 18;
export const WORKSHOP_CLOSE_MINUTES = WORKSHOP_CLOSE_HOUR * 60; // 18:00 WIB (1080)
export const WORKSHOP_CLOSE_LABEL = "18:00";

export type BookingStatus =
  | "BOOKED"
  | "AWAITING_CONFIRMATION"
  | "CONFIRMED"
  | "ARRIVED"
  | "CANCELLED"
  | "NO_SHOW";

export const ACTIVE_BOOKING_STATUSES: BookingStatus[] = [
  "BOOKED",
  "AWAITING_CONFIRMATION",
  "CONFIRMED",
  "ARRIVED",
];

export const BOOKING_STATUS_LABEL: Record<string, string> = {
  BOOKED: "Sudah Dipesan",
  AWAITING_CONFIRMATION: "Menunggu Konfirmasi",
  CONFIRMED: "Terkonfirmasi Hadir",
  ARRIVED: "Sudah Tiba (SPK)",
  CANCELLED: "Dibatalkan",
  NO_SHOW: "Tidak Hadir",
};

export function getBookingStatusLabel(status: string): string {
  return BOOKING_STATUS_LABEL[status] || status;
}

export function isBookingActionable(status: string): boolean {
  return status === "BOOKED" || status === "AWAITING_CONFIRMATION" || status === "CONFIRMED";
}

export const BOOKING_TIME_SLOTS = [
  "08:30",
  "10:00",
  "11:30",
  "13:00",
  "14:30",
  "15:30",
  "16:30",
  "17:00",
] as const;

export interface ExistingBookingInterval {
  bookingCode?: string;
  startMin: number;
  endMin: number;
}

export type SlotAvailabilityStatus =
  | "AVAILABLE"
  | "EXCEEDS_CLOSING"
  | "NO_MECHANIC"
  | "FULL";

export interface EvaluatedTimeSlot {
  time: string;
  startMin: number;
  endMin: number;
  estimatedEndTime: string;
  available: boolean;
  remainingPits: number;
  activeMechanicsCount: number;
  status: SlotAvailabilityStatus;
  reason: string | null;
}

export function parseTimeToMinutes(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const match = String(raw).match(/(\d{1,2})[:.](\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatDurationId(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} menit`;
  const hours = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${hours} jam` : `${hours} jam ${rem} menit`;
}

/**
 * Exact sweep-line peak concurrent load across candidate window [startMin, endMin).
 * Guarantees non-overlapping sequential bookings on the same mechanic are counted once,
 * while true simultaneous overlaps accurately reserve separate mechanics.
 */
export function computePeakConcurrent(
  startMin: number,
  endMin: number,
  existing: ExistingBookingInterval[]
): number {
  const overlapping = existing.filter((e) => e.startMin < endMin && e.endMin > startMin);
  if (overlapping.length === 0) return 0;

  const samplePoints = new Set<number>([startMin]);
  for (const item of overlapping) {
    if (item.startMin > startMin && item.startMin < endMin) {
      samplePoints.add(item.startMin);
    }
  }

  let peak = 0;
  for (const t of samplePoints) {
    let activeAtT = 0;
    for (const item of overlapping) {
      if (item.startMin <= t && item.endMin > t) {
        activeAtT += 1;
      }
    }
    if (activeAtT > peak) peak = activeAtT;
  }
  return peak;
}

export function evaluateSlotAvailability(
  slotTime: string,
  durationMinutes: number,
  activeMechanicsCount: number,
  existing: ExistingBookingInterval[]
): EvaluatedTimeSlot {
  const parsed = parseTimeToMinutes(slotTime);
  const startMin = parsed ?? 8 * 60 + 30;
  const safeDuration = Math.max(15, Math.round(durationMinutes || 45));
  const endMin = startMin + safeDuration;
  const estimatedEndTime = formatMinutesToTime(Math.min(endMin, 23 * 60 + 59));

  if (activeMechanicsCount <= 0) {
    return {
      time: slotTime,
      startMin,
      endMin,
      estimatedEndTime,
      available: false,
      remainingPits: 0,
      activeMechanicsCount: 0,
      status: "NO_MECHANIC",
      reason: "Tidak ada mekanik aktif bertugas",
    };
  }

  if (endMin > WORKSHOP_CLOSE_MINUTES) {
    const remainingBeforeClose = Math.max(0, WORKSHOP_CLOSE_MINUTES - startMin);
    return {
      time: slotTime,
      startMin,
      endMin,
      estimatedEndTime,
      available: false,
      remainingPits: 0,
      activeMechanicsCount,
      status: "EXCEEDS_CLOSING",
      reason: `Sisa ${remainingBeforeClose} mnt sebelum tutup ${WORKSHOP_CLOSE_LABEL}`,
    };
  }

  const peakConcurrent = computePeakConcurrent(startMin, endMin, existing);
  const remainingPits = Math.max(0, activeMechanicsCount - peakConcurrent);

  if (remainingPits <= 0) {
    return {
      time: slotTime,
      startMin,
      endMin,
      estimatedEndTime,
      available: false,
      remainingPits: 0,
      activeMechanicsCount,
      status: "FULL",
      reason: "Semua pit penuh",
    };
  }

  return {
    time: slotTime,
    startMin,
    endMin,
    estimatedEndTime,
    available: true,
    remainingPits,
    activeMechanicsCount,
    status: "AVAILABLE",
    reason: null,
  };
}
