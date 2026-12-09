"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { GLOD_EASE } from "@/components/motion/primitives";
import { Button } from "@/components/ui/button";
import { BarberPoleSpinner } from "@/components/ui/glod-loader";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Campo limpio de alta precisión: sin íconos decorativos, foco nítido y error animado. */
export function Field({ id, label, aside, hint, error, trailing, className, ...props }: ComponentProps<typeof Input> & {
  id: string;
  label: string;
  aside?: ReactNode;
  hint?: ReactNode;
  error?: string;
  /** Acción dentro del campo, a la derecha (p. ej. mostrar la contraseña). */
  trailing?: ReactNode;
}) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id} className="text-label-lg font-medium text-text-main">{label}</Label>
        {aside}
      </div>
      <div className="relative">
        <Input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "h-12 rounded-xl border-border-subtle bg-white px-3.5 text-body-md text-text-main shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[border-color,box-shadow] duration-150 hover:border-[#b4c3e0] focus:border-primary focus:ring-[3px] focus:ring-primary/14",
            error && "border-danger focus:border-danger focus:ring-danger/15",
            trailing ? "pr-12" : null,
            className,
          )}
          {...props}
        />
        {trailing ? <div className="absolute inset-y-0 right-0 flex items-center">{trailing}</div> : null}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {error ? (
          <motion.p
            key="error"
            id={`${id}-error`}
            initial={{ opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }}
            transition={{ duration: 0.16, ease: GLOD_EASE }}
            className="text-label-sm font-medium text-danger"
          >
            {error}
          </motion.p>
        ) : hint ? (
          <div key="hint" id={`${id}-hint`} className="text-label-sm text-text-muted">{hint}</div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export function PasswordField(props: Omit<ComponentProps<typeof Field>, "type" | "trailing">) {
  const [visible, setVisible] = useState(false);
  return (
    <Field
      {...props}
      type={visible ? "text" : "password"}
      trailing={(
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          aria-controls={props.id}
          className="flex size-12 items-center justify-center rounded-xl text-text-muted transition-colors hover:text-text-main"
        >
          {visible ? <EyeOff className="size-[18px]" strokeWidth={1.75} /> : <Eye className="size-[18px]" strokeWidth={1.75} />}
        </button>
      )}
    />
  );
}

export function SubmitButton({ children, className }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      size="touch-lg"
      className={cn(
        "w-full gap-2.5 transition-[background-color,transform,box-shadow] duration-150 active:scale-[0.99]",
        className,
      )}
      disabled={pending}
    >
      {pending ? <BarberPoleSpinner size="xs" tone="on-primary" /> : null}
      <span>{children}</span>
    </Button>
  );
}

export function FormMessage({ error, ok }: { error?: string; ok?: string }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {error ? (
        <motion.p
          key={`err-${error}`}
          role="alert"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: GLOD_EASE }}
          className="rounded-xl border border-danger/20 bg-danger-bg px-4 py-3 text-label-lg text-on-danger-bg"
        >
          {error}
        </motion.p>
      ) : ok ? (
        <motion.p
          key={`ok-${ok}`}
          role="status"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: GLOD_EASE }}
          className="rounded-xl border border-success/20 bg-success-bg px-4 py-3 text-label-lg text-on-success-bg"
        >
          {ok}
        </motion.p>
      ) : null}
    </AnimatePresence>
  );
}
