"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { signUp, signIn } from "@/lib/auth-client";
import { toast } from "sonner";
import { useState } from "react";
import { IconEye, IconEyeOff } from "@tabler/icons-react";

type Errors = {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

export default function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [isLoading, setIsLoading] = useState(false);

  const validate = () => {
    if (name.length < 3) {
      setErrors({ ...errors, name: "Name must be at least 3 characters" });
      return false;
    }
    if (!email.includes("@") || !email.includes(".")) {
      setErrors({ ...errors, email: "Invalid email address" });
      return false;
    }
    if (password.length < 8) {
      setErrors({
        ...errors,
        password: "Password must be at least 8 characters",
      });
      return false;
    }
    if (password !== confirmPassword) {
      setErrors({ ...errors, confirmPassword: "Passwords do not match" });
      return false;
    }
    setErrors({});
    return true;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validate()) return;

    await signUp.email(
      { name, email, password, callbackURL: "/" },
      {
        onRequest: () => setIsLoading(true),
        onSuccess: () => {
          setIsLoading(false);
          toast.success("Account created");
        },
        onError: ({ error }) => {
          setIsLoading(false);
          toast.error(error.message);
        },
      },
    );
  };

  const handleGoogleSignup = async () => {
    await signIn.social(
      { provider: "google", callbackURL: "/" },
      {
        onRequest: () => setIsLoading(true),
        onSuccess: () => {
          setIsLoading(false);
          toast.success("Signed up successfully");
        },
        onError: ({ error }) => {
          setIsLoading(false);
          toast.error(error.message);
        },
      },
    );
  };

  return (
    <div className="w-full">
      <div className="mb-10 space-y-4">
        <h1 className="text-4xl font-medium tracking-tighter text-foreground">Create an account</h1>
        <p className="text-sm text-muted-foreground font-light leading-relaxed">
          Get started with n8n in seconds
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-3">
          <Label htmlFor="name" className="text-[10px] font-mono tracking-widest uppercase text-muted-foreground">
            Name
          </Label>
          <Input
            id="name"
            type="text"
            placeholder="John Doe"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="h-12 rounded-none border-border bg-card focus-visible:ring-1 focus-visible:ring-accent font-mono text-sm shadow-none"
          />
          {errors.name && (
            <p className="text-xs text-destructive">{errors.name}</p>
          )}
        </div>

        <div className="space-y-3">
          <Label htmlFor="email" className="text-[10px] font-mono tracking-widest uppercase text-muted-foreground">
            Email
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="h-12 rounded-none border-border bg-card focus-visible:ring-1 focus-visible:ring-accent font-mono text-sm shadow-none"
          />
          {errors.email && (
            <p className="text-xs text-destructive">{errors.email}</p>
          )}
        </div>

        <div className="space-y-3">
          <Label htmlFor="password" className="text-[10px] font-mono tracking-widest uppercase text-muted-foreground">
            Password
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Min. 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="h-12 rounded-none border-border bg-card pr-12 focus-visible:ring-1 focus-visible:ring-accent font-mono text-sm shadow-none"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="absolute right-0 top-0 h-12 w-12 px-0 hover:bg-transparent rounded-none"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? (
                <IconEyeOff className="h-4 w-4 text-muted-foreground" />
              ) : (
                <IconEye className="h-4 w-4 text-muted-foreground" />
              )}
            </Button>
          </div>
          {errors.password && (
            <p className="text-xs text-destructive">{errors.password}</p>
          )}
        </div>

        <div className="space-y-3">
          <Label htmlFor="confirm-password" className="text-[10px] font-mono tracking-widest uppercase text-muted-foreground">
            Confirm Password
          </Label>
          <div className="relative">
            <Input
              id="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="h-12 rounded-none border-border bg-card pr-12 focus-visible:ring-1 focus-visible:ring-accent font-mono text-sm shadow-none"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="absolute right-0 top-0 h-12 w-12 px-0 hover:bg-transparent rounded-none"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            >
              {showConfirmPassword ? (
                <IconEyeOff className="h-4 w-4 text-muted-foreground" />
              ) : (
                <IconEye className="h-4 w-4 text-muted-foreground" />
              )}
            </Button>
          </div>
          {errors.confirmPassword && (
            <p className="text-xs text-destructive">{errors.confirmPassword}</p>
          )}
        </div>

        <Button type="submit" disabled={isLoading} className="h-14 w-full rounded-none bg-foreground text-background hover:bg-foreground/90 uppercase tracking-widest text-xs font-medium shadow-xl">
          {isLoading ? "Creating account..." : "Create account"}
        </Button>

        <div className="relative my-8">
          <Separator className="bg-border" />
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-background px-4 text-[10px] font-mono tracking-widest uppercase text-muted-foreground">
            Or
          </span>
        </div>

        <Button
          variant="outline"
          type="button"
          onClick={handleGoogleSignup}
          disabled={isLoading}
          className="h-14 w-full rounded-none border-border bg-card hover:bg-muted uppercase tracking-widest text-xs font-medium shadow-none"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            className="mr-3 h-4 w-4"
          >
            <path
              d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
              fill="currentColor"
            />
          </svg>
          Google Auth
        </Button>

        <p className="text-center text-[11px] font-mono tracking-wide text-muted-foreground mt-8 uppercase">
          Already have an account?{" "}
          <Link href="/login" className="text-foreground hover:text-accent transition-colors underline underline-offset-4">
            Sign In
          </Link>
        </p>
      </form>
    </div>
  );
}
