import { tools, toolPath, toolResult } from "./tools.mjs";

const context = document.modelContext ?? navigator.modelContext;
if (typeof context?.registerTool === "function") {
  const registration = new AbortController();
  // BFCache restores the same document and its registrations.
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) registration.abort();
  });
  for (const tool of tools) {
    try {
      await context.registerTool({
        ...tool,
        async execute(args) {
          const path = toolPath(tool.name, args);
          if (!path) return toolResult({ error: "Invalid tool arguments." }, true);
          try {
            const response = await fetch(path);
            return toolResult(await response.json(), !response.ok);
          } catch {
            return toolResult({ error: "VNciv data is temporarily unavailable." }, true);
          }
        },
      }, { signal: registration.signal });
    } catch (error) {
      console.warn(`WebMCP could not register ${tool.name}`, error);
    }
  }
}
