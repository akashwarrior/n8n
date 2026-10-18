"use client"

import { useState } from "react"
import { useTheme } from "next-themes"
import { toast } from "sonner"
import { BookOpen, ChevronsUpDown, LogOut, Sun, UserRound } from "lucide-react"
import { signOut, useSession } from "@/lib/auth-client"
import { initials } from "@/lib/format"
import { site } from "@/lib/site"
import { AccountSettings } from "@/components/settings/account-settings"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"

export type SidebarUser = {
  name: string
  email: string
  image?: string | null
  emailVerified: boolean
}

const THEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
]

export function NavUser({ user: initialUser }: { user: SidebarUser }) {
  const { isMobile } = useSidebar()
  const { theme, setTheme } = useTheme()
  const { data: session } = useSession()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const user: SidebarUser = session?.user ?? initialUser

  const handleSignOut = () =>
    signOut({
      fetchOptions: {
        onSuccess: () => {
          window.location.replace("/login")
        },
        onError: () => {
          toast.error("Could not sign out")
        },
      },
    })

  const identity = (
    <>
      <Avatar className="size-8">
        <AvatarImage src={user.image || undefined} alt="" />
        <AvatarFallback className="bg-tint-pink text-xs text-tint-foreground">
          {initials(user.name)}
        </AvatarFallback>
      </Avatar>
      <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
        <span className="truncate font-medium text-foreground">
          {user.name}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {user.email}
        </span>
      </div>
    </>
  )

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="rounded-xl group-data-[collapsible=icon]:justify-center data-popup-open:bg-sidebar-accent"
              />
            }
          >
            {identity}
            <ChevronsUpDown className="ml-auto size-4 group-data-[collapsible=icon]:hidden" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
            className="min-w-56"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex items-center gap-2 text-sm">
                {identity}
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => setSettingsOpen(true)}>
                <UserRound />
                Account
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Sun />
                  Theme
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={theme}
                    onValueChange={setTheme}
                  >
                    {THEMES.map((option) => (
                      <DropdownMenuRadioItem
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuItem
                render={
                  <a
                    href={site.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                <BookOpen />
                Source code
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut}>
              <LogOut />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>

      <AccountSettings
        user={user}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
      />
    </SidebarMenu>
  )
}
