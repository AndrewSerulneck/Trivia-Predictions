import { QRCodeSVG } from "qrcode.react";

/** The plate: the modules plus a quiet zone, in design pixels. */
const PLATE = 430;
const QUIET = 24;

/** The TV's big join QR (TV plan D1), in the corner the app QR otherwise has. It never moves and nothing covers it. */
export const TvCsJoinQr = ({ value, label, title }: { value: string; label: string; title: string }) => (
  <div className="absolute flex flex-col items-end gap-[14px]" style={{ right: 70, bottom: 70 }}>
    <p className="font-black" style={{ fontSize: 44 }}>{label}</p>
    <div data-testid="tv-cs-join-qr" className="rounded-[28px] bg-white" style={{ width: PLATE, height: PLATE, padding: QUIET }}>
      <QRCodeSVG value={value} size={PLATE - QUIET * 2} level="M" marginSize={0} bgColor="#ffffff" fgColor="#020617" title={title} />
    </div>
  </div>
);
