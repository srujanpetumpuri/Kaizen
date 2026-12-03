import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";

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
        </PageShell>
      </body>
    </html>
  );
}