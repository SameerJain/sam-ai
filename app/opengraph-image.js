import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "sam.ai — I have become an AI now";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The card Discord/iMessage/etc. show when someone pastes the link.
// Styled like the site itself: baby blue page, navy chat header, teal bubble.
export default async function Image() {
  const pfp = await readFile(join(process.cwd(), "public/pfp.jpg"));
  const src = `data:image/jpeg;base64,${pfp.toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 48,
          background: "linear-gradient(180deg, #b9e2f5 0%, #8fcbe8 100%)",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            background: "#d7effa",
            border: "2px solid #8ec5df",
            borderRadius: 28,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 18,
              background: "#0b4a6b",
              padding: "20px 28px",
            }}
          >
            <img
              src={src}
              width={80}
              height={80}
              style={{ borderRadius: 40, border: "2px solid #9fd3ea", objectFit: "cover" }}
            />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 32, fontWeight: 700, color: "#e6f6ff" }}>sam.ai</div>
              <div style={{ fontSize: 18, color: "#9fd3ea" }}>Sameer 1.0 (Buffalo)</div>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginLeft: "auto",
                fontSize: 18,
                color: "#9fd3ea",
              }}
            >
              <div style={{ width: 10, height: 10, borderRadius: 5, background: "#4ade80" }} />
              online
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              justifyContent: "center",
              padding: "0 40px",
              gap: 22,
            }}
          >
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <div
                style={{
                  background: "#0e8fa8",
                  color: "#ffffff",
                  padding: "12px 24px",
                  borderRadius: 22,
                  borderBottomRightRadius: 4,
                  fontSize: 26,
                }}
              >
                are you an ai?
              </div>
            </div>

            <div style={{ display: "flex" }}>
              <div
                style={{
                  background: "#ffffff",
                  color: "#0b2f45",
                  padding: "20px 28px",
                  borderRadius: 22,
                  borderBottomLeftRadius: 4,
                  fontSize: 54,
                  fontWeight: 700,
                }}
              >
                I have become an AI now.
              </div>
            </div>

            <div style={{ display: "flex" }}>
              <div
                style={{
                  background: "#ffffff",
                  color: "#2f6383",
                  padding: "14px 22px",
                  borderRadius: 22,
                  borderBottomLeftRadius: 4,
                  fontSize: 24,
                }}
              >
                ask me about trains, lead pipes, smash, code
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    size
  );
}
