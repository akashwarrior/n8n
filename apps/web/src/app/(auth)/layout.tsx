import { Workflow } from "lucide-react";
import Link from "next/link";

export default function AuthRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="border-b border-border/50">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex h-14 items-center">
            <Link
              href="/landing"
              className="flex items-center gap-2 text-sm font-medium hover:opacity-80"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
                <Workflow className="h-4 w-4 text-primary-foreground" />
              </div>
              n8n
            </Link>
          </div>
        </div>
      </header>
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
