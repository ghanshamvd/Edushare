import { Suspense } from "react";
import Navigation from "@/components/Navigation";
import type { Metadata } from "next";
import "./globals.css";
import "./community.css";
import "./activity.css";
export const metadata: Metadata = {
  title: {
    default: "EduShare — Knowledge worth sharing",
    template: "%s | EduShare",
  },
  description: "Discover and share study notes, course materials and research.",
  icons: { icon: "/icon.svg" },
};
const themeScript =
  "try{var t=localStorage.getItem('edu-theme');document.documentElement.dataset.theme=t||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){}";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Suspense fallback={null}>
          <Navigation />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
