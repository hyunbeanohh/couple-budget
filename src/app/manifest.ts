import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "똔똔 가계부",
    short_name: "똔똔 가계부",
    description: "부부가 함께 쓰는 가계부",
    start_url: "/",
    display: "standalone",
    // Android 시작 화면이 앱 아이콘, 첫 로딩 화면과 이어지게 같은 파랑을 쓴다
    background_color: "#2f7ff5",
    theme_color: "#3182f6",
    lang: "ko",
    // 그림이 가운데 80% 안에 있어 Android의 원형·물방울 마스크에도 잘리지 않는다
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
