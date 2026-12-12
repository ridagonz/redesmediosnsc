#!/usr/bin/env python3
"""
Importador idempotente de CSV de Meta Business Suite -> Supabase.

Detecta automáticamente el tipo de archivo:
  - Facebook publicaciones  (columna "Identificador de la página")
  - Instagram publicaciones (columna "Identificador de la cuenta", sin "Respuestas")
  - Instagram historias     (columnas "Respuestas"/"Navegación")

Asigna cada fila a su cuenta por ID externo (Page ID / IG User ID) y, si no lo
encuentra, por @usuario o nombre de página (tabla de alias en mapping.json).

Salida: archivos .sql con llamadas a public.ingest_account_payload(jsonb), una por
cuenta y lote. Re-ejecutar el mismo archivo NO duplica: las publicaciones se
actualizan por (cuenta, id externo) y las métricas por (publicación, fecha de corte).

Uso:
  python3 -I import_meta_csv.py --accounts accounts.json --out out_sql/ archivo1.csv [archivo2.csv ...]
  (accounts.json = export de social_accounts: [{id, platform, external_id, username, name}])
"""
import argparse, csv, io, datetime as dt, hashlib, json, os, re, sys, uuid, unicodedata

NS = uuid.UUID("6f1c1a52-3b1e-4c55-9b7e-2a3c0d5e7f10")
MAX_SQL_BYTES = 700_000

FB_FORMAT = {"fotos": "image", "foto": "image", "videos": "video", "video": "video", "texto": "text",
             "enlaces": "link", "enlace": "link", "reels": "reel", "en vivo": "live", "historias": "story"}
IG_FORMAT = {"imagen de instagram": "image", "reel de instagram": "reel", "secuencia de instagram": "carousel",
             "historia de instagram": "story", "video de instagram": "video"}

# Columnas en inglés que a veces aparecen mezcladas en el mismo export
ALIASES = {
    "Nombre de usuario de la cuenta": ["Account username"],
    "Nombre de la cuenta": ["Account name"],
    "Descripción": ["Description"],
    "Duración (segundos)": ["Duration (sec)"],
    "Hora de publicación": ["Publish time"],
    "Enlace permanente": ["Permalink"],
    "Tipo de publicación": ["Post type"],
    "Visualizaciones": ["Views"],
    "Alcance": ["Reach"],
    "Me gusta": ["Likes"],
    "Veces que se compartió": ["Shares"],
    "Seguimientos": ["Follows"],
    "Comentarios": ["Comments"],
    "Veces que se guardó": ["Saves"],
    "Respuestas": ["Replies"],
    "Navegación": ["Navigation"],
    "Visitas al perfil": ["Profile visits"],
}


def norm(s):
    s = unicodedata.normalize("NFKD", (s or "").strip().lower())
    return "".join(c for c in s if not unicodedata.combining(c))


def get(row, col):
    v = row.get(col)
    if v not in (None, ""):
        return v
    for alt in ALIASES.get(col, []):
        v = row.get(alt)
        if v not in (None, ""):
            return v
    return None


def num(v, cast=int):
    if v in (None, "", "N/A"):
        return None
    try:
        return cast(float(str(v).replace(",", "")))
    except ValueError:
        return None


def parse_time(v):
    # Meta exporta "MM/DD/YYYY HH:mm" en la zona horaria de la cuenta (Colombia, UTC-5)
    if not v:
        return None
    t = dt.datetime.strptime(v.strip(), "%m/%d/%Y %H:%M")
    return t.replace(tzinfo=dt.timezone(dt.timedelta(hours=-5))).isoformat()


def snapshot_from_filename(path):
    # Nombre típico: Sep-12-2026_Dec-11-2026_1863868971347759.csv -> 2026-12-11
    m = re.search(r"([A-Z][a-z]{2})-(\d{2})-(\d{4})_([A-Z][a-z]{2})-(\d{2})-(\d{4})", os.path.basename(path))
    if not m:
        return None, None
    f = lambda mo, d, y: dt.datetime.strptime(f"{mo}-{d}-{y}", "%b-%d-%Y").date().isoformat()
    return f(*m.group(1, 2, 3)), f(*m.group(4, 5, 6))


def detect(cols):
    cols = set(cols)
    if "Identificador de la página" in cols:
        return "facebook", "posts"
    if "Identificador de la cuenta" in cols:
        if "Respuestas" in cols or "Navegación" in cols:
            return "instagram", "stories"
        return "instagram", "posts"
    raise SystemExit(f"No reconozco el tipo de CSV. Columnas: {sorted(cols)[:12]}")


