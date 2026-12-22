"use client";
import { removeDemo } from "@/app/admin/actions";
import { ConfirmButton, useAct } from "./ui";
export function DemoBanner({ count, admin }: { count: number; admin: boolean }) {
  const { act, busy } = useAct();
  return <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-l-8 border-ambar bg-white p-4"><p><strong>Hay {count} noticias de demostración.</strong> Están marcadas en el sitio y Google no las indexa. Elimínalas antes del lanzamiento.</p>
    {admin && <ConfirmButton busy={busy} label="Eliminar demostración" title="¿Eliminar el contenido de demostración?" text="Se borran las noticias de ejemplo con sus imágenes y videos. Tus noticias reales no cambian. No se puede deshacer." onConfirm={() => act(removeDemo, "Contenido de demostración eliminado")} />}</div>;
}
