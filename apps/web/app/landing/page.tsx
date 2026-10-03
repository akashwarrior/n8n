"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Activity, Layers, Database, Lock, Code2, Shield, LayoutGrid } from "lucide-react";
import { WorkflowIcon } from "@/components/ui/workflow-icon";
import { IconMoonStars, IconSunHigh } from "@tabler/icons-react";
import { useTheme } from "next-themes";
import { motion } from "motion/react";
import { useSyncExternalStore } from "react";

const subscribeToHydration = () => () => {};
const getClientHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

export default function LandingPage() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribeToHydration,
    getClientHydrationSnapshot,
    getServerHydrationSnapshot,
  );

  return (
    <main className="relative min-h-screen w-full bg-background text-foreground selection:bg-accent/30 overflow-x-hidden font-sans flex flex-col">
      
      {/* Background */}
      <div className="fixed inset-0 z-0 bg-dotted opacity-60 pointer-events-none" />
      
      <div className="absolute top-0 right-0 w-full h-[120vh] z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[10%] right-[-10%] w-[80vw] h-[40vh] bg-accent rounded-[100%] mix-blend-multiply dark:mix-blend-screen filter blur-[120px] opacity-70 rotate-[-20deg]" />
        <div className="absolute top-[30%] right-[10%] w-[60vw] h-[30vh] bg-[oklch(0.8_0.2_90)] rounded-[100%] mix-blend-multiply dark:mix-blend-screen filter blur-[100px] opacity-50 rotate-[-15deg]" />
        <div className="absolute top-[40%] right-[-20%] w-[70vw] h-[50vh] bg-[oklch(0.6_0.2_30)] rounded-[100%] mix-blend-multiply dark:mix-blend-screen filter blur-[150px] opacity-60 rotate-[-30deg]" />
      </div>

      {/* Header */}
      <header className="relative z-50 w-full pt-8 px-8">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between">
          <Link href="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
            <WorkflowIcon className="size-6 text-foreground" />
          </Link>
          <div className="flex items-center gap-8 text-[11px] font-medium tracking-wide uppercase">
            <Link href="#features" className="text-muted-foreground hover:text-foreground transition-colors hidden md:block">Features</Link>
            <Link href="#pricing" className="text-muted-foreground hover:text-foreground transition-colors hidden md:block">Pricing</Link>
            <Link href="https://github.com/akashwarrior/n8n" className="text-muted-foreground hover:text-foreground transition-colors hidden md:block">Docs</Link>
            
            {mounted && (
              <button
                className="w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              >
                {resolvedTheme === "dark" ? <IconSunHigh className="size-4" /> : <IconMoonStars className="size-4" />}
              </button>
            )}
            
            <Link href="/login">
              <Button className="h-10 rounded-none px-6 text-xs bg-foreground text-background hover:bg-foreground/90 transition-transform active:scale-95 shadow-sm">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 w-full min-h-[calc(100vh-100px)] flex flex-col xl:flex-row items-center justify-center px-8 md:px-16 pt-12 pb-32">
        <motion.div 
          className="w-full max-w-7xl mx-auto flex flex-col xl:flex-row items-center justify-between gap-16"
          initial="hidden"
          animate="show"
          viewport={{ once: true }}
          variants={{
            hidden: {},
            show: { transition: { staggerChildren: 0.15 } },
          }}
        >
          {/* Left: Copy */}
          <motion.div 
            className="w-full xl:w-[45%] flex flex-col items-start text-left"
            variants={{
              hidden: { opacity: 0, y: 30 },
              show: { opacity: 1, y: 0, transition: { duration: 1, ease: [0.16, 1, 0.3, 1] } }
            }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 mb-8 bg-background/50 backdrop-blur-md border border-border rounded-none shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
              <span className="text-[11px] font-medium tracking-wide text-foreground uppercase">
                Open Workflow Automation
              </span>
            </div>

            <h1 className="text-6xl md:text-7xl lg:text-[5.5rem] font-medium tracking-tighter leading-[0.95] mb-8 text-foreground mix-blend-normal">
              All your tools,<br />
              brought together<br />
              in one place
            </h1>

            <p className="text-lg leading-relaxed text-muted-foreground max-w-sm mb-10 font-normal">
              Bring order to your workflows by connecting the tools that matter most. Built for engineering teams.
            </p>

            <div className="flex items-center gap-4">
              <Link href="/signup">
                <Button className="h-12 rounded-none px-8 text-sm font-medium bg-foreground text-background shadow-xl hover:bg-foreground/90 transition-all uppercase tracking-widest">
                  Get Started
                </Button>
              </Link>
              <Link href="https://github.com/akashwarrior/n8n">
                <Button variant="outline" className="h-12 rounded-none px-8 text-sm font-medium bg-background/50 backdrop-blur-md border-border hover:bg-muted transition-all shadow-sm uppercase tracking-widest">
                  Learn More
                </Button>
              </Link>
            </div>
            
            <div className="mt-10 flex items-center gap-4">
              <div className="flex -space-x-2">
                <div className="w-8 h-8 rounded-full border border-border bg-card" />
                <div className="w-8 h-8 rounded-full border border-border bg-muted" />
                <div className="w-8 h-8 rounded-full border border-border bg-card" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-0.5 text-accent">
                  <span className="text-sm">★</span><span className="text-sm">★</span><span className="text-sm">★</span><span className="text-sm">★</span><span className="text-sm">★</span>
                </div>
                <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest">Trusted by thousands of teams</span>
              </div>
            </div>
          </motion.div>

          {/* Right: Technical Panel */}
          <motion.div 
            className="w-full xl:w-[50%] relative max-w-2xl"
            variants={{
              hidden: { opacity: 0, scale: 0.95 },
              show: { opacity: 1, scale: 1, transition: { duration: 1.2, ease: [0.16, 1, 0.3, 1] } }
            }}
          >
            <div className="relative mx-auto rounded-none bg-background/95 backdrop-blur-xl text-foreground shadow-2xl overflow-hidden p-8 border border-border group">
              
              {/* Corner brackets */}
              <div className="absolute top-0 left-0 w-3 h-3 border-t border-l border-foreground/20 group-hover:border-accent transition-colors" />
              <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-foreground/20 group-hover:border-accent transition-colors" />
              <div className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-foreground/20 group-hover:border-accent transition-colors" />
              <div className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-foreground/20 group-hover:border-accent transition-colors" />

              {/* Header */}
              <div className="flex items-center justify-between pb-6 border-b border-border mb-8">
                <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                  <span>Workspace /</span> <span className="text-foreground">Active Workflow</span>
                </div>
                <div className="px-2 py-0.5 bg-accent/10 text-accent text-[10px] font-mono border border-accent/20">
                  RUNNING
                </div>
              </div>

              {/* Data Visualization */}
              <div className="flex justify-between items-end mb-4">
                <div>
                  <div className="text-[10px] font-mono text-muted-foreground mb-2 uppercase tracking-widest">Execution Throughput</div>
                  <div className="flex items-baseline gap-3">
                    <span className="text-5xl md:text-6xl font-medium tracking-tighter">142.8<span className="text-3xl text-muted-foreground">ms</span></span>
                    <span className="text-accent text-sm font-mono">+12%</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-mono text-muted-foreground mb-2 uppercase tracking-widest">Active Nodes</div>
                  <div className="text-4xl font-medium tracking-tighter">04</div>
                </div>
              </div>

              {/* Progress/Signal Bar */}
              <div className="w-full flex gap-1 mb-8">
                <div className="h-2 bg-accent w-[40%]" />
                <div className="h-2 bg-accent/80 w-[20%]" />
                <div className="h-2 bg-muted flex-1 flex gap-0.5">
                  {[...Array(20)].map((_, i) => <div key={i} className="h-full w-1 bg-background" />)}
                </div>
              </div>

              {/* Node Network Map */}
              <div className="relative w-full h-32 border border-border bg-card/50 flex items-center justify-between px-6">
                <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
                  <path d="M 60 64 L 140 64" stroke="currentColor" className="text-border" strokeWidth="1" strokeDasharray="4 4" fill="none" />
                  <path d="M 180 64 L 260 64" stroke="currentColor" className="text-border" strokeWidth="1" strokeDasharray="4 4" fill="none" />
                </svg>

                <div className="relative z-10 w-10 h-10 border border-border bg-background rotate-45 flex items-center justify-center">
                  <div className="w-2 h-2 bg-muted-foreground" />
                </div>
                <div className="relative z-10 w-12 h-12 border border-accent bg-accent/10 flex items-center justify-center">
                  <div className="w-3 h-3 bg-accent animate-pulse" />
                </div>
                <div className="relative z-10 w-10 h-10 border border-border bg-background rotate-45 flex items-center justify-center">
                  <div className="w-2 h-2 bg-muted-foreground" />
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between pt-6 mt-8 border-t border-border">
                <div className="flex items-center gap-3">
                  <Activity className="size-4 text-muted-foreground hover:text-foreground transition-colors cursor-pointer" />
                  <Database className="size-4 text-muted-foreground hover:text-foreground transition-colors cursor-pointer" />
                  <Layers className="size-4 text-muted-foreground hover:text-foreground transition-colors cursor-pointer" />
                </div>
                <div className="text-[10px] font-mono text-foreground bg-muted px-2 py-1 border border-border">
                  4 INTEGRATIONS
                </div>
              </div>

            </div>
          </motion.div>

        </motion.div>
      </section>

      {/* Features Section - Bento Grid */}
      <section id="features" className="relative z-20 w-full bg-background border-t border-border mt-12 py-32 px-8">
        <div className="w-full max-w-7xl mx-auto">
          
          <div className="mb-16">
            <h2 className="text-4xl md:text-5xl font-medium tracking-tighter leading-[1.1] mb-6">
              Engineered for <span className="text-muted-foreground">scale and precision.</span>
            </h2>
            <p className="text-base text-muted-foreground leading-relaxed font-light max-w-2xl">
              We focus on software-led operations, giving you the absolute power to manipulate data, script custom logic, and automate processes securely.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            
            {/* Bento Item 1 - Large */}
            <div className="lg:col-span-2 bg-card border border-border flex flex-col justify-between group overflow-hidden">
               <div className="p-8 pb-0">
                  <div className="flex items-center gap-3 mb-4">
                     <div className="w-8 h-8 border border-border flex items-center justify-center bg-background"><LayoutGrid className="size-4" /></div>
                     <h3 className="text-xl font-medium tracking-tight">AI & LLM Ecosystem</h3>
                  </div>
                  <p className="text-muted-foreground font-light leading-relaxed max-w-md">
                     Natively integrate state-of-the-art LLMs right into your workflows. Route requests, manage contexts, and build autonomous agents seamlessly.
                  </p>
               </div>
               <div className="w-full h-56 mt-8 bg-background border-t border-border p-6 flex items-center justify-center gap-2 sm:gap-4 overflow-hidden relative">
                  <div className="absolute inset-0 bg-dotted opacity-30" />
                  
                  <div className="relative z-10 flex flex-col items-center gap-2 bg-background p-3 border border-border shadow-sm">
                     <div className="w-12 h-12 border border-border bg-card flex items-center justify-center"><Activity className="size-5 text-muted-foreground"/></div>
                     <span className="text-[10px] font-mono uppercase text-muted-foreground">Trigger</span>
                  </div>
                  
                  <div className="relative z-10 w-8 sm:w-16 h-px bg-border flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-border" />
                  </div>
                  
                  <div className="relative z-10 flex flex-col items-center gap-2 bg-accent/5 p-3 border border-accent/20 shadow-sm">
                     <div className="w-16 h-16 border border-accent bg-background flex items-center justify-center text-accent shadow-[0_0_15px_rgba(242,103,36,0.2)]"><LayoutGrid className="size-6"/></div>
                     <span className="text-[10px] font-mono uppercase text-accent font-bold">AI Agent</span>
                  </div>
                  
                  <div className="relative z-10 w-8 sm:w-16 h-px bg-border flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-border" />
                  </div>
                  
                  <div className="relative z-10 flex flex-col items-center gap-2 bg-background p-3 border border-border shadow-sm">
                     <div className="w-12 h-12 border border-border bg-card flex items-center justify-center"><Database className="size-5 text-muted-foreground"/></div>
                     <span className="text-[10px] font-mono uppercase text-muted-foreground">Output</span>
                  </div>
               </div>
            </div>

            {/* Bento Item 2 - Small */}
            <div className="bg-card border border-border flex flex-col justify-between group overflow-hidden">
               <div className="p-8 pb-0">
                  <div className="flex items-center gap-3 mb-4">
                     <div className="w-8 h-8 border border-border flex items-center justify-center bg-background"><Code2 className="size-4" /></div>
                     <h3 className="text-xl font-medium tracking-tight">Code Node</h3>
                  </div>
                  <p className="text-muted-foreground font-light leading-relaxed">
                     Drop into raw JavaScript or TypeScript for full programmatic control.
                  </p>
               </div>
               <div className="w-full h-56 mt-8 bg-background border-t border-border p-6 overflow-hidden relative">
                <div className="absolute top-0 left-0 w-full h-8 bg-muted border-b border-border flex items-center px-4 gap-2">
                  <div className="w-2 h-2 rounded-full bg-border" />
                  <div className="w-2 h-2 rounded-full bg-border" />
                  <div className="w-2 h-2 rounded-full bg-border" />
                  <span className="ml-2 text-[10px] font-mono text-muted-foreground">transform.js</span>
                </div>
                <pre className="text-[10px] font-mono text-muted-foreground leading-loose mt-8">
                  <span className="text-accent">function</span> transform() {'{\n'}
                  {'  '}return items.map(i =&gt; {'{\n'}
                  {'    '}i.json.done = <span className="text-foreground">true</span>;\n
                  {'    '}return i;\n
                  {'  '});\n
                  {'}'}
                </pre>
               </div>
            </div>

            {/* Bento Item 3 - Small */}
            <div className="bg-card border border-border flex flex-col justify-between group overflow-hidden">
               <div className="p-8 pb-0">
                  <div className="flex items-center gap-3 mb-4">
                     <div className="w-8 h-8 border border-border flex items-center justify-center bg-background"><Shield className="size-4" /></div>
                     <h3 className="text-xl font-medium tracking-tight">Air-Gapped Security</h3>
                  </div>
                  <p className="text-muted-foreground font-light leading-relaxed">
                     Run the platform on your own infrastructure with total compliance.
                  </p>
               </div>
               <div className="w-full h-56 mt-8 bg-background border-t border-border p-6 flex flex-col items-center justify-center gap-4 relative">
                 <div className="absolute inset-0 bg-blueprint opacity-50" />
                 <div className="relative z-10 w-full flex justify-between items-center text-[10px] font-mono text-muted-foreground bg-card px-2 py-1 border border-border">
                   <span>VPC BOUNDARY</span>
                   <span className="text-foreground">SECURE</span>
                 </div>
                 <div className="relative z-10 w-full h-12 border border-border bg-card mt-2 flex items-center justify-center">
                   <Lock className="size-4 text-muted-foreground" />
                 </div>
               </div>
            </div>

            {/* Bento Item 4 - Large */}
            <div className="lg:col-span-2 bg-card border border-border flex flex-col md:flex-row justify-between group overflow-hidden">
               <div className="p-8 md:w-[40%] flex flex-col justify-center">
                  <div className="flex items-center gap-3 mb-4">
                     <div className="w-8 h-8 border border-border flex items-center justify-center bg-background"><Layers className="size-4" /></div>
                     <h3 className="text-xl font-medium tracking-tight">800+ Native Integrations</h3>
                  </div>
                  <p className="text-muted-foreground font-light leading-relaxed">
                     Connect to nearly any API instantly. Don&apos;t see your app? Use the HTTP Request node to connect to anything with an endpoint.
                  </p>
               </div>
               <div className="md:w-[60%] h-48 md:h-full min-h-[224px] bg-background border-t md:border-t-0 md:border-l border-border p-6 grid grid-cols-5 gap-2">
                  {[...Array(15)].map((_, i) => (
                    <div key={i} className={`w-full h-full border border-border flex items-center justify-center ${i === 7 || i === 12 ? 'bg-accent/10 border-accent' : 'bg-card'}`}>
                       <div className={`w-1.5 h-1.5 ${i === 7 || i === 12 ? 'bg-accent animate-pulse' : 'bg-muted-foreground/30'}`} />
                    </div>
                  ))}
               </div>
            </div>

          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative z-10 w-full py-40 flex items-center justify-center px-8 text-center overflow-hidden border-t border-border">
        <div className="absolute inset-0 z-0 bg-dotted opacity-60 pointer-events-none" />
        
        {/* Subtle bottom gradient */}
        <div className="absolute bottom-[-20%] left-1/2 -translate-x-1/2 w-[80%] h-[400px] bg-accent rounded-[100%] mix-blend-multiply dark:mix-blend-screen filter blur-[150px] opacity-20 pointer-events-none" />

        <div className="relative z-10 max-w-3xl mx-auto">
          <h2 className="text-5xl md:text-7xl font-medium tracking-tighter mb-8 text-foreground leading-[0.95]">
            Ready to bring order <br /> to your workflows?
          </h2>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-12">
            <Link href="/signup">
              <Button className="h-14 rounded-none px-10 text-sm font-medium bg-foreground text-background shadow-2xl hover:bg-foreground/90 transition-all uppercase tracking-widest">
                Start Building Now
              </Button>
            </Link>
            <Link href="https://github.com/akashwarrior/n8n">
              <Button variant="outline" className="h-14 rounded-none px-10 text-sm font-medium bg-background border-border hover:bg-muted transition-all uppercase tracking-widest">
                View Repository
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="w-full border-t border-border bg-card/30 py-12 px-8 flex-shrink-0">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <WorkflowIcon className="size-5 text-foreground" />
            <span className="text-sm font-bold tracking-tight uppercase">n8n</span>
          </div>
          <div className="flex items-center gap-8 text-[10px] font-mono tracking-widest text-muted-foreground uppercase">
            <Link href="https://github.com/akashwarrior/n8n" className="hover:text-foreground transition-colors">Documentation</Link>
            <Link href="https://github.com/akashwarrior/n8n" className="hover:text-foreground transition-colors">GitHub</Link>
          </div>
        </div>
      </footer>

    </main>
  );
}
