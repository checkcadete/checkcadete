import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#1B0B3F",
        borderRadius: 36,
        border: "4px solid #14E8C4",
      }}
    >
      <span
        style={{
          color: "#14E8C4",
          fontSize: 78,
          fontWeight: 900,
          fontFamily: "sans-serif",
          letterSpacing: -2,
          lineHeight: 1,
        }}
      >
        42
      </span>
      <span
        style={{
          color: "#FFFFFF",
          fontSize: 14,
          fontWeight: 700,
          letterSpacing: 2,
          marginTop: 8,
          textTransform: "uppercase",
          fontFamily: "sans-serif",
        }}
      >
        CheckCadete
      </span>
    </div>,
    {
      ...size,
    },
  );
}
