"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    const isPasswordField = type === "password";
    const [showPassword, setShowPassword] = React.useState(false);

    return (
      <div className="relative">
        <input
          ref={ref}
          type={isPasswordField && showPassword ? "text" : type}
          data-slot="input"
          className={cn(
            "file:text-foreground placeholder:text-slate-400 selection:bg-primary selection:text-primary-foreground border-slate-200 flex h-12 w-full min-w-0 rounded-xl border bg-white px-4 py-2 text-base text-slate-900 shadow-sm transition-[color,box-shadow,border-color] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
            "hover:border-slate-300 focus-visible:border-slate-400 focus-visible:ring-4 focus-visible:ring-slate-200/70",
            "aria-invalid:border-destructive aria-invalid:ring-destructive/15",
            isPasswordField && "pr-12",
            className,
          )}
          {...props}
        />
        {isPasswordField && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-2 top-1/2 h-8 w-8 -translate-y-1/2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </Button>
        )}
      </div>
    );
  },
);

Input.displayName = "Input";

export { Input };
