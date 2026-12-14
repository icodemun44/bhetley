import { cloneElement, isValidElement, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./lib/cn.js";

const DEFAULT_ICON_STROKE_WIDTH = 1.75;

function withDefaultStrokeWidth(icon: ReactNode): ReactNode {
  if (!isValidElement<{ strokeWidth?: number | string }>(icon)) return icon;
  if (icon.props.strokeWidth !== undefined) return icon;
  return cloneElement(icon, { strokeWidth: DEFAULT_ICON_STROKE_WIDTH });
}

const iconButtonVariants = cva(
  "inline-flex items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary/90",
        secondary: "bg-secondary text-secondary-foreground hover:bg-muted",
        ghost: "text-muted-foreground hover:bg-muted hover:text-foreground",
        danger: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
      },
      size: {
        sm: "size-8",
        md: "size-11",
        lg: "size-14",
      },
      isActive: {
        true: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        false: "",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
      isActive: false,
    },
  },
);

export interface IconButtonProps
  extends
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">,
    VariantProps<typeof iconButtonVariants> {
  icon: ReactNode;
  label: string;
  caption?: string;
}

export function IconButton({
  icon,
  label,
  caption,
  variant,
  size,
  isActive,
  disabled,
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  const button = (
    <button
      type={type}
      className={cn(iconButtonVariants({ variant, size, isActive }), className)}
      disabled={disabled}
      aria-label={label}
      {...rest}
    >
      <span aria-hidden="true">{withDefaultStrokeWidth(icon)}</span>
    </button>
  );

  if (caption === undefined) return button;

  return (
    <span className="inline-flex flex-col items-center gap-1.5">
      {button}
      <span className="text-xs font-medium text-muted-foreground">{caption}</span>
    </span>
  );
}
