import "./globals.css";

export const metadata = {
  title: "sam.ai",
  description: "The world's most advanced Sameer model.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
