"use client";
import { changePassword } from "@/app/admin/actions";
import { Button, Field, Input, Panel, useAct } from "./ui";
export function PasswordForm() {
  const { act, busy } = useAct();
  return <Panel title="Cambiar contraseña" className="max-w-md"><form method="post" className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); const el = e.currentTarget, f = new FormData(el); act(() => changePassword(String(f.get("a")), String(f.get("b"))), "Contraseña cambiada", () => el.reset()); }}><Field label="Contraseña actual"><Input name="a" type="password" autoComplete="current-password" required /></Field><Field label="Contraseña nueva" hint="Mínimo 10 caracteres."><Input name="b" type="password" autoComplete="new-password" minLength={10} required /></Field><Button type="submit" kind="main" disabled={busy}>Cambiar contraseña</Button></form></Panel>;
}
