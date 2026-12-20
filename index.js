import { createBareServer } from "@tomphttp/bare-server-node";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { uvPath } from "@titaniumnetwork-dev/ultraviolet";
import { dynamicPath } from "@nebula-services/dynamic";
import express from "express";

const routes = [
	["/", "index"],
	["/math", "games"],
	["/physics", "apps"],
	["/settings", "settings"]
];

const navItems = [
	["/", "Home"],
	["/math", "Study"],
	["https://arrowtv.net/", "Tools"],
	["/settings", "Settings"]
];

const bare = createBareServer("/bare/");
const app = express();

/**
 * The bundled bare server (@tomphttp/bare-server-node 2.0.1) opens its outbound
 * requests with `setHost: false` and only forwards the headers listed in
 * x-bare-headers, so proxied sites never receive a Host header. Cloudflare and
 * nginx answer that with a bare "400 Bad Request", which is why searching
 * (DuckDuckGo, Brave, Bing) failed while some plain URL browsing still worked.
 *
 * Every bare request rebuilds its header list from x-bare-headers, so adding the
 * target's own host there makes BareServer.forwardRequest send a correct Host.
 */
function addHostHeader(req) {
	const target = req.headers["x-bare-url"];
	if (!target) return;

	let host;
	try {
		host = new URL(target).host;
	} catch {
		return; // Malformed target: let the bare server report it.
	}

	let extra = {};
	try {
		extra = JSON.parse(req.headers["x-bare-headers"] || "{}");
	} catch {
		return; // Malformed header JSON: let the bare server report it.
	}
	if (typeof extra !== "object" || extra === null) return;
	if ("host" in extra || "Host" in extra) return;

	extra.host = host;
	req.headers["x-bare-headers"] = JSON.stringify(extra);
}

app.set("view engine", "ejs")

app.use(express.static("./public"));
app.use("/uv/", express.static(uvPath));
app.use("/dynamic/", express.static(dynamicPath))

/**
 * Ultraviolet 2.0.0 rewrites `import("./chunk.js")` into
 * `__uv.rewriteImport(<module url>, "./chunk.js")`, but rewriteImport(specifier, base)
 * takes the specifier first. The call therefore resolves to the module's own URL
 * instead of the chunk, so any lazily loaded route (e.g. CineLite's watch page)
 * fails to import and the app crashes with a React "element type is invalid" error.
 *
 * Serve the stock handler with a wrapper that spots the swapped call and passes
 * the arguments in the order rewriteImport expects.
 */
const uvHandlerPatch = `
;(function () {
	var uv = self.__uv;
	if (!uv || typeof uv.rewriteImport !== "function" || uv.rewriteImport.__shuttlePatched) return;
	var original = uv.rewriteImport;
	var patched = function (a, b, meta) {
		// The rewriter always emits (module url, specifier); rewriteImport wants (specifier, base).
		if (typeof a === "string" && /^https?:\\/\\//i.test(a) && typeof b === "string") {
			return original.call(uv, b, a, meta);
		}
		return original.call(uv, a, b, meta);
	};
	patched.__shuttlePatched = true;
	uv.rewriteImport = patched;
})();
`;

app.get("/uv-patch/handler.js", (_, res) => {
	res.type("application/javascript");
	res.send(readFileSync(join(uvPath, "uv.handler.js"), "utf8") + uvHandlerPatch);
});

for (const [path, page] of routes) {
	app.get(path, (_, res) => res.render("layout", {
		path,
		navItems,
		page
	}));
}

app.use((_, res) => res.status(404).render("404"));

const httpServer = createServer();

httpServer.on("request", (req, res) => {
	if (bare.shouldRoute(req)) {
		addHostHeader(req);
		bare.routeRequest(req, res);
	} else app(req, res);
});

httpServer.on("error", (err) => console.log(err));
httpServer.on("upgrade", (req, socket, head) => {
	if (bare.shouldRoute(req)) {
		addHostHeader(req);
		bare.routeUpgrade(req, socket, head);
	} else socket.end();
});

httpServer.listen({ port: process.env.PORT || 8080 }, () => {
	const addr = httpServer.address();
	console.log(`\x1b[42m\x1b[1m shuttle\n Port: ${addr.port}\x1b[0m`);
});
