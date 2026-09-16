"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { cn } from "@/lib/utils";

import { ExecutionsPanel } from "@/components/project/executions-panel";
import { TransitionPanel } from "@/components/ui/transition-panel";
import { CredentialsPanel } from "@/components/project/credentials-panel";
import { WorkflowsPanel } from "@/components/project/workflows-panel";

const PROJECT_TABS = [
  { label: "Workflows", slug: "workflows" },
  { label: "Credentials", slug: "credentials" },
  { label: "Executions", slug: "executions" },
] as const;

const variants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 50 : -50,
    opacity: 0,
    height: "auto",
    position: "initial",
  }),
  center: {
    x: 0,
    opacity: 1,
    height: "auto",
  },
  exit: (direction: number) => ({
    x: direction < 0 ? 50 : -50,
    opacity: 0,
    position: "absolute",
    top: 0,
    width: "100%",
  }),
} as const;

const transition = {
  x: { type: "spring", stiffness: 400, damping: 40 },
  opacity: { duration: 0.15 },
} as const;

type SectionProjectProps = {
  projectId: string | null;
};

export function SectionProject({ projectId }: SectionProjectProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const initialSlug = () => {
    return searchParams.get("tab")?.toLowerCase() || PROJECT_TABS[0].slug;
  };

  const [activeIndex, setActiveIndex] = useState(
    Math.max(
      PROJECT_TABS.findIndex((tab) => tab.slug === initialSlug()),
      0,
    ),
  );
  const [direction, setDirection] = useState(1);

  const handleSetActiveIndex = (newIndex: number) => {
    const nextSlug = PROJECT_TABS[newIndex].slug;
    const currentParams = new URLSearchParams(searchParams.toString());
    currentParams.set("tab", nextSlug);

    router.replace(`${pathname}?${currentParams.toString()}`, {
      scroll: false,
    });
    setDirection(newIndex > activeIndex ? 1 : -1);
    setActiveIndex(newIndex);
  };

  return (
    <div className="w-full space-y-4">
      <div className="inline-flex gap-1 p-1 rounded-lg bg-muted/50">
        {PROJECT_TABS.map((tab, index) => (
          <button
            key={tab.slug}
            onClick={() => handleSetActiveIndex(index)}
            className={cn(
              "px-4 py-2 text-sm font-medium rounded-md transition-all",
              activeIndex === index
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden">
        <TransitionPanel
          activeIndex={activeIndex}
          variants={variants}
          transition={transition}
          custom={direction}
        >
          <WorkflowsPanel key={PROJECT_TABS[0].slug} projectId={projectId} />
          <CredentialsPanel key={PROJECT_TABS[1].slug} projectId={projectId} />
          <ExecutionsPanel key={PROJECT_TABS[2].slug} projectId={projectId} />
        </TransitionPanel>
      </div>
    </div>
  );
}
