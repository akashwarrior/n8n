import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

const QUESTIONS = [
  [
    "Do I have to write code?",
    "You can connect and configure steps visually. To reuse a value like an order count, reference the output of an earlier step in an expression.",
  ],
  [
    "What can start a workflow?",
    "Click Run in the editor, set an interval, daily, weekly, or cron schedule, or listen for a webhook from another app.",
  ],
  [
    "Which tools can I connect?",
    "Receive authenticated webhooks, call APIs with encrypted auth, branch with conditions and switches, transform data, loop over lists, run AI prompts, wait with delays, respond to webhooks, and send emails through Resend.",
  ],
  [
    "Will the demos send real emails?",
    "The interactive examples on this page use sample data. In the editor, steps that call external services require real encrypted credentials before they can run.",
  ],
  [
    "Can I start with a description?",
    "Yes. With a Gemini API key configured on the server, you can describe your workflow in a sentence and edit the generated draft on the canvas.",
  ],
  [
    "Can I run n8n on my own server?",
    "Yes. Run the Next.js app and Bun worker alongside PostgreSQL and Redis. The source and setup instructions are on GitHub.",
  ],
] as const

export function Questions() {
  return (
    <Accordion className="rounded-none border-none">
      {QUESTIONS.map(([question, answer]) => (
        <AccordionItem key={question} value={question} className="border-b">
          <AccordionTrigger className="items-center py-6 text-[clamp(1.05rem,1.6vw,1.4rem)] leading-snug tracking-[-0.02em] underline-offset-4 hover:no-underline hover:opacity-70 focus-visible:underline">
            {question}
          </AccordionTrigger>
          <AccordionContent className="px-0 pr-8 text-base leading-relaxed text-pretty text-muted-foreground">
            <p className="max-w-170 pb-6">{answer}</p>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
