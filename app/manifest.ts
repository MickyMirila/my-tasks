import type { MetadataRoute } from "next";

/** Lets phones install the app on the home screen and open it without the browser bars. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "המשימות שלי",
    short_name: "המשימות שלי",
    description: "ניהול משימות אישי עם סוכן AI",
    id: "/",
    start_url: "/",
    display: "standalone",
    lang: "he",
    dir: "rtl",
    background_color: "#f4f5f2",
    theme_color: "#f4f5f2",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
