import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "sam.ai — Sameer 1.0 in Buffalo, with trains, Smash, and code";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const pfp = await readFile(join(process.cwd(), "public/pfp.jpg"));
  const src = `data:image/jpeg;base64,${pfp.toString("base64")}`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: "#0a3d7a",
      }}
    >
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 145,
          background: "#b9d9ff",
        }}
      />

      <div
        style={{
          position: "absolute",
          top: 54,
          bottom: 164,
          left: 72,
          right: 72,
          display: "flex",
          alignItems: "center",
          gap: 52,
        }}
      >
        <div
          style={{
            width: 205,
            height: 205,
            display: "flex",
            flexShrink: 0,
            borderRadius: 110,
            border: "8px solid #b9d9ff",
            background: "#007aff",
            overflow: "hidden",
          }}
        >
          <img src={src} width={205} height={205} style={{ objectFit: "cover" }} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ fontSize: 82, fontWeight: 700, color: "#e6f6ff", lineHeight: 1 }}>
            sam.ai
          </div>
          <div style={{ marginTop: 12, fontSize: 27, color: "#b9d9ff" }}>
            Sameer 1.0 (Buffalo)
          </div>
          <div
            style={{
              alignSelf: "flex-start",
              marginTop: 28,
              padding: "18px 24px",
              borderRadius: 18,
              borderBottomLeftRadius: 4,
              background: "#ffffff",
              color: "#0a2540",
              fontSize: 42,
              fontWeight: 600,
              whiteSpace: "nowrap",
            }}
          >
            I have become an AI now.
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 72,
          right: 72,
          bottom: 28,
          height: 88,
          display: "flex",
          alignItems: "center",
          gap: 28,
        }}
      >
        <div style={{ display: "flex", width: 190, fontSize: 24, fontWeight: 700, color: "#0a2540" }}>
          ask about
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 14, height: 14, borderRadius: 7, background: "#007aff" }} />
            <div style={{ height: 4, flex: 1, background: "#007aff" }} />
            <div style={{ width: 14, height: 14, borderRadius: 7, background: "#007aff" }} />
            <div style={{ height: 4, flex: 1, background: "#007aff" }} />
            <div style={{ width: 14, height: 14, borderRadius: 7, background: "#007aff" }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 21, color: "#0a2540" }}>
            <div>trains</div>
            <div>smash</div>
            <div>code</div>
          </div>
        </div>
      </div>
    </div>,
    size
  );
}
