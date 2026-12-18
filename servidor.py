"""Mailo · servidor local.

Sirve la web y el panel, y envía correos HTML desde la cuenta de la empresa:
  · Microsoft 365  -> Microsoft Graph con OAuth (app registrada en Entra ID)
  · Google Workspace -> SMTP con contraseña de aplicación
Solo escucha en 127.0.0.1.

Uso:  python servidor.py [puerto]        (por defecto 5210)

Configuración en .env (copia .env.example). Sin .env funciona en MODO SIMULACIÓN:
no envía nada y guarda cada correo como .eml en la carpeta salida/.
"""
import json
import os
import re
import smtplib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime
from email.message import EmailMessage
from email.utils import formataddr, make_msgid
from html import unescape
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
SALIDA = RAIZ / "salida"
REGISTRO = RAIZ / "salida" / "registro.jsonl"
MAX_DESTINATARIOS = 200      # por envío
PAUSA_ENTRE_ENVIOS = 1.0     # segundos, para no parecer spam
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

PROVEEDORES_SMTP = {
    "google": ("smtp.gmail.com", 587),
}
CLAVES_GRAPH = ("MS_TENANT_ID", "MS_CLIENT_ID", "MS_CLIENT_SECRET", "REMITENTE_EMAIL")


def cargar_env():
    cfg = {}
    archivo = RAIZ / ".env"
    if archivo.exists():
        for linea in archivo.read_text(encoding="utf-8").splitlines():
            linea = linea.strip()
            if not linea or linea.startswith("#") or "=" not in linea:
                continue
            k, v = linea.split("=", 1)
            cfg[k.strip()] = v.strip().strip('"').strip("'")
    prov = (cfg.get("PROVEEDOR") or cfg.get("SMTP_PROVEEDOR") or "").lower()
    cfg["PROVEEDOR"] = prov
    if prov in PROVEEDORES_SMTP:
        host, port = PROVEEDORES_SMTP[prov]
        cfg.setdefault("SMTP_HOST", host)
        cfg.setdefault("SMTP_PUERTO", str(port))
    if prov == "microsoft":
        cfg["modo"] = "graph" if all(cfg.get(k) for k in CLAVES_GRAPH) else "simulacion"
    elif all(cfg.get(k) for k in ("SMTP_HOST", "SMTP_USUARIO", "SMTP_CONTRASENA")):
        cfg["modo"] = "smtp"
    else:
        cfg["modo"] = "simulacion"
    cfg["configurado"] = cfg["modo"] != "simulacion"
    return cfg


class _Texto(HTMLParser):
    """Versión en texto plano del HTML (la parte alternativa del correo)."""
    SALTO = {"p", "div", "tr", "br", "h1", "h2", "h3", "h4", "li", "table"}

    def __init__(self):
        super().__init__()
        self.partes, self._omitir, self._href = [], 0, None

    def handle_starttag(self, tag, attrs):
        if tag in ("style", "script", "head", "title"):
            self._omitir += 1
        if tag in self.SALTO:
            self.partes.append("\n")
        if tag == "a":
            self._href = dict(attrs).get("href")

    def handle_endtag(self, tag):
        if tag in ("style", "script", "head", "title"):
            self._omitir = max(0, self._omitir - 1)
        if tag == "a" and self._href and self._href.startswith("http"):
            self.partes.append(f" ({self._href})")
            self._href = None

    def handle_data(self, data):
        if not self._omitir:
            self.partes.append(data)


def html_a_texto(html):
    p = _Texto()
    p.feed(html)
    texto = unescape("".join(p.partes))
    texto = re.sub(r"[ \t]+", " ", texto)
    return re.sub(r"\n\s*\n+", "\n\n", texto).strip()


def personalizar(texto, dest):
    nombre = dest.get("nombre") or ""
    return (texto.replace("{{nombre}}", nombre)
                 .replace("{{ nombre }}", nombre)
                 .replace("{{email}}", dest["email"]))


def armar_mensaje(cfg, dest, asunto, html):
    remitente = cfg.get("REMITENTE_EMAIL") or cfg.get("SMTP_USUARIO") or "simulacion@mailo.local"
    msg = EmailMessage()
    msg["Subject"] = personalizar(asunto, dest)
    msg["From"] = formataddr((cfg.get("REMITENTE_NOMBRE", "Mailo"), remitente))
    msg["To"] = formataddr((dest.get("nombre") or "", dest["email"]))
    if cfg.get("RESPONDER_A"):
        msg["Reply-To"] = cfg["RESPONDER_A"]
    msg["Message-ID"] = make_msgid(domain=remitente.split("@")[-1])
    cuerpo = personalizar(html, dest)
    msg.set_content(html_a_texto(cuerpo))
    msg.add_alternative(cuerpo, subtype="html")
    return msg


