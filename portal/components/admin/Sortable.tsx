"use client";
import { useId, type ReactNode } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";

function Row({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const s = useSortable({ id });
  return <li ref={s.setNodeRef} style={{ transform: CSS.Translate.toString(s.transform), transition: s.transition }} className={`flex items-center gap-2 border border-linea bg-white ${s.isDragging ? "relative z-10 shadow-lg" : ""}`}>
    <button type="button" {...s.attributes} {...s.listeners} aria-label={`Mover ${label}`} className="grid size-11 shrink-0 cursor-grab touch-none place-items-center text-gris active:cursor-grabbing"><GripVertical size={18} /></button>
    <div className="min-w-0 flex-1 py-2 pr-3">{children}</div></li>;
}
/** Lista reordenable con ratón, dedo y teclado (Espacio para tomar, flechas para mover). */
export function SortableList<T extends { id: string }>({ items, label, onChange, children }: { items: T[]; label: (t: T) => string; onChange: (items: T[]) => void; children: (t: T, i: number) => ReactNode }) {
  const id = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  return <DndContext id={id} sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => { if (over && active.id !== over.id) onChange(arrayMove(items, items.findIndex((i) => i.id === active.id), items.findIndex((i) => i.id === over.id))); }}>
    <SortableContext items={items} strategy={verticalListSortingStrategy}><ol className="flex flex-col gap-1.5">{items.map((t, i) => <Row key={t.id} id={t.id} label={label(t)}>{children(t, i)}</Row>)}</ol></SortableContext></DndContext>;
}
