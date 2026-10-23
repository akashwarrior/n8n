import type { WorkflowNodeData } from "@/lib/workflow"

function action(
  provider: WorkflowNodeData["provider"],
  actionId: string,
  label: string,
  config: Record<string, unknown>,
  output: string
) {
  const settings: Record<string, unknown> = { actionId, ...config }
  return { provider, actionId, label, config: settings, output }
}
const morning = action(
  "trigger",
  "schedule",
  "Every morning",
  { mode: "daily", hours: "9", minutes: "0", seconds: "0", timezone: "UTC" },
  "09:00 UTC"
)
const hook = (label: string, output: string) =>
  action("trigger", "webhook", label, { method: "POST" }, output)
const request = (label: string, path: string, output: string) =>
  action(
    "system",
    "http-request",
    label,
    { method: "GET", url: "https://api.example.com/" + path },
    output
  )
const condition = (
  label: string,
  left: string,
  operator: "greater_than" | "less_than" | "equals",
  right: string
) =>
  action(
    "system",
    "condition",
    label,
    { match: "all", rules: [{ left, operator, right }] },
    "true"
  )
const send = (label: string, to: string, output: string) =>
  action(
    "resend",
    "send-email",
    label,
    { to: to + "@example.com", credentialId: "sample" },
    output
  )

export const examples = [
  {
    name: "Welcome email",
    description:
      "Look up each new customer’s name and send a personal welcome.",
    actions: [
      hook("New signup", "user.id = 2014"),
      request("Find customer", "users/2014", 'name = "Ada"'),
      send("Send welcome", "ada", "Welcome, Ada!"),
    ],
  },
  {
    name: "Daily order digest",
    description: "Get a morning summary only when new orders come in.",
    actions: [
      morning,
      request("Fetch orders", "orders", "count = 12"),
      condition("New orders?", "12", "greater_than", "0"),
      send("Send digest", "team", "12 new orders"),
    ],
  },
  {
    name: "Inventory alert",
    description: "Notify your buyer when fewer than ten units remain.",
    actions: [
      hook("Stock update", "stock = 4"),
      condition("Running low?", "4", "less_than", "10"),
      send("Notify buyer", "buyer", "4 units left"),
    ],
  },
  {
    name: "Trial reminder",
    description: "Email customers the day before their trial ends.",
    actions: [
      hook("Trial update", "daysLeft = 1"),
      condition("Last day?", "1", "equals", "1"),
      send("Send reminder", "ada", "Your trial ends tomorrow"),
    ],
  },
  {
    name: "Rain forecast",
    description: "Get a morning email when it’s worth packing an umbrella.",
    actions: [
      morning,
      request("Get forecast", "forecast", "rainChance = 80"),
      condition("Rain likely?", "80", "greater_than", "50"),
      send("Send forecast", "ada", "Take an umbrella"),
    ],
  },
  {
    name: "Sales snapshot",
    description: "Start the day with yesterday’s sales total in your inbox.",
    actions: [
      morning,
      request("Get sales total", "sales", "total = 1240"),
      send("Send report", "sales", "$1,240 in sales"),
    ],
  },
]

export type Sample = (typeof examples)[number]