# ---------------- Microsoft Graph ----------------
def _error_graph(e):
    try:
        cuerpo = json.loads(e.read().decode("utf-8", "replace"))
        det = cuerpo.get("error_description") or cuerpo.get("error", {}).get("message") or str(cuerpo)
    except Exception:
        det = str(e)
    return f"{e.code}: {det.splitlines()[0][:220]}"


def graph_token(cfg):
    datos = urllib.parse.urlencode({
        "client_id": cfg["MS_CLIENT_ID"],
        "client_secret": cfg["MS_CLIENT_SECRET"],
        "scope": "https://graph.microsoft.com/.default",
        "grant_type": "client_credentials",
    }).encode()
    url = f"https://login.microsoftonline.com/{urllib.parse.quote(cfg['MS_TENANT_ID'])}/oauth2/v2.0/token"
    with urllib.request.urlopen(urllib.request.Request(url, data=datos), timeout=30) as r:
        return json.load(r)["access_token"]


def graph_enviar(cfg, token, dest, asunto, html):
    mensaje = {
        "subject": personalizar(asunto, dest),
        "body": {"contentType": "HTML", "content": personalizar(html, dest)},
        "toRecipients": [{"emailAddress": {"address": dest["email"], "name": dest.get("nombre") or dest["email"]}}],
    }
    if cfg.get("RESPONDER_A"):
        mensaje["replyTo"] = [{"emailAddress": {"address": cfg["RESPONDER_A"]}}]
    url = f"https://graph.microsoft.com/v1.0/users/{urllib.parse.quote(cfg['REMITENTE_EMAIL'])}/sendMail"
    req = urllib.request.Request(url, method="POST",
                                 data=json.dumps({"message": mensaje, "saveToSentItems": True}).encode("utf-8"),
                                 headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            if r.status != 202:
                raise RuntimeError(f"Respuesta inesperada {r.status}")
    except urllib.error.HTTPError as e:
        msg = _error_graph(e)
        if e.code == 403:
            msg = "Sin permiso para enviar desde este buzón (Mail.Send / alcance de la app). " + msg
        raise RuntimeError(msg) from None


def enviar(datos):
    cfg = cargar_env()
    asunto = (datos.get("asunto") or "").strip()
    html = datos.get("html") or ""
    dests = datos.get("destinatarios") or []
    if not asunto:
        return 400, {"error": "Falta el asunto."}
    if not html.strip():
        return 400, {"error": "Falta el HTML del correo."}
    limpios, vistos = [], set()
    for d in dests:
        email = (d.get("email") or "").strip().lower()
        if EMAIL_RE.match(email) and email not in vistos:
            vistos.add(email)
            limpios.append({"email": email, "nombre": (d.get("nombre") or "").strip()})
    if not limpios:
        return 400, {"error": "No hay destinatarios válidos."}
    if len(limpios) > MAX_DESTINATARIOS:
        return 400, {"error": f"Máximo {MAX_DESTINATARIOS} destinatarios por envío."}

    modo = cfg["modo"]
    simulacion = modo == "simulacion"
    lote = datetime.now().strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:4]
    resultados = []
    SALIDA.mkdir(exist_ok=True)
    smtp = token = None
    try:
        if modo == "graph":
            token = graph_token(cfg)
        elif modo == "smtp":
            smtp = smtplib.SMTP(cfg["SMTP_HOST"], int(cfg.get("SMTP_PUERTO", 587)), timeout=30)
            smtp.starttls()
            smtp.login(cfg["SMTP_USUARIO"], cfg["SMTP_CONTRASENA"])
        for i, d in enumerate(limpios):
            msg = armar_mensaje(cfg, d, asunto, html)
            try:
                if simulacion:
                    carpeta = SALIDA / lote
                    carpeta.mkdir(exist_ok=True)
                    (carpeta / f"{i + 1:03d}-{d['email']}.eml").write_bytes(bytes(msg))
                else:
                    if modo == "graph":
                        graph_enviar(cfg, token, d, asunto, html)
                    else:
                        smtp.send_message(msg)
                    if i < len(limpios) - 1:
                        time.sleep(PAUSA_ENTRE_ENVIOS)
                resultados.append({"email": d["email"], "ok": True})
            except Exception as e:  # un fallo no detiene a los demás
                resultados.append({"email": d["email"], "ok": False, "error": str(e)[:200]})
    except urllib.error.HTTPError as e:
        return 401, {"error": "Microsoft rechazó las credenciales de la app (revisa MS_TENANT_ID, MS_CLIENT_ID y MS_CLIENT_SECRET en .env). " + _error_graph(e)}
    except smtplib.SMTPAuthenticationError:
        return 401, {"error": "El correo o la contraseña de aplicación no son válidos. Revisa el archivo .env."}
    except Exception as e:
        return 502, {"error": f"No se pudo conectar al servidor de correo: {e}"}
    finally:
        if smtp:
            try:
                smtp.quit()
            except Exception:
                pass

    ok = sum(r["ok"] for r in resultados)
    with REGISTRO.open("a", encoding="utf-8") as f:
        f.write(json.dumps({"lote": lote, "fecha": datetime.now().isoformat(timespec="seconds"),
                            "asunto": asunto, "prueba": bool(datos.get("prueba")),
                            "simulacion": simulacion, "enviados": ok, "total": len(resultados),
                            "resultados": resultados}, ensure_ascii=False) + "\n")
    return 200, {"simulacion": simulacion, "lote": lote, "enviados": ok,
                 "fallidos": len(resultados) - ok, "resultados": resultados,
                 "carpeta": f"salida/{lote}" if simulacion else None}


