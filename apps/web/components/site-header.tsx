"use client";

import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { ChevronDownIcon } from "lucide-react";
import { CreateOptionsDropdown } from "./create-options-dropdown";
import { useTheme } from "next-themes";
import { ViewTransition } from "react";
import { IconMoonStars, IconSunHigh } from "@tabler/icons-react";

type SiteHeaderProps = {
  title: string;
  description: string;
};

export function SiteHeader({ title, description }: SiteHeaderProps) {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <header className="flex items-center justify-between gap-6 w-full">
      <div className="space-y-1">
        <ViewTransition name="header-content">
          <h1 className="text-2xl font-medium tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground line-clamp-1">
            {description}
          </p>
        </ViewTransition>
      </div>

      <ViewTransition name="header-actions">
        <div className="flex items-center gap-2">
          <ButtonGroup orientation="horizontal">
            <CreateOptionsDropdown
              createWorkflow={
                <Button size="sm" className=" text-xs">
                  Create Workflow
                </Button>
              }
            >
              <Button size="icon-sm">
                <ChevronDownIcon />
              </Button>
            </CreateOptionsDropdown>
          </ButtonGroup>
          <Button
            size="icon-sm"
            variant="outline"
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            <IconSunHigh className="transition-all rotate-0 scale-100 dark:-rotate-90 dark:scale-0" />
            <IconMoonStars className="transition-all absolute rotate-90 scale-0 dark:rotate-0 dark:scale-100" />
          </Button>
        </div>
      </ViewTransition>
    </header>
  );
}
