import type { CSSProperties } from "react"
import { cookies } from "next/headers"
import { Logo } from "@/components/brand/logo"
import { AppSidebar } from "@/components/shell/app-sidebar"
import type { SidebarUser } from "@/components/shell/nav-user"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"

export async function AppShell({
  user,
  children,
}: Readonly<{ user: SidebarUser; children: React.ReactNode }>) {
  const cookieStore = await cookies()

  return (
    <SidebarProvider
      defaultOpen={cookieStore.get("sidebar_state")?.value !== "false"}
      style={
        {
          "--sidebar-width": "15rem",
          "--sidebar-width-icon": "4rem",
        } as CSSProperties
      }
    >
      <AppSidebar
        user={{
          name: user.name,
          email: user.email,
          image: user.image,
          emailVerified: user.emailVerified,
        }}
      />
      <SidebarInset className="min-w-0">
        <div className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background px-5 md:hidden">
          <SidebarTrigger aria-label="Open sidebar" />
          <Logo size="sm" />
        </div>
        <main className="mx-auto w-full max-w-300 min-w-0 px-5 pt-7 pb-24 sm:px-8 lg:px-12">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
