import { cn } from "@/lib/utils";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

const CardActionWrapper = ({
  title,
  timeline,
  result,
}: {
  title: string;
  timeline: string;
  result?: string;
}) => (
  <Card className="flex-1 min-w-[160px] border-border">
    <CardHeader>
      <p className="text-xs text-muted-foreground">{title}</p>
      <CardTitle
        className={cn(
          "text-3xl font-medium tabular-nums",
          !result && "text-muted-foreground",
        )}
      >
        {result || "--"}
      </CardTitle>
      <p className="text-xs text-muted-foreground">{timeline}</p>
    </CardHeader>
  </Card>
);

const FIXED_TIMELINE = "Last 7 days";

export function SectionCards() {
  return (
    <div className="flex w-full gap-4 overflow-x-auto pb-2">
      <CardActionWrapper
        title="Executions"
        timeline={FIXED_TIMELINE}
        result="0"
      />

      <CardActionWrapper title="Failed" timeline={FIXED_TIMELINE} result="0" />

      <CardActionWrapper
        title="Success rate"
        timeline={FIXED_TIMELINE}
        result="100%"
      />

      <CardActionWrapper
        title="Avg. runtime"
        timeline={FIXED_TIMELINE}
        result="0s"
      />

      <CardActionWrapper
        title="Time saved"
        timeline={FIXED_TIMELINE}
        result="0h"
      />
    </div>
  );
}
