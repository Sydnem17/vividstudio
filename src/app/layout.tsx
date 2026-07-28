import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vivid Studio",
  description:
    "A learning-led authoring tool. Simple by default, powerful on demand, accessible throughout.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <body>{children}</body>
    </html>
  );
}
