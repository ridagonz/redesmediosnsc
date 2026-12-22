"use client";
import { useState } from "react";
import { EditorContent, mergeAttributes, Node, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { Bold, Film, Heading2, Heading3, ImageIcon, Italic, Link2, List, ListOrdered, Minus, Quote, Redo2, Undo2 } from "lucide-react";
import { parseEmbed, PROVIDER_LABEL } from "@/lib/embeds";
import { MediaPicker } from "./MediaPicker";
import { Button, Field, Input, Modal } from "./ui";

const Figure = Node.create({
  name: "figure", group: "block", atom: true, draggable: true,
  addAttributes: () => ({ src: { default: "" }, alt: { default: "" }, caption: { default: "" }, credit: { default: "" }, width: { default: null }, height: { default: null } }),
  parseHTML: () => [{ tag: "figure[data-image]", priority: 60, getAttrs: (el) => {
    const img = el.querySelector("img"), credit = el.getAttribute("data-credit") ?? "", cap = el.querySelector("figcaption")?.textContent ?? "", tail = ` Foto: ${credit}`;
    return img ? { src: img.getAttribute("src"), alt: img.getAttribute("alt"), width: img.getAttribute("width"), height: img.getAttribute("height"), credit, caption: credit && cap.endsWith(tail) ? cap.slice(0, -tail.length) : cap } : false;
  } }],
  renderHTML: ({ node: { attrs: a } }) => ["figure", { "data-image": "", "data-credit": a.credit }, ["img", mergeAttributes({ src: a.src, alt: a.alt }, a.width ? { width: a.width, height: a.height } : {})], ["figcaption", `${a.caption}${a.credit ? ` Foto: ${a.credit}` : ""}`]],
});
const EmbedNode = Node.create({
  name: "embed", group: "block", atom: true, draggable: true,
  addAttributes: () => ({ url: { default: "" } }),
  parseHTML: () => [{ tag: "figure[data-embed]", priority: 61, getAttrs: (el) => ({ url: el.getAttribute("data-embed") }) }],
  renderHTML: ({ node }) => ["figure", { "data-embed": node.attrs.url }, ["figcaption", `Video o publicación: ${node.attrs.url}`]],
});

function Bar({ editor, onImage, onEmbed, onLink }: { editor: Editor; onImage: () => void; onEmbed: () => void; onLink: () => void }) {
  const on = useEditorState({ editor, selector: ({ editor: e }) => ({ bold: e.isActive("bold"), italic: e.isActive("italic"), h2: e.isActive("heading", { level: 2 }), h3: e.isActive("heading", { level: 3 }), ul: e.isActive("bulletList"), ol: e.isActive("orderedList"), q: e.isActive("blockquote"), link: e.isActive("link"), undo: e.can().undo(), redo: e.can().redo() }) });
  const c = () => editor.chain().focus();
  const tools: [string, React.ReactNode, () => void, boolean?, boolean?][] = [
    ["Negrita", <Bold key="i" size={18} />, () => c().toggleBold().run(), on.bold], ["Cursiva", <Italic key="i" size={18} />, () => c().toggleItalic().run(), on.italic],
    ["Subtítulo", <Heading2 key="i" size={18} />, () => c().toggleHeading({ level: 2 }).run(), on.h2], ["Subtítulo menor", <Heading3 key="i" size={18} />, () => c().toggleHeading({ level: 3 }).run(), on.h3],
    ["Enlace", <Link2 key="i" size={18} />, onLink, on.link], ["Lista", <List key="i" size={18} />, () => c().toggleBulletList().run(), on.ul], ["Lista numerada", <ListOrdered key="i" size={18} />, () => c().toggleOrderedList().run(), on.ol],
    ["Cita", <Quote key="i" size={18} />, () => c().toggleBlockquote().run(), on.q], ["Separador", <Minus key="i" size={18} />, () => c().setHorizontalRule().run()],
    ["Insertar imagen", <ImageIcon key="i" size={18} />, onImage], ["Insertar video o publicación", <Film key="i" size={18} />, onEmbed],
    ["Deshacer", <Undo2 key="i" size={18} />, () => c().undo().run(), false, !on.undo], ["Rehacer", <Redo2 key="i" size={18} />, () => c().redo().run(), false, !on.redo],
  ];
  return <div role="toolbar" aria-label="Formato del texto" className="sticky top-0 z-10 flex flex-wrap border-b border-black/45 bg-humo">{tools.map(([l, i, f, a, d]) => <button key={l} type="button" title={l} aria-label={l} aria-pressed={a} disabled={d} onClick={f} className="grid size-10 place-items-center hover:bg-linea aria-pressed:bg-black aria-pressed:text-white disabled:opacity-35">{i}</button>)}</div>;
}

export function RichEditor({ value, onChange, disabled = false, label }: { value: string; onChange: (html: string) => void; disabled?: boolean; label: string }) {
  const [box, setBox] = useState<"image" | "embed" | "link" | null>(null), [url, setUrl] = useState("");
  const editor = useEditor({
    immediatelyRender: false, editable: !disabled, content: value,
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, code: false, codeBlock: false, underline: false, link: { openOnClick: false, autolink: true, protocols: ["http", "https", "mailto", "tel"] } }), Figure, EmbedNode, Placeholder.configure({ placeholder: "Escribe la noticia. El primer párrafo responde qué pasó, dónde, cuándo y a quién." })],
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? "" : e.getHTML()),
    editorProps: { attributes: { class: "cuerpo min-h-[24rem] px-5 py-5 outline-none", role: "textbox", "aria-multiline": "true", "aria-label": label } },
  });
  if (!editor) return <div className="min-h-[27rem] border border-black/45 bg-white" />;
  const embed = parseEmbed(url);
  return (
    <div className="editor border border-black/45 bg-white focus-within:border-black" data-testid="editor">
      {!disabled && <Bar editor={editor} onImage={() => setBox("image")} onEmbed={() => { setUrl(""); setBox("embed"); }} onLink={() => { setUrl(editor.getAttributes("link").href ?? ""); setBox("link"); }} />}
      <EditorContent editor={editor} />
      {box === "image" && <MediaPicker kind="image" onClose={() => setBox(null)} onPick={(m) => { editor.chain().focus().insertContent({ type: "figure", attrs: { src: m.url, alt: m.alt, caption: m.alt, credit: m.credit, width: m.width, height: m.height } }).run(); setBox(null); }} />}
      {box === "embed" && <Modal title="Insertar video o publicación" onClose={() => setBox(null)}>
        <Field label="Enlace" hint={url ? (embed ? `Se mostrará con el reproductor oficial de ${PROVIDER_LABEL[embed.provider]}.` : "Usa el enlace directo a un video o publicación de YouTube, TikTok, Instagram, Facebook o X.") : "YouTube, TikTok, Instagram, Facebook o X."}><Input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /></Field>
        <div className="mt-5 flex justify-end gap-2"><Button onClick={() => setBox(null)}>Cancelar</Button><Button kind="main" disabled={!embed} onClick={() => { editor.chain().focus().insertContent({ type: "embed", attrs: { url } }).run(); setBox(null); }}>Insertar</Button></div></Modal>}
      {box === "link" && <Modal title="Enlace" onClose={() => setBox(null)}>
        <Field label="Dirección"><Input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /></Field>
        <div className="mt-5 flex justify-end gap-2">{editor.isActive("link") && <Button kind="danger" onClick={() => { editor.chain().focus().extendMarkRange("link").unsetLink().run(); setBox(null); }}>Quitar enlace</Button>}<Button kind="main" disabled={!/^(https?:\/\/|mailto:|tel:|\/)\S+/.test(url)} onClick={() => {
          const ch = editor.chain().focus();
          if (editor.state.selection.empty && !editor.isActive("link")) ch.insertContent({ type: "text", text: url, marks: [{ type: "link", attrs: { href: url } }] }).run(); else ch.extendMarkRange("link").setLink({ href: url }).run();
          setBox(null); }}>Guardar enlace</Button></div></Modal>}
    </div>
  );
}
