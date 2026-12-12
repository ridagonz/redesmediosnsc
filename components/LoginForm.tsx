"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const sb = supabaseBrowser();

  async function withPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!sb) return;
    setBusy(true);
    const { error } = await sb.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setMsg("Correo o contraseña incorrectos.");
    else router.replace("/");
  }

  async function withLink() {
    if (!sb || !email) return setMsg("Escribe tu correo.");
    setBusy(true);
    const { error } = await sb.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback`, shouldCreateUser: true },
    });
    setBusy(false);
    setMsg(error ? "No se pudo enviar el enlace: " + error.message : "Te enviamos un enlace de acceso a tu correo.");
  }

  return (
    <form onSubmit={withPassword} style={{ display: "grid", gap: 10 }}>
      <input className="input" type="email" placeholder="correo@empresa.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input className="input" type="password" placeholder="Contraseña (si tienes)" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="btn primary" disabled={busy || !password} type="submit" style={{ justifyContent: "center" }}>Entrar</button>
      <button className="btn" disabled={busy} type="button" onClick={withLink} style={{ justifyContent: "center" }}>Enviarme un enlace de acceso</button>
      {msg && <div className="small muted">{msg}</div>}
    </form>
  );
}
