import { ArrowUpRight, Menu } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { site } from "@/lib/site"

const LINKS = [
  { href: "#features", label: "How it works" },
  { href: "#examples", label: "Examples" },
  { href: "#faq", label: "FAQ" },
]

function GetStarted({ closeSheet = false }: { closeSheet?: boolean }) {
  const button = (
    <Button
      variant="secondary"
      size="lg"
      className="text-[15px]"
      nativeButton={false}
      role="link"
      render={<a href="/signup" />}
    >
      Get started <ArrowUpRight data-icon="inline-end" />
    </Button>
  )
  return closeSheet ? (
    <SheetClose nativeButton={false} role="link" render={button} />
  ) : (
    button
  )
}

export function Masthead() {
  return (
    <header className="sticky top-0 z-30 bg-surface">
      <div className="mx-auto grid h-17 w-[calc(100%-2.5rem)] grid-cols-[1fr_auto_auto] items-center gap-3.5 text-[15px] font-medium tracking-[-0.015em] md:h-19 md:w-[min(100%-5rem,74rem)] md:grid-cols-[1fr_auto_1fr]">
        <a href="#top" aria-label="n8n home" className="justify-self-start">
          <Logo size="lg" />
        </a>
        <nav
          aria-label="Main"
          className="flex items-center gap-[clamp(1.25rem,2.5vw,2.4rem)] max-md:hidden"
        >
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="underline-offset-4 hover:underline"
            >
              {link.label}
            </a>
          ))}
          <a
            href={site.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 underline-offset-4 hover:underline"
          >
            GitHub <ArrowUpRight className="size-4" />
          </a>
        </nav>
        <div className="flex items-center gap-6 justify-self-end">
          <a href="/login" className="underline-offset-4 hover:underline">
            Sign in
          </a>
          <span className="max-md:hidden">
            <GetStarted />
          </span>
        </div>
        <Sheet>
          <SheetTrigger
            aria-label="Navigation"
            render={
              <Button
                variant="ghost"
                size="icon-lg"
                className="-mr-2 md:hidden"
              />
            }
          >
            <Menu />
          </SheetTrigger>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>Navigation</SheetTitle>
            </SheetHeader>
            <nav aria-label="Mobile" className="flex flex-col gap-1 px-4">
              {LINKS.map((link) => (
                <SheetClose
                  key={link.href}
                  nativeButton={false}
                  role="link"
                  className="rounded-xl px-2 py-3 text-[15px] hover:bg-muted"
                  render={<a href={link.href} />}
                >
                  {link.label}
                </SheetClose>
              ))}
              <SheetClose
                nativeButton={false}
                role="link"
                className="flex items-center gap-1 rounded-xl px-2 py-3 text-[15px] hover:bg-muted"
                render={
                  <a href={site.repoUrl} target="_blank" rel="noreferrer" />
                }
              >
                GitHub <ArrowUpRight className="size-4" />
              </SheetClose>
              <div className="mt-4 border-t pt-4">
                <GetStarted closeSheet />
              </div>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}
