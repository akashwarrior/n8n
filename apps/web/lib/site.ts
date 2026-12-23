export const site = {
  name: "n8n",
  tagline: "Automations that run themselves",
  description:
    "Build workflows on a visual canvas, connect triggers, HTTP calls, conditions and email, and inspect every run step by step.",
  repoUrl: "https://github.com/akashwarrior/n8n",
  url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
} as const