def fb_row(r):
    tipo = norm(get(r, "Tipo de publicación"))
    link = get(r, "Enlace permanente") or ""
    fmt = FB_FORMAT.get(tipo, "other")
    if fmt == "video" and "/reel/" in link:
        fmt = "reel"
    caption = get(r, "Título") or get(r, "Descripción")
    avg = num(get(r, "Segundos en promedio reproducidos"), float)
    return {
        "external_id": get(r, "Identificador de la publicación"),
        "format": fmt,
        "media_product_type": get(r, "Tipo de publicación"),
        "caption": caption,
        "permalink": link,
        "published_at": parse_time(get(r, "Hora de publicación")),
        "raw": {
            "is_shared": get(r, "Es una publicación compartida") == "1",
            "is_crosspost": get(r, "Es una publicación cruzada") == "1",
            "duration_s": num(get(r, "Duración (segundos)")),
        },
        "metrics": {
            "views": num(get(r, "Visualizaciones")),
            "reach": num(get(r, "Espectadores")),
            "reactions": num(get(r, "Reacciones")),
            "comments": num(get(r, "Comentarios")),
            "shares": num(get(r, "Veces que se compartió")),
            "clicks": num(get(r, "Total de clics")),
            "total_interactions": num(get(r, "Reacciones, comentarios y veces que se compartió")),
            "avg_watch_time_ms": int(avg * 1000) if avg is not None else None,
            "raw": {
                "link_clicks": num(get(r, "Clics en el enlace")),
                "other_clicks": num(get(r, "Clics de otro tipo")),
                "photo_clicks": num(get(r, "Consumo de segmentación del público coincidente (Photo Click)")),
                "seconds_watched": num(get(r, "Segundos reproducidos"), float),
                "est_revenue_usd": num(get(r, "Ingresos estimados (USD)"), float),
                "negative_hide_all": num(get(r, "Comentarios negativos de los usuarios: Ocultar todo")),
            },
        },
    }


def ig_row(r, level):
    tipo = norm(get(r, "Tipo de publicación"))
    fmt = IG_FORMAT.get(tipo, "story" if level == "stories" else "other")
    pub = parse_time(get(r, "Hora de publicación"))
    m = {
        "views": num(get(r, "Visualizaciones")),
        "reach": num(get(r, "Alcance")),
        "likes": num(get(r, "Me gusta")),
        "shares": num(get(r, "Veces que se compartió")),
    }
    if level == "stories":
        m.update(replies=num(get(r, "Respuestas")), navigation=num(get(r, "Navegación")),
                 profile_visits=num(get(r, "Visitas al perfil")))
    else:
        m.update(follows=num(get(r, "Seguimientos")), comments=num(get(r, "Comentarios")),
                 saves=num(get(r, "Veces que se guardó")))
    expires = None
    if fmt == "story" and pub:
        expires = (dt.datetime.fromisoformat(pub) + dt.timedelta(hours=24)).isoformat()
    return {
        "external_id": get(r, "Identificador de la publicación"),
        "format": fmt,
        "media_product_type": get(r, "Tipo de publicación"),
        "caption": get(r, "Descripción"),
        "permalink": get(r, "Enlace permanente"),
        "published_at": pub,
        "expires_at": expires,
        "raw": {"duration_s": num(get(r, "Duración (segundos)"))},
        "metrics": m,
    }


