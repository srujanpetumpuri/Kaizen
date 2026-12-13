import type { Metadata } from "next";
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