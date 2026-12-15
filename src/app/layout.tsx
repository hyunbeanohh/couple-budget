import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/Providers";
import { THEME_INIT_SCRIPT } from "@/lib/storage";
import "./globals.css";

export const metadata: Metadata = {
  title: "똔똔 가계부",
  description: "부부가 함께 쓰는 가계부",
  applicationName: "똔똔 가계부",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f4f6" },
    { media: "(prefers-color-scheme: dark)", color: "#111214" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // data-theme은 첫 화면 전에 스크립트가 바꾸므로 hydration 경고를 끈다
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