def sql_literal(obj):
    s = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    tag = "$j$"
    assert tag not in s
    return f"{tag}{s}{tag}::jsonb"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--accounts", required=True)
    ap.add_argument("--mapping", default=os.path.join(os.path.dirname(__file__), "mapping.json"))
    ap.add_argument("--out", required=True)
    ap.add_argument("--snapshot", help="Fecha de corte YYYY-MM-DD (por defecto, fecha final del nombre del archivo)")
    ap.add_argument("files", nargs="+")
    a = ap.parse_args()

    accounts = json.load(open(a.accounts, encoding="utf-8"))
    mapping = json.load(open(a.mapping, encoding="utf-8")) if os.path.exists(a.mapping) else {}
    by_ext = {(x["platform"], str(x["external_id"])): x["id"] for x in accounts if x.get("external_id")}
    by_alias = {}
    for x in accounts:
        for k in (x.get("username"), x.get("name")):
            if k:
                by_alias[(x["platform"], norm(k))] = x["id"]
    for plat, aliases in mapping.get("aliases", {}).items():
        for alias, acc_id in aliases.items():
            by_alias[(plat, norm(alias))] = acc_id

    os.makedirs(a.out, exist_ok=True)
    report = []
    for path in a.files:
        raw_bytes = open(path, "rb").read()
        sha = hashlib.sha256(raw_bytes).hexdigest()
        rows = list(csv.DictReader(io.StringIO(raw_bytes.decode("utf-8-sig"), newline="")))
        if not rows:
            continue
        platform, level = detect(rows[0].keys())
        p_start, p_end = snapshot_from_filename(path)
        snapshot = a.snapshot or p_end or dt.date.today().isoformat()

        grouped, unmatched = {}, {}
        for r in rows:
            if platform == "facebook":
                ext, alias = get(r, "Identificador de la página"), get(r, "Nombre de la página")
                post = fb_row(r)
            else:
                ext, alias = get(r, "Identificador de la cuenta"), get(r, "Nombre de usuario de la cuenta") or get(r, "Nombre de la cuenta")
                post = ig_row(r, level)
            acc = by_ext.get((platform, str(ext))) or by_alias.get((platform, norm(alias)))
            if not acc:
                unmatched[(ext, alias)] = unmatched.get((ext, alias), 0) + 1
                continue
            if not post["external_id"] or not post["published_at"]:
                continue
            g = grouped.setdefault(acc, {"posts": [], "ext": ext, "alias": alias,
                                         "username": get(r, "Nombre de usuario de la cuenta") if platform == "instagram" else None})
            if not g["username"] and platform == "instagram":
                g["username"] = get(r, "Nombre de usuario de la cuenta")
            g["posts"].append(post)

        base = os.path.splitext(os.path.basename(path))[0]
        statements = []
        for acc, g in grouped.items():
            batch_id = str(uuid.uuid5(NS, f"{sha}:{acc}"))
            statements.append(
                "insert into public.import_batches (id, source, filename, file_sha256, platform, account_id, level, "
                "period_start, period_end, snapshot_date, rows_read, rows_upserted) values "
                f"('{batch_id}','csv',{sql_str(os.path.basename(path))},'{sha}','{platform}','{acc}','{level}',"
                f"{sql_date(p_start)},{sql_date(p_end)},'{snapshot}',{len(g['posts'])},{len(g['posts'])}) "
                "on conflict (file_sha256, account_id) do nothing;")
            posts = g["posts"]
            chunk, size = [], 0
            for p in posts:
                ps = len(json.dumps(p, ensure_ascii=False).encode())
                if chunk and size + ps > MAX_SQL_BYTES:
                    statements.append(payload_sql(acc, snapshot, batch_id, platform, g, chunk))
                    chunk, size = [], 0
                chunk.append(p); size += ps
            if chunk:
                statements.append(payload_sql(acc, snapshot, batch_id, platform, g, chunk))
            report.append({"file": os.path.basename(path), "platform": platform, "level": level,
                           "account_id": acc, "alias": g["alias"], "posts": len(posts)})

        # agrupar sentencias en archivos <= MAX_SQL_BYTES
        n, buf = 0, []
        def flush():
            nonlocal n, buf
            if buf:
                open(os.path.join(a.out, f"{base}_{n:03d}.sql"), "w", encoding="utf-8").write("\n".join(buf))
                n += 1; buf = []
        cur = 0
        for s in statements:
            if buf and cur + len(s.encode()) > MAX_SQL_BYTES:
                flush(); cur = 0
            buf.append(s); cur += len(s.encode())
        flush()
        for (ext, alias), c in unmatched.items():
            report.append({"file": os.path.basename(path), "platform": platform, "level": level,
                           "UNMATCHED": True, "external_id": ext, "alias": alias, "rows": c})

    json.dump(report, open(os.path.join(a.out, "report.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for line in report:
        print(line)


def sql_str(s):
    return "null" if s is None else "'" + str(s).replace("'", "''") + "'"


def sql_date(d):
    return "null" if not d else f"'{d}'"


def payload_sql(acc, snapshot, batch_id, platform, g, posts):
    payload = {
        "account_id": acc, "snapshot_date": snapshot, "source": "csv", "workflow": "csv-import",
        "import_batch_id": batch_id,
        "account": {"external_id": str(g["ext"]) if g["ext"] else None,
                    "username": g.get("username")},
        "posts": posts,
    }
    return f"select public.ingest_account_payload({sql_literal(payload)});"


if __name__ == "__main__":
    main()
