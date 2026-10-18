"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowUpRight, Eye, EyeOff } from "lucide-react"
import { signIn, signUp } from "@/lib/auth-client"
import { CrewArt } from "@/components/illustrations/scenes"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import { GoogleMark } from "./google-mark"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const COPY = {
  login: {
    title: (
      <>
        Hello <em>again.</em>
      </>
    ),
    submit: "Sign in",
    google: "Continue with Google",
    switchText: "New to n8n?",
    switchLabel: "Create an account",
    switchHref: "/signup",
  },
  signup: {
    title: (
      <>
        Join the <em>crew.</em>
      </>
    ),
    submit: "Create account",
    google: "Sign up with Google",
    switchText: "Already have an account?",
    switchLabel: "Sign in",
    switchHref: "/login",
  },
} as const

type Errors = Partial<Record<"name" | "email" | "password" | "form", string>>

// Only same-site paths are valid redirect targets.
function safeNext(next?: string) {
  if (
    !next?.startsWith("/") ||
    next.startsWith("//") ||
    /[\\\t\n\r]/.test(next)
  ) {
    return "/"
  }
  return next
}

type AuthFormProps = {
  mode: keyof typeof COPY
  googleEnabled: boolean
  next?: string
}

export function AuthForm({ mode, googleEnabled, next }: AuthFormProps) {
  const copy = COPY[mode]
  const destination = safeNext(next)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [pending, setPending] = useState<"email" | "google" | null>(null)

  const validate = (): Errors => {
    const next: Errors = {}
    if (mode === "signup" && name.trim().length < 2) {
      next.name = "Enter your name"
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      next.email = "Enter a valid email address"
    }
    if (password.length < 8) {
      next.password = "Use at least 8 characters"
    }
    return next
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const problems = validate()
    setErrors(problems)
    const invalid = Object.keys(problems)[0]
    if (invalid) {
      event.currentTarget
        .querySelector<HTMLInputElement>("#" + invalid)
        ?.focus()
      return
    }

    setPending("email")
    const credentials = { email: email.trim(), password }
    const { error } =
      mode === "signup"
        ? await signUp.email({ ...credentials, name: name.trim() })
        : await signIn.email(credentials)

    if (error) {
      setPending(null)
      setErrors({
        form:
          error.message ||
          (mode === "signup"
            ? "Could not create the account"
            : "Could not sign in"),
      })
      return
    }

    // Start a fresh client cache when the signed-in account changes.
    window.location.replace(destination)
  }

  const handleGoogle = async () => {
    setPending("google")
    const { error } = await signIn.social({
      provider: "google",
      callbackURL: destination,
    })
    if (error) {
      setPending(null)
      setErrors({ form: error.message || "Google sign-in failed" })
    }
  }

  const switchHref =
    destination === "/"
      ? copy.switchHref
      : `${copy.switchHref}?next=${encodeURIComponent(destination)}`

  const field = (
    id: "name" | "email" | "password",
    label: string,
    input: React.ReactNode
  ) => (
    <Field data-invalid={Boolean(errors[id])}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {input}
      <FieldError id={`${id}-error`}>{errors[id]}</FieldError>
    </Field>
  )
  const clear = (id: keyof Errors) =>
    setErrors({ ...errors, [id]: undefined, form: undefined })

  return (
    <form
      method="post"
      onSubmit={handleSubmit}
      noValidate
      aria-busy={pending !== null}
    >
      <CrewArt className="mx-auto mb-5 w-41 sm:mb-6 sm:w-52" />
      <h1 className="mb-6 text-center text-[clamp(2.25rem,10.6vw,3rem)] leading-none tracking-[-0.062em] text-balance">
        {copy.title}
      </h1>
      <FieldGroup className="gap-4.5">
        {googleEnabled && (
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-12 bg-background text-base"
              disabled={pending !== null}
              onClick={handleGoogle}
            >
              {pending === "google" ? <Spinner /> : <GoogleMark />}
              {copy.google}
            </Button>
            <FieldSeparator className="*:data-[slot=field-separator-content]:bg-surface">
              or
            </FieldSeparator>
          </>
        )}
        {mode === "signup" &&
          field(
            "name",
            "Name",
            <Input
              id="name"
              name="name"
              autoComplete="name"
              maxLength={100}
              value={name}
              placeholder="Your name"
              required
              className="h-12 bg-background px-5 text-base"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "name-error" : undefined}
              onChange={(event) => {
                setName(event.target.value)
                clear("name")
              }}
            />
          )}
        {field(
          "email",
          "Email",
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            required
            className="h-12 bg-background px-5 text-base"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            onChange={(event) => {
              setEmail(event.target.value)
              clear("email")
            }}
          />
        )}
        {field(
          "password",
          "Password",
          <InputGroup className="h-12 bg-background">
            <InputGroupInput
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              placeholder={
                mode === "signup"
                  ? "At least 8 characters"
                  : "Enter your password"
              }
              autoComplete={
                mode === "signup" ? "new-password" : "current-password"
              }
              value={password}
              required
              className="px-5 text-base"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "password-error" : undefined}
              onChange={(event) => {
                setPassword(event.target.value)
                clear("password")
              }}
            />
            <InputGroupAddon align="inline-end" className="pr-3">
              <InputGroupButton
                size="icon-sm"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((shown) => !shown)}
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        )}
        {errors.form && <FieldError>{errors.form}</FieldError>}
        <Button
          type="submit"
          size="lg"
          variant="secondary"
          className="group/submit mt-1.5 h-12 text-base"
          disabled={pending !== null}
        >
          {copy.submit}
          {pending === "email" ? (
            <Spinner data-icon="inline-end" />
          ) : (
            <ArrowUpRight
              data-icon="inline-end"
              className="transition-transform group-hover/submit:translate-x-0.5 group-hover/submit:-translate-y-0.5"
            />
          )}
        </Button>
      </FieldGroup>
      <p className="mt-6 text-center text-muted-foreground">
        {copy.switchText}{" "}
        <Link
          href={switchHref}
          className="font-medium text-foreground underline underline-offset-4 hover:decoration-2"
        >
          {copy.switchLabel}
        </Link>
      </p>
    </form>
  )
}
