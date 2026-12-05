"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { signIn, type FormState } from "../auth-actions";
import { Field, FormMessage, PasswordField, SubmitButton } from "./form-bits";

const CALLBACK_ERRORS: Record<string, string> = {
  oauth: "Cancelaste el inicio de sesión.",
  auth: "El enlace no es válido o ya venció. Ingresá con tu correo y contraseña.",
};
/** El último correo con el que se ingresó en este dispositivo (solo el correo, nunca la clave). */
const LAST_EMAIL = "glod:ultimo-correo";

/** El destino (?next=) se lee en el cliente para no reemplazar el formulario mientras la persona escribe. */
export function LoginForm() {
  const [state, action] = useActionState<FormState, FormData>(signIn, {});
  const [callbackError, setCallbackError] = useState<string | undefined>();
  const nextRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (nextRef.current) nextRef.current.value = sp.get("next") ?? "";
    const err = sp.get("error");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lectura única de la URL al montar
    if (err && CALLBACK_ERRORS[err]) setCallbackError(CALLBACK_ERRORS[err]);
    // Correo recordado: se completa y el foco va a la contraseña.
    const remembered = localStorage.getItem(LAST_EMAIL);
    if (emailRef.current && !emailRef.current.value && remembered) {
      emailRef.current.value = remembered;
      passwordRef.current?.focus();
    } else if (emailRef.current && !emailRef.current.value) {
      emailRef.current.focus();
    }
  }, []);
  return (
    <form
      action={action}
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        const email = new FormData(e.currentTarget).get("email");
        if (typeof email === "string" && email.includes("@")) localStorage.setItem(LAST_EMAIL, email.trim().toLowerCase());
      }}
    >
      <input ref={nextRef} type="hidden" name="next" defaultValue="" />
      <Field
        ref={emailRef}
        id="email"
        name="email"
        label="Correo electrónico"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="nombre@gmail.com"
        defaultValue={state.fields?.email}
        required
      />
      <PasswordField
        ref={passwordRef}
        id="password"
        name="password"
        label="Contraseña"
        autoComplete="current-password"
        required
        aside={<Link href="/recuperar-clave" className="-my-3 flex h-12 items-center text-label-lg text-primary hover:underline underline-offset-4">¿La olvidaste?</Link>}
      />
      <FormMessage error={state.error ?? callbackError} />
      <SubmitButton>Ingresar</SubmitButton>
      <p className="border-t border-border-subtle pt-3 text-center text-label-lg text-text-muted">
        ¿Tu barbería todavía no usa Glød? <Link href="/empezar" className="-my-3.5 inline-flex h-12 items-center px-1 font-semibold text-primary hover:underline underline-offset-4">Probalo gratis</Link>
      </p>
    </form>
  );
}
