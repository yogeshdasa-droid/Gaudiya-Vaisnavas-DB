// something asked to an open app (CDP): node ev.mjs <port> "<js expression>"   e.g. build_verse_index, in LEEME.md of the workshop
const [port, js] = process.argv.slice(2); const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((p) => p.type === "page"); const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: js, awaitPromise: true, returnByValue: true } })); setTimeout(() => { console.log("sin respuesta"); process.exit(1); }, 600000);
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === 1) { console.log(JSON.stringify(d.result?.result?.value ?? d.result)); process.exit(0); } };
