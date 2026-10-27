import { ImageResponse } from "next/og";

export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#1B0B3F",
        borderRadius: 6,
        border: "1.5px solid #14E8C4",
      }}
    >
      <span
        style={{
          color: "#14E8C4",
          fontSize: 18,
          fontWeight: 900,
          fontFamily: "sans-serif",
          letterSpacing: -1,
        }}
      >
        42
      </span>
    </div>,
    {
      ...size,
    },
  );
}
