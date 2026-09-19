"use client";

import { useHydrateAtoms } from "jotai/utils";
import type { WorkflowEdge, WorkflowNode } from "@/store/workflow-store";
import { useAtomValue } from "jotai";
import { WorkflowCanvas } from "./workflow-canvas";
import { TransitionPanel } from "../ui/transition-panel";
import useMeasure from "react-use-measure";
import { ReactFlowProvider } from "@xyflow/react";
import { Executions } from "../executions";
import {
  edgesAtom,
  nodesAtom,
  projectIdAtom,
  showExecutionTabAtom,
  workflowIdAtom,
} from "@/store/workflow-store";

type WorkflowWrapperProp = {
  initialNodes: WorkflowNode[];
  initialEdges: WorkflowEdge[];
  projectId: string;
  workflowId: string;
  showExecutionTab: boolean;
};

export function WorkflowWrapper(props: WorkflowWrapperProp) {
  useHydrateAtoms([
    [nodesAtom, props.initialNodes],
    [edgesAtom, props.initialEdges],
    [projectIdAtom, props.projectId],
    [workflowIdAtom, props.workflowId],
    [showExecutionTabAtom, props.showExecutionTab],
  ] as const);
  const showExecutionTab = useAtomValue(showExecutionTabAtom);
  const [ref, bounds] = useMeasure();

  return (
    <TransitionPanel
      activeIndex={showExecutionTab ? 0 : 1}
      variants={{
        enter: (direction) => ({
          x: direction > 0 ? 364 : -364,
          opacity: 0,
          height: bounds.height > 0 ? bounds.height : "auto",
          position: "initial",
        }),
        center: {
          zIndex: 1,
          x: 0,
          opacity: 1,
          height: bounds.height > 0 ? bounds.height : "auto",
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
      <div ref={ref} className="relative min-h-full min-w-full bg-background">
        <Executions />
      </div>

      <div ref={ref} className="relative min-h-full min-w-full bg-background">
        <ReactFlowProvider>
          <WorkflowCanvas />
        </ReactFlowProvider>
      </div>
    </TransitionPanel>
  );
}
