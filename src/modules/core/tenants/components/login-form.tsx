"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { signIn, type FormState } from "../auth-actions";
import { Field, FormMessage, PasswordField, SubmitButton } from "./form-bits";

/** El destino (?next=) se lee en el cliente para no reemplazar el formulario mientras la persona escribe. */
export function LoginForm() {
  const [state, action] = useActionState<FormState, FormData>(signIn, {});
  const nextRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (nextRef.current) nextRef.current.value = new URLSearchParams(window.location.search).get("next") ?? "";
  }, []);
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input ref={nextRef} type="hidden" name="next" defaultValue="" />
      <Field id="email" name="email" label="Correo electrónico" type="email" autoComplete="email" inputMode="email"
        placeholder="vos@tubarberia.com.py" defaultValue={state.fields?.email} required />
      <PasswordField id="password" name="password" label="Contraseña" autoComplete="current-password" required
        aside={<Link href="/recuperar-clave" className="text-label-sm text-primary">Recuperar clave</Link>} />
      <FormMessage error={state.error} />
      <SubmitButton>Ingresar</SubmitButton>
      <div className="flex items-center justify-between border-t border-border-subtle pt-5 text-label-lg">
        <span className="text-text-muted">¿Local nuevo?</span>
        <Link href="/empezar" className="text-primary">Crear cuenta gratis</Link>
      </div>
    </form>
  );
}
