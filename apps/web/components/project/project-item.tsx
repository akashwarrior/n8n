import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  IconDotsVertical,
  IconEdit,
  IconExternalLink,
  IconTrash,
} from "@tabler/icons-react";

type ProjectItemProps = {
  title: string;
  projectName: string;
  description: string[];
  icon?: React.ReactNode;
  status?: React.ReactNode;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
  openProject: () => void;
};

export function ProjectItem({
  title,
  projectName,
  description,
  icon,
  status,
  onOpen,
  onRename,
  onDelete,
  openProject,
}: ProjectItemProps) {
  return (
    <div className="group flex items-center gap-4 p-4 rounded-lg border border-border bg-card transition-all hover:shadow-sm hover:border-primary/20">
      {icon && (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          {icon}
        </div>
      )}

      <div className="flex-1 min-w-0 space-y-1">
        <h3 className="font-medium truncate text-sm">{title}</h3>
        <p className="text-xs text-muted-foreground truncate">
          {description.join(" · ")}
        </p>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <Badge
          variant="secondary"
          onClick={(e) => {
            e.preventDefault();
            openProject();
          }}
          className="hidden sm:inline-flex cursor-pointer text-xs px-2.5 py-0.5 hover:bg-background/50 ring ring-transparent hover:ring-primary/20"
        >
          {projectName}
        </Badge>

        {status}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
              <IconDotsVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36">
            <DropdownMenuItem
              onClick={(e) => {
                e.preventDefault();
                onOpen();
              }}
            >
              <IconExternalLink className="h-4 w-4" />
              Open
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={(e) => {
                e.preventDefault();
                onRename();
              }}
            >
              <IconEdit className="h-4 w-4" />
              Rename
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={(e) => {
                e.preventDefault();
                onDelete();
              }}
            >
              <IconTrash className="h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
