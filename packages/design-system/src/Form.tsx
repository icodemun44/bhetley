import type { FormHTMLAttributes, ReactNode } from "react";

export interface FormProps extends FormHTMLAttributes<HTMLFormElement> {
  children: ReactNode;
}

export function Form({ className, children, ...rest }: FormProps) {
  return (
    <form className={["ds-form", className].filter(Boolean).join(" ")} {...rest}>
      {children}
    </form>
  );
}
