import type { Metadata } from "next";
import { Geist, Geist_Mono, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const jetBrainMono = JetBrains_Mono({
  variable: "--font-jetbrain-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Scrabble",
  description:
    "whatever the title says.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${jetBrainMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
