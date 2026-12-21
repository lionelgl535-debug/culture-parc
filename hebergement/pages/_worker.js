// Public Pages gateway. The cinema application keeps the current calendar,
// artwork, receipts and payment provider configuration on its original host.
const cinema = "https://culture-parc-mfoa-cinema.lilac-basil-2353.chatgpt.site";
const pages = new Set(["/", "/programme", "/connexion"]);
const publicFiles = new Set([
  "/logo.jpg", "/bienvenue.jpg", "/cinema-hd.webp", "/cinema-placeholder.svg",
  "/programme.jpeg", "/operateurs.png", "/favicon.svg", "/dm-sans.woff2",
  "/oswald.woff2", "/anton.woff2"
]);

function refuse(status) {
  return new Response(null, {status, headers: {"Cache-Control":"no-store"}});
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    const read = request.method === "GET" || request.method === "HEAD";
    if (path === "/dashboard" || path === "/connexion/ventes") {
      return Response.redirect(new URL("/connexion", url.origin).href, 302);
    }
    // The login provider owns the session. Never proxy authentication, an
    // identity header, a callback code or an administrator's cookies.
    if (path === "/signin-with-chatgpt" && read) {
      return Response.redirect(cinema + "/signin-with-chatgpt?return_to=%2Fconnexion", 302);
    }
    const tickets = path === "/api/billets";
    const account = path === "/api/compte";
    const asset = publicFiles.has(path) || /^\/villes\/[A-Z]{2}\.json$/.test(path) ||
      /^\/(?:_next\/static|posters|bandeaux)\/[\w./-]+$/.test(path);
    if (!pages.has(path) && !asset && !tickets && !account && path !== "/api/affiches") return refuse(404);
    if (account && (read || url.search)) return refuse(405);
    if (!read && !((tickets || account) && request.method === "POST")) return refuse(405);
    const headers = new Headers();
    for (const key of ["accept","accept-language","rsc","next-router-state-tree","next-router-prefetch","next-url"]) {
      const value = request.headers.get(key);
      if (value) headers.set(key, value);
    }
    if (tickets) {
      const key = request.headers.get("x-cinema-key");
      if (key && /^[a-f0-9]{64}$/.test(key)) headers.set("X-Cinema-Key",key);
    }
    if (!read) {
      if ((tickets && !headers.has("X-Cinema-Key")) || request.headers.get("origin") !== url.origin) return refuse(403);
      if (!request.headers.get("content-type")?.startsWith("application/json")) return refuse(415);
      if (Number(request.headers.get("content-length")) > (account ? 1024 : 16384)) return refuse(413);
      headers.set("Content-Type","application/json");
    }
    try {
      const response = await fetch(cinema + path + url.search, {
        method: request.method, headers, redirect: "manual", body: read ? undefined : request.body
      });
      if (response.status >= 300 && response.status < 400) return refuse(502);
      const output = new Headers();
      for (const key of ["Content-Type","Content-Language","Content-Security-Policy","Link","X-Robots-Tag","Vary"]) {
        const value = response.headers.get(key);
        if (value) output.set(key,value);
      }
      output.set("X-Content-Type-Options","nosniff");
      output.set("Referrer-Policy","same-origin");
      output.set("Cache-Control",asset && response.ok ? response.headers.get("cache-control") || "public, max-age=300" : "private, no-store");
      return new Response(response.body,{status:response.status,headers:output});
    } catch {
      return new Response("Billetterie momentanément indisponible. Veuillez réessayer.", {
        status:503,headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"}
      });
    }
  }
};
