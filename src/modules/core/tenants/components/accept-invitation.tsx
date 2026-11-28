"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS, type MemberRole } from "../roles";
import { acceptInvitation } from "../team-actions";
import { PasswordField } from "./form-bits";

export function AcceptInvitation({ token, orgName, role, needsPassword }: { token: string; orgName: string; role: MemberRole; needsPassword: boolean }) {
  const [pending, start] = useTransition();
  const [password, setPassword] = useState("");
  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await acceptInvitation(token, needsPassword ? password : null);
        if (r && !r.ok) toast.error(r.error ?? "No pudimos aceptar la invitación.");
      });
    }}>
      <p className="text-body-lg">Te sumás a <strong>{orgName}</strong> como <strong>{ROLE_LABELS[role]}</strong>.</p>
      {needsPassword ? (
        <PasswordField id="new-password" name="password" label="Elegí tu contraseña (mínimo 8)" autoComplete="new-password"
          value={password} onChange={(e) => setPassword(e.target.value)} required />
      ) : null}
      <Button type="submit" size="touch-lg" disabled={pending || (needsPassword && password.length < 8)}>Unirme al equipo</Button>
    </form>
  );
}
