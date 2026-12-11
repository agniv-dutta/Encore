import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { useAuth } from "./AuthContext";
import { AuthRequestError, loginUser, registerUser } from "./authApi";
import { ClipboardShell } from "./ClipboardShell";
import { PasswordField } from "./PasswordField";

const registerSchema = z.object({
  full_name: z.string().trim().min(1, "Put a name on the list"),
  email: z.string().trim().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be 72 characters or fewer"),
});

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: "onBlur",
  });

  async function onSubmit(values: RegisterValues) {
    setFormError(null);
    try {
      await registerUser(values);
      const token = await loginUser({ email: values.email, password: values.password });
      login(token.access_token);
      void navigate("/wall", { replace: true });
    } catch (err) {
      if (err instanceof AuthRequestError) {
        if (err.status === 409) {
          setError("email", { message: "That email's already on the list" });
          return;
        }
        if (err.status === 422 && err.fieldErrors) {
          let mapped = false;
          for (const [key, msg] of Object.entries(err.fieldErrors)) {
            if (key === "full_name" || key === "name") {
              setError("full_name", { message: msg });
              mapped = true;
            } else if (key === "email") {
              setError("email", { message: msg });
              mapped = true;
            } else if (key === "password") {
              setError("password", { message: msg });
              mapped = true;
            }
          }
          if (mapped) {
            return;
          }
        }
        setFormError(err.message);
        return;
      }
      setFormError("Box office unreachable. Check your connection and try again.");
    }
  }

  return (
    <ClipboardShell
      kicker="Guest List — New Patron"
      title="Get on the list"
      subtitle="Leave your name for the door."
      formError={formError}
      footer={
        <p className="font-mono text-xs">
          Already on the clipboard?{" "}
          <Link to="/login" className="focus-ring font-semibold underline">
            Back again? Log in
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
        <Field label="Name" error={errors.full_name?.message}>
          <input
            type="text"
            autoComplete="name"
            className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm"
            {...register("full_name")}
          />
        </Field>

        <Field label="Email" error={errors.email?.message}>
          <input
            type="email"
            autoComplete="email"
            className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm"
            {...register("email")}
          />
        </Field>

        <PasswordField
          hint="Minimum 8 characters"
          error={errors.password?.message}
          autoComplete="new-password"
          registration={register("password")}
        />

        <Button
          type="submit"
          variant="vermilion"
          loading={isSubmitting}
          loadingLabel="Writing your name…"
          className="w-full"
        >
          Get on the list
        </Button>
      </form>
    </ClipboardShell>
  );
}
