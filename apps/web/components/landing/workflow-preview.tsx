import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import dynamic from "next/dynamic"
import type { Sample } from "./samples"

const Workbench = dynamic(
  () => import("./workbench").then((module) => module.Workbench),
  {
    loading: () => (
      <div className="grid min-h-80 place-items-center" role="status">
        Loading workflow…
      </div>
    ),
  }
)

export function WorkflowPreview({ sample }: { sample: Sample }) {
  return (
    <DialogContent className="max-h-[85svh] overflow-auto p-4 sm:max-w-[min(94vw,66rem)] sm:p-7">
      <DialogHeader className="mr-6 text-left">
        <DialogTitle>{sample.name}</DialogTitle>
        <DialogDescription>{sample.description}</DialogDescription>
      </DialogHeader>
      <Workbench sample={sample} />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-md text-sm text-muted-foreground">
          This demo uses sample data. No email is sent.
        </p>
        <Button
          size="lg"
          className="h-12 px-5 text-[15px]"
          nativeButton={false}
          render={<a href="/signup" />}
        >
          Start building <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </DialogContent>
  )
}
