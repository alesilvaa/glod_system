"use client";

import { useState, type ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function Field({ id, label, aside, className, ...props }: ComponentProps<typeof Input> & {
  id: string;
  label: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id} className="text-label-lg">{label}</Label>
        {aside}
      </div>
      <Input id={id} className={cn("h-12 rounded-xl bg-surface-tint px-4 text-body-md", className)} {...props} />
    </div>
  );
}

export function PasswordField(props: Omit<ComponentProps<typeof Field>, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Field {...props} type={visible ? "text" : "password"} className="pr-12" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        className="absolute right-1 bottom-0 flex size-12 items-center justify-center text-text-muted"
      >
        {visible ? <EyeOff className="size-5" strokeWidth={1.75} /> : <Eye className="size-5" strokeWidth={1.75} />}
      </button>
    </div>
  );
}

export function SubmitButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="touch-lg" className="w-full" disabled={pending}>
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