class Manejador(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(RAIZ), **kw)

    def _json(self, codigo, datos):
        cuerpo = json.dumps(datos, ensure_ascii=False).encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def do_GET(self):
        # nunca servir secretos ni el registro
        ruta = self.path.split("?")[0].lower()
        real = Path(self.translate_path(self.path)).resolve()
        bloqueado = (any(p.startswith(".") for p in real.relative_to(RAIZ).parts) if real.is_relative_to(RAIZ) else True) \
            or real.is_relative_to(SALIDA) or real.suffix == ".py"
        if bloqueado:
            return self._json(404, {"error": "No encontrado"})
        if ruta == "/api/config":
            cfg = cargar_env()
            return self._json(200, {
                "configurado": cfg["configurado"],
                "proveedor": cfg.get("PROVEEDOR") or None,
                "modo": cfg["modo"],
                "remitente": cfg.get("REMITENTE_EMAIL") or cfg.get("SMTP_USUARIO") or None,
                "nombre": "Buzón de Microsoft 365" if cfg["modo"] == "graph" else cfg.get("REMITENTE_NOMBRE", "Mailo"),
                "responder_a": cfg.get("RESPONDER_A") or None,
                "max": MAX_DESTINATARIOS,
            })
        return super().do_GET()

    def do_POST(self):
        if self.path != "/api/enviar":
            return self._json(404, {"error": "No encontrado"})
        # solo peticiones de esta misma página
        origen = self.headers.get("Origin", "")
        if origen and not re.match(r"^http://(127\.0\.0\.1|localhost)(:\d+)?$", origen):
            return self._json(403, {"error": "Origen no permitido"})
        largo = int(self.headers.get("Content-Length", 0))
        if largo > 5_000_000:
            return self._json(413, {"error": "El HTML es demasiado grande (máx. 5 MB)."})
        try:
            datos = json.loads(self.rfile.read(largo) or b"{}")
        except json.JSONDecodeError:
            return self._json(400, {"error": "Petición inválida"})
        codigo, resp = enviar(datos)
        self._json(codigo, resp)

    def log_message(self, fmt, *args):
        sys.stderr.write("[mailo] " + (fmt % args) + "\n")


if __name__ == "__main__":
    puerto = int(sys.argv[1]) if len(sys.argv) > 1 else 5210
    cfg = cargar_env()
    modo = {"graph": f"Microsoft 365 (Graph) desde {cfg.get('REMITENTE_EMAIL')}",
            "smtp": f"SMTP {cfg.get('SMTP_HOST')} como {cfg.get('SMTP_USUARIO')}"}.get(
        cfg["modo"], "SIMULACIÓN (sin .env completo: guarda .eml en salida/)")
    print(f"Mailo en http://127.0.0.1:{puerto}  ·  modo: {modo}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", puerto), Manejador).serve_forever()
