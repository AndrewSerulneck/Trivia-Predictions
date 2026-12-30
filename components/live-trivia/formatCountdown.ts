/** "0:11", "12:26", "2:05:10". */
export const formatCountdown = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const [hours, minutes, seconds] = [Math.floor(safe / 3600), Math.floor(safe / 60) % 60, String(safe % 60).padStart(2, "0")];
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
};
