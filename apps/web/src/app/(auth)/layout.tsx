import { WorkflowIcon } from "@/components/ui/workflow-icon";
import Link from "next/link";
import { Activity, Database } from "lucide-react";

export default function AuthRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex bg-background selection:bg-accent/30 font-sans">
      <div className="relative hidden w-1/2 lg:flex flex-col justify-between border-r border-border overflow-hidden bg-card/30">
        <div className="absolute inset-0 z-0 bg-dotted opacity-60 pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] h-[500px] bg-accent rounded-[100%] mix-blend-multiply dark:mix-blend-screen filter blur-[150px] opacity-20 pointer-events-none" />
        
        <div className="relative z-10 p-12">
          <Link href="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity w-fit">
            <WorkflowIcon className="size-6 text-foreground" />
            <span className="text-xl font-bold tracking-tight uppercase">n8n</span>
          </Link>
        </div>

        <div className="relative z-10 flex-1 flex items-center justify-center w-full max-w-md mx-auto">
          <div className="w-full flex flex-col gap-0 items-start">
             <div className="flex items-center gap-4 bg-background border border-border p-4 w-3/4 shadow-sm">
                <div className="w-8 h-8 bg-accent/20 border border-accent flex items-center justify-center text-accent"><Activity className="size-4" /></div>
                <div className="flex flex-col"><span className="text-sm font-medium">Webhook</span><span className="text-[10px] text-muted-foreground uppercase font-mono tracking-widest">Trigger</span></div>
             </div>
             <div className="w-px h-6 bg-border ml-8" />
             <div className="flex items-center gap-4 bg-background border border-border p-4 w-3/4 ml-4 shadow-sm">
                <div className="w-8 h-8 bg-card border border-border flex items-center justify-center text-foreground"><Database className="size-4" /></div>
                <div className="flex flex-col"><span className="text-sm font-medium">Data Transformation</span><span className="text-[10px] text-muted-foreground uppercase font-mono tracking-widest">JavaScript Code</span></div>
             </div>
             <div className="w-px h-6 bg-border ml-12" />
             <div className="flex items-center gap-4 bg-background border border-border p-4 w-3/4 ml-8 shadow-sm">
                <div className="w-8 h-8 bg-foreground flex items-center justify-center text-background"><Activity className="size-4" /></div>
                <div className="flex flex-col"><span className="text-sm font-medium">PostgreSQL</span><span className="text-[10px] text-muted-foreground uppercase font-mono tracking-widest">Insert Record</span></div>
             </div>
          </div>
        </div>

        <div className="relative z-10 p-12">
          <div className="flex items-center gap-4 text-[10px] font-mono tracking-widest text-muted-foreground uppercase mb-4">
             <Activity className="size-4" />
             <span>System Status: Optimal</span>
          </div>
          <p className="text-sm font-light text-muted-foreground leading-relaxed max-w-md">
            Engineered for scale and precision. Build autonomous workflows with complete programmatic control.
          </p>
        </div>
      </div>

      <div className="relative flex flex-1 items-center justify-center p-6 sm:p-12 bg-background">
        <div className="absolute top-8 left-8 lg:hidden">
          <Link href="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
            <WorkflowIcon className="size-6 text-foreground" />
          </Link>
        </div>

        <div className="w-full max-w-[400px]">
          {children}
        </div>
      </div>
    </div>
  );
}
