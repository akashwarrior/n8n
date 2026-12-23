import { Fragment } from "react"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import type { ReactNode } from "react"
import { SectionArt, type Section } from "@/components/illustrations/scenes"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

type PageHeaderProps = {
  title: ReactNode
  label: string
  description?: ReactNode
  art?: Section
  back?: { href: string; label: string }
  actions?: ReactNode
}

export function PageBreadcrumb({
  label,
  back,
  className,
}: {
  label: string
  back?: { href: string; label: string }
  className?: string
}) {
  return (
    <Breadcrumb className={className}>
      <BreadcrumbList>
        {[{ href: "/", label: "Workspace" }, back].map(
          (crumb) =>
            crumb && (
              <Fragment key={crumb.href}>
                <BreadcrumbItem className="max-sm:hidden">
                  <BreadcrumbLink render={<Link href={crumb.href} />}>
                    {crumb.label}
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="max-sm:hidden" />
              </Fragment>
            )
        )}
        <BreadcrumbItem>
          <BreadcrumbPage className="max-w-48 truncate">{label}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

/** Breadcrumb row, then a large title with an optional scene beside it. */
export function PageHeader({
  title,
  label,
  description,
  art,
  back,
  actions,
}: PageHeaderProps) {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <PageBreadcrumb label={label} back={back} />
        {actions}
      </div>
      <header className="mt-7 mb-9 flex items-end justify-between gap-5 max-sm:mt-6 max-sm:mb-6">
        <div className="min-w-0">
          <h1 className="text-display wrap-anywhere">{title}</h1>
          {description && (
            <p className="mt-3 text-muted-foreground sm:text-base">
              {description}
            </p>
          )}
        </div>
        {art && (
          <SectionArt
            section={art}
            className="-mb-1 w-[21%] max-w-54 min-w-24 shrink-0"
          />
        )}
      </header>
    </>
  )
}

/** A smaller heading that splits a page, with an optional "View all" link. */
export function SectionHeader({
  title,
  href,
}: {
  title: string
  href?: string
}) {
  return (
    <div className="mt-10 mb-4 flex items-center justify-between gap-2">
      <h2 className="text-title max-sm:text-xl">{title}</h2>
      {href && (
        <Link
          href={href}
          className="inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
        >
          View all <ArrowUpRight className="size-4" />
        </Link>
      )}
    </div>
  )
}
