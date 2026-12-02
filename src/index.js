const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=UTF-8", "cache-control": "no-store" }
});

function normalizeText(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 100);
}

function mapRow(row, queryNormalized) {
  const normalized = row.marca_normalizada || normalizeText(row.marca);
  return {
    marca: row.marca || "",
    numero: row.numero || "",
    classe: row.classe || "Não informada",
    tipo_match: normalized === queryNormalized ? "exata" : "prefixo"
  };
}

async function searchD1(db, query, classe) {
  const params = [`${query}%`];
  let sql = `
    SELECT marca, marca_normalizada, numero, classe
    FROM marcas
    WHERE marca_normalizada LIKE ?
  `;

  if (classe) {
    sql += " AND (',' || replace(coalesce(classe, ''), ' ', '') || ',') LIKE ?";
    params.push(`%,${classe},%`);
  }

  sql += `
    ORDER BY CASE WHEN marca_normalizada = ? THEN 0 ELSE 1 END,
             marca_normalizada ASC
    LIMIT 101
  `;
  params.push(query);

  const result = await db.prepare(sql).bind(...params).all();
  return (result.results || []).map(row => mapRow(row, query));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/status") {
      return json({
        ok: true,
        database: Boolean(env.DB),
        external_source: false,
        search_mode: "normalized_prefix",
        data_note: "A base histórica precisa ser importada e validada."
      });
    }

    if (url.pathname === "/api/marcas") {
      const rawQuery = String(url.searchParams.get("q") || "").trim();
      const query = normalizeText(rawQuery);
      const classe = String(url.searchParams.get("classe") || "").trim();

      if (query.length < 2) {
        return json({ ok: false, error: "Digite pelo menos 2 caracteres." }, 400);
      }
      if (!env.DB) {
        return json({ ok: false, error: "Banco de dados não configurado." }, 503);
      }

      try {
        const rows = await searchD1(env.DB, query, classe);
        const hasMore = rows.length > 100;
        const results = rows.slice(0, 100);
        const exact = results.filter(row => row.tipo_match === "exata");
        const prefix = results.filter(row => row.tipo_match === "prefixo");

        return json({
          ok: true,
          query: rawQuery,
          normalized_query: query,
          source: "database",
          total: results.length,
          has_more: hasMore,
          exact,
          prefix,
          results
        });
      } catch (error) {
        return json({
          ok: false,
          error: "Não foi possível consultar o banco de dados.",
          detail: String(error?.message || error)
        }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
