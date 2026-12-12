import {
  cloneElement,
  isValidElement,
  useId,
  type ReactNode,
} from "react";

interface ControlAriaProps {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}

export interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  htmlFor?: string;
  className?: string;
  children: ReactNode | ((props: Required<Pick<ControlAriaProps, "id">> & ControlAriaProps) => ReactNode);
}

export function Field({
  label,
  error,
  hint,
  htmlFor,
  className = "",
  children,
}: FieldProps) {
  const generatedId = useId();
  const childElement = isValidElement<ControlAriaProps>(children) ? children : null;
  const controlId = htmlFor ?? childElement?.props.id ?? generatedId;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [errorId, hintId, childElement?.props["aria-describedby"]]
    .filter(Boolean)
    .join(" ") || undefined;

  let renderedChild: ReactNode;
  if (typeof children === "function") {
    renderedChild = children({
      id: controlId,
      "aria-describedby": describedBy,
      "aria-invalid": error ? true : undefined,
    });
  } else if (childElement) {
    renderedChild = cloneElement(childElement, {
      id: controlId,
      "aria-describedby": describedBy,
      "aria-invalid": error ? true : childElement.props["aria-invalid"],
    });
  } else {
    renderedChild = children;
  }

  return (
    <div className={`flex flex-col gap-1.5 ${className}`.trim()}>
      <label
        htmlFor={controlId}
        className="font-mono text-xs font-semibold uppercase tracking-wider"
      >
        {label}
      </label>
      {renderedChild}
      {hint ? (
        <p id={hintId} className="text-xs opacity-80">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="font-mono text-xs font-semibold text-vermilion-deep">
          {error}
        </p>
      ) : null}
    </div>
  );
}
