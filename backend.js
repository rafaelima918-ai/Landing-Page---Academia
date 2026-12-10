const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_ORIGIN = process.env.PUBLIC_ORIGIN;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN;
const DB_PATH =
  process.env.DB_PATH ||
  path.join(__dirname, "data", "depoimentos.db");
const ROOT = __dirname;
const MAX_BODY = 2_500_000;
const MAX_PHOTO = 2_000_000;

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true, mode: 0o700 });
const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS depoimentos (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL CHECK(length(nome) BETWEEN 1 AND 30),
    nota INTEGER NOT NULL CHECK(nota BETWEEN 1 AND 5),
    opiniao TEXT NOT NULL CHECK(length(opiniao) BETWEEN 1 AND 160),
    foto_tipo TEXT CHECK(foto_tipo IN ('image/jpeg', 'image/png', 'image/webp')),
    foto_blob BLOB,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    CHECK((foto_tipo IS NULL AND foto_blob IS NULL) OR
      (foto_tipo IS NOT NULL AND foto_blob IS NOT NULL))
  );
  CREATE INDEX IF NOT EXISTS idx_depoimentos_created
    ON depoimentos(created_at DESC);
`);

try {
  fs.chmodSync(DB_PATH, 0o600);
} catch {
  // O sistema operacional pode não aceitar permissões POSIX.
}

const inserir = db.prepare(`
  INSERT INTO depoimentos (nome, nota, opiniao, foto_tipo, foto_blob)
  VALUES (?, ?, ?, ?, ?)
`);
const listar = db.prepare(`
  SELECT id, nome, nota, opiniao, foto_tipo, foto_blob, created_at
  FROM depoimentos
  ORDER BY id DESC
  LIMIT ? OFFSET ?
`);
const contar = db.prepare("SELECT COUNT(*) AS total FROM depoimentos");
const buscarFoto = db.prepare(`
  SELECT foto_tipo, foto_blob
  FROM depoimentos
  WHERE id = ? AND foto_blob IS NOT NULL
`);
const remover = db.prepare("DELETE FROM depoimentos WHERE id = ?");

const staticFiles = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/style.css", "style.css"],
  ["/depoimentos.css", "depoimentos.css"],
  ["/script.js", "script.js"],
  ["/depoimentos.js", "depoimentos.js"],
  ["/img/IMG-CLIENTE1.png", "img/IMG-CLIENTE1.png"],
  ["/img/IMG-CLIENTE.png", "img/IMG-CLIENTE.png"],
]);

const allowedOrigins = new Set(
  [
    PUBLIC_ORIGIN,
    `http://localhost:${PORT}`,
    `http://127.0.0.1:${PORT}`,
    `http://[::1]:${PORT}`,
  ].filter(Boolean),
);

const rateLimits = new Map();

function isRateLimited(ip, limit, windowMs) {
  const now = Date.now();
  const key = `${ip}:${limit}:${windowMs}`;
  const entry = rateLimits.get(key);

  if (!entry || now >= entry.resetAt) {
    rateLimits.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }

  entry.count += 1;
  return entry.count > limit;
}

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimits) {
    if (now >= entry.resetAt) rateLimits.delete(key);
  }
}, 60_000).unref();

function setSecurityHeaders(res) {
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "img-src 'self' data: blob: https://images.unsplash.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "script-src 'self'",
      "connect-src 'self'",
      "frame-src https://www.google.com",
      "object-src 'none'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
    ].join("; "),
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()",
  );
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
}

function sendJson(res, status, value, headers = {}) {
  const body = JSON.stringify(value);
  setSecurityHeaders(res);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(body);
}

function sendError(res, status, message) {
  sendJson(res, status, { erro: message });
}

function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  return !origin || allowedOrigins.has(origin);
}

function isAdmin(req) {
  if (!ADMIN_TOKEN) return false;
  const authorization = req.headers.authorization || "";
  const expected = `Bearer ${ADMIN_TOKEN}`;
  const actual = Buffer.from(authorization);
  const wanted = Buffer.from(expected);
  return (
    actual.length === wanted.length &&
    crypto.timingSafeEqual(actual, wanted)
  );
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const length = Number(req.headers["content-length"] || 0);
    if (length > MAX_BODY) {
      reject({ status: 413, message: "Corpo da solicitação muito grande." });
      return;
    }

    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject({
          status: 413,
          message: "Corpo da solicitação muito grande.",
        });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const body = Buffer.concat(chunks).toString("utf8");
        resolve(JSON.parse(body));
      } catch {
        reject({ status: 400, message: "JSON inválido." });
      }
    });
    req.on("error", () =>
      reject({ status: 400, message: "Não foi possível ler a solicitação." }),
    );
  });
}

function validText(value, maxLength) {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength &&
    !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)
  );
}

function isValidImage(buffer, mime) {
  if (mime === "image/jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }
  if (mime === "image/png") {
    return (
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      )
    );
  }
  return (
    mime === "image/webp" &&
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

function parsePhoto(value) {
  if (value == null) return { tipo: null, blob: null };
  if (typeof value !== "string") throw new Error("Foto inválida.");

  const match = value.match(
    /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/s,
  );
  if (!match) throw new Error("Formato de imagem não permitido.");

  const base64 = match[2];
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    throw new Error("Imagem em base64 inválida.");
  }

  const blob = Buffer.from(base64, "base64");
  if (
    blob.length === 0 ||
    blob.length > MAX_PHOTO ||
    blob.toString("base64") !== base64
  ) {
    throw new Error("Imagem muito grande ou inválida.");
  }
  if (!isValidImage(blob, match[1])) {
    throw new Error("Conteúdo da imagem inválido.");
  }

  return { tipo: match[1], blob };
}

function parseInteger(value, fallback, minimum, maximum) {
  if (value == null || value === "") return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, parsed));
}

