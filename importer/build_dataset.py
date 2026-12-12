#!/usr/bin/env python3
"""
Construye data/dataset.json a partir de TODOS los CSV de data/raw/.

- Idempotente: si un mismo post aparece en varios CSV, se conserva la versión
  con fecha de corte más reciente (métricas acumuladas más nuevas).
- Detecta red y nivel por columnas; asigna perfil por ID de cuenta o alias (data/profiles.json).
- Las filas que no se puedan asignar se listan en data/import_report.json.

Uso:  npm run data   (o python3 -I importer/build_dataset.py)
"""
import csv, datetime as dt, io, json, os, sys, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from import_meta_csv import detect, fb_row, ig_row, get, norm, snapshot_from_filename  # noqa

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
CAPTION_MAX = 400


def main():
    cfg = json.load(open(os.path.join(DATA, "profiles.json"), encoding="utf-8"))
    summaries = json.load(open(os.path.join(DATA, "summaries.json"), encoding="utf-8"))["summaries"]
    by_ext, by_alias, accounts = {}, {}, []
    for p in cfg["profiles"]:
        for a in p["accounts"]:
            acc_id = f'{p["slug"]}:{a["platform"]}'
            accounts.append({"id": acc_id, "profile": p["slug"], "platform": a["platform"],
                             "external_id": a.get("external_id"), "username": a.get("username")})
            if a.get("external_id"):
                by_ext[(a["platform"], str(a["external_id"]))] = acc_id
            for al in [p["name"], a.get("username")] + a.get("aliases", []):
                if al:
                    by_alias[(a["platform"], norm(al))] = acc_id

    posts, files, unmatched = {}, [], {}
    for path in sorted(glob.glob(os.path.join(DATA, "raw", "*.csv"))):
        text = open(path, "rb").read().decode("utf-8-sig")
        rows = list(csv.DictReader(io.StringIO(text, newline="")))
        if not rows:
            continue
        platform, level = detect(rows[0].keys())
        p_start, p_end = snapshot_from_filename(path)
        snap = p_end or dt.date.today().isoformat()
        n_ok = 0
        names = {}
        for r in rows:
            if platform == "facebook":
                ext, alias = get(r, "Identificador de la página"), get(r, "Nombre de la página")
                post = fb_row(r)
            else:
                ext = get(r, "Identificador de la cuenta")
                alias = get(r, "Nombre de usuario de la cuenta") or get(r, "Nombre de la cuenta")
                post = ig_row(r, level)
            acc = by_ext.get((platform, str(ext))) or by_alias.get((platform, norm(alias)))
            if not acc:
                k = f"{platform}|{ext}|{alias}"
                unmatched[k] = unmatched.get(k, 0) + 1
                continue
            if alias:
                names[acc] = alias
            if not post["external_id"] or not post["published_at"]:
                continue
            key = (acc, post["external_id"])
            prev = posts.get(key)
            if prev and prev["_snap"] > snap:
                continue
            m = post["metrics"]
            raw = post.get("raw") or {}
            mraw = m.get("raw") or {}
            cap = (post.get("caption") or "").strip()
            posts[key] = {
                "_snap": snap,
                "id": post["external_id"], "a": acc, "f": post["format"], "t": post["published_at"],
                "c": cap[:CAPTION_MAX] + ("…" if len(cap) > CAPTION_MAX else ""),
                "u": post.get("permalink"),
                "v": m.get("views") or 0, "r": m.get("reach") or 0,
                "re": (m.get("reactions") if m.get("reactions") is not None else m.get("likes")) or 0,
                "cm": m.get("comments") or 0, "s": m.get("shares") or 0, "sv": m.get("saves") or 0,
                "ck": m.get("clicks") or 0, "fl": m.get("follows") or 0, "rp": m.get("replies") or 0,
                "nv": m.get("navigation") or 0, "pv": m.get("profile_visits") or 0,
                "aw": m.get("avg_watch_time_ms"), "lk": mraw.get("link_clicks") or 0,
                "sh": 1 if raw.get("is_shared") else 0, "d": raw.get("duration_s") or 0,
            }
            n_ok += 1
        files.append({"file": os.path.basename(path), "platform": platform, "level": level,
                      "from": p_start, "to": p_end, "rows": len(rows), "imported": n_ok, "page_names": names})

    out_posts = []
    for p in posts.values():
        p.pop("_snap")
        out_posts.append(p)
    out_posts.sort(key=lambda x: x["t"], reverse=True)

    coverage = {}
    for f in files:
        k = f"{f['platform']}:{f['level']}"
        c = coverage.setdefault(k, {"from": f["from"], "to": f["to"]})
        c["from"] = min(c["from"] or f["from"], f["from"] or c["from"])
        c["to"] = max(c["to"] or f["to"], f["to"] or c["to"])

    dataset = {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "coverage": coverage,
        "profiles": [{k: p[k] for k in ("slug", "name", "portfolio", "region", "color")} for p in cfg["profiles"]],
        "accounts": accounts,
        "summaries": summaries,
        "posts": out_posts,
    }
    json.dump(dataset, open(os.path.join(DATA, "dataset.json"), "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))
    report = {"files": files, "unmatched": unmatched, "posts_total": len(out_posts)}
    json.dump(report, open(os.path.join(DATA, "import_report.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
