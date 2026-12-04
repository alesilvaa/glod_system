"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Campo con etiqueta, ayuda y error debajo (el error reemplaza a la ayuda). */
export function Field({ id, label, aside, hint, error, trailing, className, ...props }: ComponentProps<typeof Input> & {
  id: string;
  label: string;
  aside?: ReactNode;
  hint?: ReactNode;
  error?: string;
  /** Botón dentro del campo, a la derecha (p. ej. mostrar la contraseña). */
  trailing?: ReactNode;
}) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id} className="text-label-lg">{label}</Label>
        {aside}
      </div>
      <div className="relative">
        <Input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy}
          className={cn("h-12 rounded-xl bg-surface-tint px-4 text-body-md", error && "border-danger", trailing ? "pr-12" : null, className)} {...props} />
        {trailing ? <div className="absolute inset-y-0 right-0 flex items-center">{trailing}</div> : null}
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-label-sm text-danger">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-label-sm text-text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function PasswordField(props: Omit<ComponentProps<typeof Field>, "type" | "trailing">) {
  const [visible, setVisible] = useState(false);
  return (
    <Field {...props} type={visible ? "text" : "password"}
      trailing={(
        <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          aria-controls={props.id} className="flex size-12 items-center justify-center rounded-xl text-text-muted hover:text-text-main">
          {visible ? <EyeOff className="size-5" strokeWidth={1.75} /> : <Eye className="size-5" strokeWidth={1.75} />}
        </button>
      )} />
  );
}

export function SubmitButton({ children, className }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="touch-lg" className={cn("w-full", className)} disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : null}
      {children}
    </Button>
  );
}

export function FormMessage({ error, ok }: { error?: string; ok?: string }) {
  if (error) return <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-label-lg text-on-danger-bg">{error}</p>;
  if (ok) return <p role="status" className="rounded-xl bg-success-bg px-4 py-3 text-label-lg text-on-success-bg">{ok}</p>;
  return null;
}
