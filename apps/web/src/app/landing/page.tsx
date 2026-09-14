"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import {
  Workflow,
  Sparkles,
  Server,
  Code2,
  Zap,
  BarChart3,
  Play,
  Timer,
  Webhook,
  Mail,
} from "lucide-react";
import { WorkflowIcon } from "@/components/ui/workflow-icon";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <Link
            href="/"
            className="text-sm font-medium hover:opacity-80 flex items-center gap-2"
          >
            <WorkflowIcon />
            n8n
          </Link>
          <div className="flex items-center gap-6 text-sm">
            <Link
              href="https://github.com/akashwarrior/n8n"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              Github
            </Link>
            <Link href="/login">
              <Button size="sm" className="h-7 rounded-md px-3 text-xs">
                App →
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6">
        <section className="py-16">
          <div className="max-w-xl">
            <div className="mb-3 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              public beta
            </div>
            <h1 className="mb-5 text-[44px] font-normal leading-[1.05] tracking-tight">
              connect your apps.
              <br />
              automate your work.
            </h1>
            <p className="mb-6 text-base leading-relaxed text-muted-foreground">
              workflow automation that connects all your tools. no code
              required, AI-powered, and completely self-hostable.
            </p>
            <Link href="/signup">
              <Button size="sm" className="h-9 rounded-md px-5 text-sm">
                get started
              </Button>
            </Link>
          </div>
        </section>

        <section className="pb-24">
          <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
            <div className="aspect-2/1 bg-linear-to-br from-muted/30 to-muted/60 p-12">
              <div className="flex h-full items-center justify-center">
                <Workflow className="h-12 w-12 text-muted-foreground/20" />
              </div>
            </div>
          </div>
        </section>

        <section className="pb-24">
          <div className="max-w-2xl space-y-4 text-base leading-relaxed text-muted-foreground">
            <p>
              teams waste countless hours on repetitive tasks—copying data
              between tools, sending notifications, updating spreadsheets.
              there's a better way.
            </p>
            <p>
              n8n connects your apps and automates workflows, so you can focus
              on what matters. like zapier, but self-hosted, open source, and
              with AI to build flows for you.
            </p>
          </div>
        </section>

        <section className="pb-24">
          <h2 className="mb-6 text-sm font-medium uppercase tracking-wider text-muted-foreground">
            Example workflows
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-border bg-card p-6">
              <h3 className="mb-2 text-base font-medium">
                Sync form submissions
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                new form → notify slack → save to database
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6">
              <h3 className="mb-2 text-base font-medium">Daily reports</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                schedule 9am → fetch analytics → email team
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6">
              <h3 className="mb-2 text-base font-medium">Welcome new users</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                signup event → create account → send welcome email
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6">
              <h3 className="mb-2 text-base font-medium">Real-time sync</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                webhook received → transform data → update systems
              </p>
            </div>
          </div>
        </section>

        <section className="pb-24">
          <h2 className="mb-6 text-sm font-medium uppercase tracking-wider text-muted-foreground">
            How it works
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg border border-border bg-card p-6">
              <Sparkles className="mb-3 h-5 w-5 text-primary" />
              <h3 className="mb-2 text-base font-medium">Build with AI</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Describe your workflow and AI builds it instantly
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6">
              <Workflow className="mb-3 h-5 w-5 text-primary" />
              <h3 className="mb-2 text-base font-medium">Visual Canvas</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Drag and drop to connect apps and define logic
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6">
              <Zap className="mb-3 h-5 w-5 text-primary" />
              <h3 className="mb-2 text-base font-medium">Trigger & Actions</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                When something happens, automatically do things
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6">
              <Server className="mb-3 h-5 w-5 text-primary" />
              <h3 className="mb-2 text-base font-medium">Self-Hosted</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Run on your servers, keep control of your data
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6">
              <BarChart3 className="mb-3 h-5 w-5 text-primary" />
              <h3 className="mb-2 text-base font-medium">Debug Easily</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                See exactly what happened in every workflow run
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6">
              <Code2 className="mb-3 h-5 w-5 text-primary" />
              <h3 className="mb-2 text-base font-medium">Open Source</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Free forever, modify and extend as you need
              </p>
            </div>
          </div>
        </section>

        <section className="pb-24">
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wider text-muted-foreground">
            Available now
          </h2>
          <p className="mb-6 text-base text-muted-foreground">
            Triggers, actions, and integrations ready to use
          </p>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-lg border border-border bg-card p-6 text-center">
              <Play className="mx-auto mb-2 h-6 w-6 text-primary" />
              <p className="text-sm font-medium">Manual Trigger</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Run on demand
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6 text-center">
              <Timer className="mx-auto mb-2 h-6 w-6 text-primary" />
              <p className="text-sm font-medium">Schedule</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Cron-based timing
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6 text-center">
              <Webhook className="mx-auto mb-2 h-6 w-6 text-primary" />
              <p className="text-sm font-medium">Webhook</p>
              <p className="mt-1 text-xs text-muted-foreground">
                HTTP endpoints
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6 text-center">
              <Mail className="mx-auto mb-2 h-6 w-6 text-primary" />
              <p className="text-sm font-medium">Email (Resend)</p>
              <p className="mt-1 text-xs text-muted-foreground">Send emails</p>
            </div>
          </div>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            more integrations coming soon
          </p>
        </section>

        <section className="pb-24">
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="p-10 text-center">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <Code2 className="h-6 w-6 text-primary" />
              </div>
              <h3 className="mb-3 text-2xl font-medium">Built in the open</h3>
              <p className="mx-auto mb-6 max-w-md text-sm leading-relaxed text-muted-foreground">
                n8n is 100% open source. Star us on GitHub, contribute to the
                project, or fork it to build your own version.
              </p>
              <Link href="https://github.com/akashwarrior/n8n">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 rounded-md text-sm"
                >
                  View on GitHub →
                </Button>
              </Link>
            </div>
          </div>
        </section>

        <section className="pb-24">
          <div className="overflow-hidden rounded-lg bg-primary text-primary-foreground">
            <div className="px-8 py-12 text-center">
              <h2 className="mb-3 text-2xl font-medium">
                Start automating today
              </h2>
              <p className="mb-6 text-sm opacity-90">
                Create your first workflow in minutes. Free and open source.
              </p>
              <Link href="/signup">
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-9 rounded-md px-6 text-sm"
                >
                  Get started
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </div>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-6 py-6">
          <div className="flex items-center justify-between text-xs">
            <div className="font-medium">n8n</div>
            <div className="text-muted-foreground">
              open source workflow automation
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
