import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "또부가",
    short_name: "또부가",
    description: "부부가 함께 쓰는 가계부",
    start_url: "/",
    display: "standalone",
    background_color: "#f2f4f6",
    theme_color: "#3182f6",
    lang: "ko",
  };
}