function validateDepoimento(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Dados do depoimento inválidos.");
  }
  if (!validText(value.nome, 30)) {
    throw new Error("Nome inválido.");
  }
  if (!Number.isInteger(value.nota) || value.nota < 1 || value.nota > 5) {
    throw new Error("Nota inválida.");
  }
  if (!validText(value.opiniao, 160)) {
    throw new Error("Opinião inválida.");
  }

  const foto = parsePhoto(value.foto);
  return {
    nome: value.nome.trim(),
    nota: value.nota,
    opiniao: value.opiniao.trim(),
    ...foto,
  };
}

function toResponse(row) {
  const foto =
    row.foto_blob && row.foto_tipo
      ? `data:${row.foto_tipo};base64,${Buffer.from(row.foto_blob).toString(
          "base64",
        )}`
      : null;
  return {
    id: Number(row.id),
    nome: row.nome,
    nota: row.nota,
    opiniao: row.opiniao,
    foto,
    created_at: row.created_at,
  };
}

function apiHandler(req, res, url) {
  const ip = req.socket.remoteAddress || "desconhecido";

  if (req.method === "GET" && url.pathname === "/api/depoimentos") {
    if (isRateLimited(ip, 60, 60_000)) {
      sendError(res, 429, "Muitas solicitações. Tente novamente mais tarde.");
      return;
    }

    const limit = parseInteger(url.searchParams.get("limit"), 100, 1, 100);
    const offset = parseInteger(url.searchParams.get("offset"), 0, 0, 1_000_000);
    const rows = listar.all(limit, offset);
    sendJson(res, 200, {
      depoimentos: rows.map(toResponse),
      total: Number(contar.get().total),
    });
    return;
  }

  if (req.method === "GET" && url.pathname.startsWith("/api/depoimentos/")) {
    if (isRateLimited(ip, 60, 60_000)) {
      sendError(res, 429, "Muitas solicitações. Tente novamente mais tarde.");
      return;
    }
    const id = Number(url.pathname.split("/")[3]);
    if (!Number.isInteger(id) || id < 1) {
      sendError(res, 400, "ID inválido.");
      return;
    }

    const row = buscarFoto.get(id);
    if (!row) {
      sendError(res, 404, "Foto não encontrada.");
      return;
    }

    const blob = Buffer.from(row.foto_blob);
    setSecurityHeaders(res);
    res.writeHead(200, {
      "Content-Type": row.foto_tipo,
      "Content-Length": blob.length,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(blob);
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/depoimentos") {
    if (isRateLimited(ip, 10, 600_000)) {
      sendError(res, 429, "Muitas solicitações. Tente novamente mais tarde.");
      return;
    }
    if (!isAllowedOrigin(req)) {
      sendError(res, 403, "Origem não permitida.");
      return;
    }
    if (
      !String(req.headers["content-type"] || "").startsWith(
        "application/json",
      )
    ) {
      sendError(res, 415, "Content-Type inválido.");
      return;
    }

    readJson(req)
      .then((value) => {
        const dados = validateDepoimento(value);
        const result = inserir.run(
          dados.nome,
          dados.nota,
          dados.opiniao,
          dados.tipo,
          dados.blob,
        );
        sendJson(res, 201, {
          id: Number(result.lastInsertRowid),
          mensagem: "Depoimento criado.",
        });
      })
      .catch((erro) => {
        if (erro && erro.status) {
          sendError(res, erro.status, erro.message);
          return;
        }
        sendError(res, 400, erro.message || "Dados inválidos.");
      });
    return;
  }

  if (req.method === "DELETE" && url.pathname.startsWith("/api/depoimentos/")) {
    if (!isAdmin(req)) {
      sendError(res, 404, "Não encontrado.");
      return;
    }
    if (!isAllowedOrigin(req)) {
      sendError(res, 403, "Origem não permitida.");
      return;
    }
    const id = Number(url.pathname.split("/")[3]);
    if (!Number.isInteger(id) || id < 1) {
      sendError(res, 400, "ID inválido.");
      return;
    }
    const result = remover.run(id);
    sendJson(res, 200, {
      removidos: Number(result.changes),
    });
    return;
  }

  sendError(res, 404, "Rota não encontrada.");
}

function staticHandler(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    sendError(res, 405, "Método não permitido.");
    return;
  }

  const file = staticFiles.get(url.pathname);
  if (!file) {
    sendError(res, 404, "Arquivo não encontrado.");
    return;
  }

  const absolute = path.join(ROOT, file);
  fs.readFile(absolute, (erro, content) => {
    if (erro) {
      console.error("Erro ao ler arquivo estático:", erro.message);
      sendError(res, 500, "Erro interno.");
      return;
    }

    const types = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".png": "image/png",
    };
    setSecurityHeaders(res);
    res.writeHead(200, {
      "Content-Type": types[path.extname(file)] || "application/octet-stream",
      "Content-Length": content.length,
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(req.method === "HEAD" ? undefined : content);
  });
}

const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  } catch {
    sendError(res, 400, "URL inválida.");
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    apiHandler(req, res, url);
  } else {
    staticHandler(req, res, url);
  }
});

server.on("clientError", (erro, socket) => {
  console.error("Erro de conexão:", erro.message);
  socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
});

server.listen(PORT, HOST, () => {
  console.log(`Servidor seguro em http://${HOST}:${PORT}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
