import { useId, useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { Field } from "@/components/Field";

export interface PasswordFieldProps {
  label?: string;
  hint?: string;
  error?: string;
  autoComplete?: string;
  registration: UseFormRegisterReturn;
}

export function PasswordField({
  label = "Password",
  hint,
  error,
  autoComplete = "current-password",
  registration,
}: PasswordFieldProps) {
  const [shown, setShown] = useState(false);
  const [announced, setAnnounced] = useState(false);
  const inputId = useId();

  function handleToggle() {
    setShown((prev) => !prev);
    setAnnounced(true);
  }

  return (
    <Field label={label} hint={hint} error={error} htmlFor={inputId}>
      {({ "aria-describedby": describedBy, "aria-invalid": ariaInvalid }) => (
        <div className="flex items-stretch gap-2">
          <input
            id={inputId}
            type={shown ? "text" : "password"}
            autoComplete={autoComplete}
            aria-describedby={describedBy}
            aria-invalid={ariaInvalid}
            className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm"
            {...registration}
          />
          <button
            type="button"
            aria-pressed={shown}
            aria-label={shown ? "Hide password" : "Show password"}
            onClick={handleToggle}
            className="focus-ring min-h-[44px] shrink-0 border-2 border-ink bg-paper-deep px-3 font-mono text-xs font-semibold uppercase tracking-wider hover:bg-mustard"
          >
            {shown ? "Hide" : "Show"}
          </button>
          <span className="sr-only" aria-live="polite">
            {announced ? (shown ? "Password shown" : "Password hidden") : ""}
          </span>
        </div>
      )}
    </Field>
  );
}
