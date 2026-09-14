import type { Metadata } from "next";
import "./globals.css";
import localFont from "next/font/local";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";

const matter = localFont({
  src: "../fonts/matter.woff2",
  display: "swap",
  preload: true,
});

export const metadata: Metadata = {
  title: "n8n",
  description: "Open source workflow automation tool",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={cn(matter.className, "antialiased")}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          disableTransitionOnChange
          enableSystem
        >
          {children}

          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
