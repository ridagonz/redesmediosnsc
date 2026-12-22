"use client";
import { useState, useTransition } from "react";
import { signIn } from "@/app/admin/actions";
import { Button, Field, Input } from "./ui";
export function LoginForm({ next }: { next: string }) {
  const [err, setErr] = useState(""), [busy, start] = useTransition();
  return (
    <form method="post" className="mt-5 flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setErr("");
      start(async () => { try { const r = await signIn(String(f.get("email")), String(f.get("password"))); if (r.ok) window.location.assign(next); else setErr(r.error); } catch { setErr("No hubo respuesta del servidor. Vuelve a intentarlo."); } }); }}>
      <Field label="Correo"><Input name="email" type="email" autoComplete="username" required /></Field>
      <Field label="Contraseña"><Input name="password" type="password" autoComplete="current-password" required /></Field>
      {err && <p role="alert" className="border-l-8 border-rojo pl-3 font-semibold text-rojo-texto">{err}</p>}
      <Button type="submit" kind="main" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</Button>
    </form>
  );
}
