"use client";

import { useAtomValue } from "jotai";
import { WorkflowCanvas } from "./workflow-canvas";
import { TransitionPanel } from "../ui/transition-panel";
import useMeasure from "react-use-measure";
import { ReactFlowProvider } from "@xyflow/react";
import { Executions } from "../executions";
import { showExecutionTabAtom } from "@/store/workflow-store";

export function WorkflowWrapper() {
  const showExecutionTab = useAtomValue(showExecutionTabAtom);
  const [executionsRef, executionsBounds] = useMeasure();
  const [canvasRef, canvasBounds] = useMeasure();
  const height = Math.max(executionsBounds.height, canvasBounds.height);

  return (
    <TransitionPanel
      activeIndex={showExecutionTab ? 0 : 1}
      variants={{
        enter: (direction) => ({
          x: direction > 0 ? 364 : -364,
          opacity: 0,
          height: height > 0 ? height : "auto",
          position: "initial",
        }),
        center: {
          zIndex: 1,
          x: 0,
          opacity: 1,
          height: height > 0 ? height : "auto",
        },
        exit: (direction) => ({
          zIndex: 0,
          x: direction < 0 ? 364 : -364,
          opacity: 0,
          position: "absolute",
          top: 0,
          width: "100%",
        }),
      }}
      transition={{
        x: { type: "spring", stiffness: 300, damping: 30 },
        opacity: { duration: 0.2 },
      }}
      custom={showExecutionTab ? 1 : -1}
      className="h-full w-full overflow-hidden relative bg-background"
    >
      <div ref={executionsRef} className="relative min-h-full min-w-full bg-background">
        <Executions />
      </div>

      <div ref={canvasRef} className="relative min-h-full min-w-full bg-background">
        <ReactFlowProvider>
          <WorkflowCanvas />
        </ReactFlowProvider>
      </div>
    </TransitionPanel>
  );
}
