"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const MultiSelectionPanel = ({
  selectedNodes,
  onDelete,
}: {
  selectedNodes: { id: string; selected?: boolean }[];
  onDelete: () => void;
}) => {
  const [showDeleteAlert, setShowDeleteAlert] = useState(false);

  const handleDelete = () => {
    onDelete();
    setShowDeleteAlert(false);
  };

  return (
    <>
      <div className="flex size-full flex-col">
        <div className="flex h-14 w-full shrink-0 items-center border-b border-border px-5">
          <h2 className="text-sm font-medium">Properties</h2>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          <div className="space-y-2">
            <Label className="text-xs font-medium">Selection</Label>
            <p className="text-sm text-muted-foreground">
              {selectedNodes.length} nodes selected
            </p>
          </div>
        </div>
        <div className="shrink-0 border-t border-border bg-muted/30 p-4">
          <Button
            onClick={() => setShowDeleteAlert(true)}
            size="sm"
            variant="ghost"
            className="h-8 w-8 p-0"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>

      <AlertDialog onOpenChange={setShowDeleteAlert} open={showDeleteAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete selected nodes</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {selectedNodes.length} nodes? This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
