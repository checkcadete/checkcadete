import { ImageResponse } from "next/og";

export const alt = "CheckCadete Admin — Gestão e Operações do Campus 42 Luanda";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#1B0B3F",
        padding: "60px 70px",
        fontFamily: "sans-serif",
      }}
    >
      {/* Top Header Badge */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "16px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "56px",
            height: "56px",
            borderRadius: "14px",
            backgroundColor: "#14E8C4",
            color: "#1B0B3F",
            fontSize: "28px",
            fontWeight: 900,
          }}
        >
          42
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
          }}
        >
          <span
            style={{
              color: "#14E8C4",
              fontSize: "18px",
              fontWeight: 800,
              letterSpacing: "2px",
              textTransform: "uppercase",
            }}
          >
            42 Luanda
          </span>
          <span
            style={{
              color: "#A79BC8",
              fontSize: "14px",
              fontWeight: 500,
            }}
          >
            Backoffice &amp; Operações
          </span>
        </div>
      </div>

      {/* Central Title & Description */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "16px",
          maxWidth: "960px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "6px 14px",
            borderRadius: "20px",
            backgroundColor: "rgba(20, 232, 196, 0.15)",
            border: "1px solid rgba(20, 232, 196, 0.35)",
            color: "#14E8C4",
            fontSize: "14px",
            fontWeight: 700,
            width: "fit-content",
            textTransform: "uppercase",
            letterSpacing: "1px",
          }}
        >
          Painel de Gestão Oficial
        </div>

        <div
          style={{
            display: "flex",
            fontSize: "62px",
            fontWeight: 900,
            color: "#FFFFFF",
            lineHeight: 1.1,
            letterSpacing: "-1.5px",
          }}
        >
          CheckCadete&nbsp;<span style={{ color: "#14E8C4" }}>Admin</span>
        </div>

        <div
          style={{
            fontSize: "22px",
            color: "#CBD5E1",
            lineHeight: 1.45,
          }}
        >
          Gestão integral do campus: controlo de refeições na cantina, eventos e presenças QR, ritmo
          de progressão Pace, feedback 42ping e sala PlayStation.
        </div>
      </div>

      {/* Bottom Feature Badges */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "14px",
        }}
      >
        {[
          "Gestão de Cadetes",
          "Controlo de Refeições",
          "Eventos & QR",
          "Ritmo Pace",
          "42ping",
          "PlayStation Lounge",
        ].map((tag) => (
          <div
            key={tag}
            style={{
              padding: "8px 16px",
              borderRadius: "10px",
              backgroundColor: "rgba(255, 255, 255, 0.08)",
              border: "1px solid rgba(255, 255, 255, 0.15)",
              color: "#E2E8F0",
              fontSize: "14px",
              fontWeight: 600,
            }}
          >
            {tag}
          </div>
        ))}
      </div>
    </div>,
    {
      ...size,
    },
  );
}
