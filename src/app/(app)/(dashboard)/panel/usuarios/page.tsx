import { redirect } from "next/navigation";

// Usuarios y permisos viven ahora en Equipo → "Accesos y permisos".
export default function Page() {
  redirect("/panel/equipo?vista=accesos");
}
