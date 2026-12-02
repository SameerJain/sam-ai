import "./globals.css";
import { SITE_HOST } from "../lib/site";

const description = "sameer in chat: trains, smash, code, and a suspiciously long take about public transit";

export const metadata = {
  metadataBase: new URL(`https://${SITE_HOST}`),
  title: "sam.ai",
  description,
  icons: { icon: "/pfp.jpg", apple: "/pfp.jpg" },
  openGraph: { title: "sam.ai", description, siteName: "sam.ai", type: "website" },
  twitter: { card: "summary_large_image", title: "sam.ai", description },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content", // keyboard shrinks the page instead of covering the input
  themeColor: "#0a3d7a",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
