import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { ApiError, authApi } from "@/lib/api";
import { useAuth } from "./AuthContext";
import { ClipboardShell } from "./ClipboardShell";
import { PasswordField } from "./PasswordField";

const loginSchema = z.object({
  email: z.string().trim().email("Enter your email address"),
  password: z.string().min(1, "Enter your password"),
});

type LoginValues = z.infer<typeof loginSchema>;

interface RedirectLocationState {
  from?: {
    pathname: string;
    search?: string;
    hash?: string;
  };
}

export function LoginPage() {
  const { login, sessionNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);

  const fromLocation = (location.state as RedirectLocationState | null)?.from;
  const redirectTarget = fromLocation
    ? `${fromLocation.pathname}${fromLocation.search ?? ""}${fromLocation.hash ?? ""}`
    : "/wall";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: "onBlur",
  });

  async function onSubmit(values: LoginValues) {
    setFormError(null);
    try {
      const token = await authApi.login(values);
      login(token.access_token);
      void navigate(redirectTarget, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setFormError("Name or password doesn't match");
          return;
        }
        setFormError(err.message);
        return;
      }
      setFormError("Box office unreachable. Check your connection and try again.");
    }
  }

  return (
    <ClipboardShell
      kicker="Box Office — Check ID"
      title="Back again?"
      subtitle="Step up to the window with your details."
      formError={formError}
      notice={sessionNotice}
      footer={
        <p className="font-mono text-xs">
          Not on the clipboard yet?{" "}
          <Link to="/register" className="focus-ring font-semibold underline">
            Get on the list
          </Link>
        </p>
      }
    >
      <form
        noValidate
        onSubmit={(event) => {
          void handleSubmit(onSubmit)(event);
        }}
        className="space-y-4"
      >
        <Field label="Email" error={errors.email?.message}>
          <input
            type="email"
            autoComplete="email"
            className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm"
            {...register("email")}
          />
        </Field>

        <PasswordField
          error={errors.password?.message}
          autoComplete="current-password"
          registration={register("password")}
        />

        <Button
          type="submit"
          variant="ink"
          loading={isSubmitting}
          loadingLabel="Checking ID…"
          className="w-full"
        >
          Log in
        </Button>
      </form>
    </ClipboardShell>
  );
}
