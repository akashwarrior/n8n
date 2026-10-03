"use client";

import { useAtomValue, useSetAtom } from "jotai";
import { useState } from "react";
import { Canvas } from "@/components/flow/canvas";
import { Connection } from "@/components/flow/connection";
import { Controls } from "@/components/flow/controls";
import { WorkflowToolbar } from "@/components/workflow/workflow-toolbar";
import { nanoid } from "nanoid";
import { Edge } from "../flow/edge";
import { AIPrompt } from "../flow/prompt";
import { ActionNode } from "./nodes/action-node";
import {
  type ContextMenuState,
  useContextMenuHandlers,
  WorkflowContextMenu,
} from "./workflow-context-menu";
import {
  ConnectionMode,
  FinalConnectionState,
  type OnConnect,
  useReactFlow,
  type Connection as XYFlowConnection,
  type Edge as XYFlowEdge,
} from "@xyflow/react";
import {
  addEdgeAtom,
  addNodeWithEdgeAtom,
  edgesAtom,
  nodesAtom,
  onEdgesChangeAtom,
  onNodesChangeAtom,
  showWorkflowPanelAtom,
} from "@/store/workflow-store";
import type { WorkflowNode } from "@/lib/workflow-types";
import { FIT_VIEW_OPTIONS } from "@/lib/workflow-constants";

const nodeTypes = { action: ActionNode } as const;
const edgeTypes = { edge: Edge } as const;

export function WorkflowCanvas() {
  const nodes = useAtomValue(nodesAtom);
  const edges = useAtomValue(edgesAtom);
  const onNodesChange = useSetAtom(onNodesChangeAtom);
  const onEdgesChange = useSetAtom(onEdgesChangeAtom);
  const addEdge = useSetAtom(addEdgeAtom);
  const addNodeWithEdge = useSetAtom(addNodeWithEdgeAtom);
  const setShowWorkflowPanel = useSetAtom(showWorkflowPanelAtom);
  const { screenToFlowPosition } = useReactFlow();

  const [contextMenuState, setContextMenuState] =
    useState<ContextMenuState>(null);

  const { onNodeContextMenu, onPaneContextMenu } = useContextMenuHandlers(
    screenToFlowPosition,
    setContextMenuState,
  );

  const closeContextMenu = () => setContextMenuState(null);

  const isValidConnection = (connection: XYFlowConnection | XYFlowEdge) => {
    if (connection.source === connection.target) {
      return false;
    }
    return true;
  };

  const onConnect: OnConnect = (connection: XYFlowConnection) => {
    addEdge({
      id: nanoid(),
      ...connection,
      type: "default",
    });
  };

  const onConnectEnd = (
    event: MouseEvent | TouchEvent,
    connectionState: FinalConnectionState,
  ) => {
    if (connectionState.isValid || !connectionState.fromNode) {
      return;
    }

    const { clientX, clientY } =
      "changedTouches" in event ? event.changedTouches[0] : event;

    const position = screenToFlowPosition({
      x: clientX,
      y: clientY,
    });
    const nodeHeight = 192;
    position.y -= nodeHeight / 2;

    const newNode: WorkflowNode = {
      id: nanoid(),
      type: "action",
      position,
      data: {},
    };

    const newEdge = {
      id: nanoid(),
      source: connectionState.fromNode.id,
      target: newNode.id,
      type: "edge",
    };

    addNodeWithEdge({ node: newNode, edge: newEdge });
    setShowWorkflowPanel(true);
  };

  const onPaneClick = () => {
    closeContextMenu();
    setShowWorkflowPanel(false);
  };

  const onNodeDoubleClick = () => setShowWorkflowPanel((prev) => !prev);

  return (
    <>
      <div className="pointer-events-auto">
        <WorkflowToolbar />
      </div>

      <Canvas
        connectionLineComponent={Connection}
        connectionMode={ConnectionMode.Strict}
        onConnect={onConnect}
        onConnectEnd={onConnectEnd}
        isValidConnection={isValidConnection}
        nodes={nodes}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onNodeContextMenu={onNodeContextMenu}
        onNodeDoubleClick={onNodeDoubleClick}
        edges={edges}
        edgeTypes={edgeTypes}
        onEdgesChange={onEdgesChange}
        onEdgeContextMenu={(e) => e.preventDefault()}
        onPaneClick={onPaneClick}
        onPaneContextMenu={onPaneContextMenu}
        fitViewOptions={FIT_VIEW_OPTIONS}
        fitView={true}
      >
        <Controls
          fitViewOptions={FIT_VIEW_OPTIONS}
          orientation="horizontal"
          showInteractive={true}
          showFitView={true}
          showZoom={true}
        />
      </Canvas>

      <AIPrompt />

      <WorkflowContextMenu
        menuState={contextMenuState}
        onClose={closeContextMenu}
      />
    </>
  );
}
