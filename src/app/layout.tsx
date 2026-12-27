import type { Metadata, Viewport } from "next";
import { OfflineSupport } from "@/components/OfflineSupport";
import { Providers } from "@/components/Providers";
import { INSTALL_INIT_SCRIPT } from "@/lib/install";
import { OPENING_INIT_SCRIPT } from "@/lib/opening";
import { THEME_INIT_SCRIPT } from "@/lib/storage";
import "./globals.css";

const name = "똔똔 가계부";
const description = "공동 지출은 함께 보고, 나만의 기록은 나만 보는 부부 가계부";
// 공유 썸네일은 전체 주소가 필요하다. Vercel은 자동으로 정해지고, 직접 운영하면 SITE_URL을 넣는다
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const siteUrl = process.env.SITE_URL || (vercelHost ? `https://${vercelHost}` : "http://localhost:3000");

// 썸네일 그림은 opengraph-image.jpg를 Next.js가 자동으로 연결한다
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: name,
  description,
  applicationName: name,
  // 둘만 쓰는 가계부라 검색 결과에 나오지 않게 한다. 링크 미리보기에는 영향이 없다
  robots: { index: false, follow: false },
  openGraph: { type: "website", locale: "ko_KR", url: "/", siteName: name, title: name, description },
  twitter: { card: "summary_large_image", title: name, description },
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
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT + OPENING_INIT_SCRIPT + INSTALL_INIT_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
        <OfflineSupport />
      </body>
    </html>
  );
}
