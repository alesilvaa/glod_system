"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { requestPasswordReset, updatePassword, type FormState } from "../auth-actions";
import { Field, FormMessage, PasswordField, SubmitButton } from "./form-bits";

export function RequestResetForm() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, {});
  const [linkError, setLinkError] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lectura única de la URL al montar
    setLinkError(new URLSearchParams(window.location.search).get("error") === "enlace");
  }, []);
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {linkError && !state.ok && !state.error ? (
        <FormMessage error="El enlace no es válido o ya venció. Pedí uno nuevo." />
      ) : null}
      <Field id="email" name="email" label="Correo electrónico" type="email" autoComplete="email" inputMode="email" placeholder="nombre@gmail.com" required />
      <FormMessage error={state.error} ok={state.ok} />
      <SubmitButton>Enviar enlace</SubmitButton>
      <Link href="/ingresar" className="flex h-12 items-center justify-center text-label-lg font-medium text-primary hover:underline underline-offset-4">
        Volver a ingresar
      </Link>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(updatePassword, {});
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <PasswordField id="password" name="password" label="Contraseña nueva" autoComplete="new-password" required />
      <PasswordField id="confirm" name="confirm" label="Repetila" autoComplete="new-password" required />
      <FormMessage error={state.error} />
      <SubmitButton>Guardar y entrar</SubmitButton>
    </form>
  );
}
