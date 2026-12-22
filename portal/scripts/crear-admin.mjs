// npm run crear-admin -- correo@dominio.com "Nombre Apellido"
import { randomBytes } from "node:crypto";
import { db, ok } from "./_db.mjs";
const [email, name] = process.argv.slice(2);
if (!email?.includes("@") || !name || name.length < 2) { console.error('Uso: npm run crear-admin -- correo@dominio.com "Nombre Apellido"'); process.exit(1); }
const password = process.env.ADMIN_PASSWORD || randomBytes(12).toString("base64url");
const { user } = ok(await db.auth.admin.createUser({ email, password, email_confirm: true }), "No se pudo crear la cuenta");
const { error } = await db.from("profiles").insert({ id: user.id, full_name: name, role: "admin" });
if (error) { await db.auth.admin.deleteUser(user.id); console.error(error.message); process.exit(1); }
console.log(`Administrador creado: ${email}`);
if (!process.env.ADMIN_PASSWORD) console.log(`Contraseña temporal: ${password}\nEntra en /admin y cámbiala en Mi cuenta.`);
