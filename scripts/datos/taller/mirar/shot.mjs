// node shot.mjs <out.png> [js to run first] [wait ms]
import fs from "node:fs";
const [out, js = "", wait = "900"] = process.argv.slice(2);
const page = (await (await fetch("http://127.0.0.1:9333/json")).json()).find((p) => p.type === "page"), ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r)); let n = 0;
const send = (method, params = {}) => new Promise((res) => { const k = ++n, h = (m) => { const d = JSON.parse(m.data); if (d.id === k) { ws.removeEventListener("message", h); res(d.result ?? d.error); } }; ws.addEventListener("message", h); ws.send(JSON.stringify({ id: k, method, params })); });
if (js) { const r = await send("Runtime.evaluate", { expression: js, awaitPromise: true, returnByValue: true }); console.log(JSON.stringify(r.result?.value ?? r.exceptionDetails ?? r.result).slice(0, 3000)); }
await new Promise((r) => setTimeout(r, +wait));
if (out !== "-") { const s = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(out, Buffer.from(s.data, "base64")); }
ws.close(); process.exit(0);
