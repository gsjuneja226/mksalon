import { ImageResponse } from "next/og";
import { SALON_CONFIG } from "@/lib/config/salon";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          backgroundColor: "#FFFFFF",
          color: "#2C4A4A",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "9999px",
              backgroundColor: "#F4DCDC",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "26px",
              fontWeight: 600,
            }}
          >
            MK
          </div>
          <div style={{ display: "flex", fontSize: "26px", fontWeight: 600 }}>
            {SALON_CONFIG.name}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", fontSize: "64px", lineHeight: 1.08, fontWeight: 500 }}>
            Brows, lashes and facials, done with care.
          </div>
          <div style={{ display: "flex", fontSize: "24px", color: "#525D5D" }}>
            {`${SALON_CONFIG.address.city}, ${SALON_CONFIG.address.state} · ${SALON_CONFIG.hoursSummary}`}
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
