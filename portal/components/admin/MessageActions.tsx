"use client";
import { setSubmission } from "@/app/admin/actions";
import { Button, ConfirmButton, useAct } from "./ui";
export function MessageActions({ id, status }: { id: string; status: "nuevo" | "atendido" }) {
  const { act, busy } = useAct(), done = status === "atendido";
  return <span className="flex gap-2"><Button small disabled={busy} onClick={() => act(() => setSubmission(id, done ? "nuevo" : "atendido"), done ? "Marcado como nuevo" : "Marcado como atendido")}>{done ? "Marcar como nuevo" : "Marcar como atendido"}</Button><ConfirmButton busy={busy} label="Eliminar" title="¿Eliminar este mensaje?" text="Se borran también los datos de contacto. No se puede deshacer." onConfirm={() => act(() => setSubmission(id, "borrar"), "Mensaje eliminado")} /></span>;
}
