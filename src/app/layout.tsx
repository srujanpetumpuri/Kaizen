import type { Metadata } from "next";
import { preload } from "react-dom";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { ReviewHost } from "@/components/ReviewHost";

export const metadata: Metadata = {
  title: "Kaizen",
  description: "Pixel knight animation playground.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // the two fonts start downloading with the HTML (used right away by the header and buttons)
  for (const f of ["vt323", "press-start-2p"])
    preload(`/fonts/${f}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>
        <PageShell>
          <SiteHeader />
          {children}
          <ReviewHost />
        </PageShell>
      </body>
    </html>
  );
}