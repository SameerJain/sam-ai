import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "sam.ai";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The card Discord/iMessage/etc. show when someone pastes the link.
export default async function Image() {
  const pfp = await readFile(join(process.cwd(), "public/pfp.jpg"));
  const src = `data:image/jpeg;base64,${pfp.toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 60, padding: 80,
          background: "linear-gradient(135deg, #0b4a6b 0%, #0e8fa8 100%)", color: "#e6f6ff",
        }}
      >
        <img src={src} width={300} height={300} style={{ borderRadius: 150, border: "8px solid #b9e2f5" }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 110, fontWeight: 800 }}>sam.ai</div>
          <div style={{ fontSize: 40, color: "#b9e2f5" }}>Sameer 1.0 (Buffalo)</div>
          <div style={{ fontSize: 36, marginTop: 30 }}>I have become an AI now. ask me about trains</div>
        </div>
      </div>
    ),
    size
  );
}
