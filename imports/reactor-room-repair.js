(async () => {
  if (!game.user.isGM || game.system.id !== "swade") {
    throw new Error("Run this as a GM in the SWADE world.");
  }
  const scene = game.scenes.get("BQhnC0H3MQEtxcHl");
  if (!scene || scene.name !== "Reactor Room") throw new Error("Could not find Reactor Room.");

  const expected = new Map([
    ["SHKw6POHlObfz8AG", new Set(["IsSDAVzfPISZD7Xp", "lwX86rMe3UoJMr4O", "XCxPudjjpVAL56fb", "FL5EQqXAOVV9coBm", "AcMqqRGXMA4crSZt", "TWEbrceKTc0P1GrD", "BKFG2CdX8ncqlAtq"])],
    ["0jUATDb6FJoDDr4I", new Set(["POT8zTYYf8VLFna1", "fYOCKqkqUmrNVa4A", "xxPd5EmnpLNEo4yL", "E0UZD6qb4ZvwlIyB", "AcMqqRGXMA4crSZt", "TWEbrceKTc0P1GrD"])],
    ["ZfHT77tqKjSTTiz0", new Set(["20bD8RrrEqdaYXIZ", "iUEr8eMkuhEIGYTh", "5xUsmKNIZia9hZJi", "rz0NPmMeoL4ZBoZK", "y8wZpi8Q5vmwRpGx", "AcMqqRGXMA4crSZt", "TWEbrceKTc0P1GrD"])]
  ]);
  const broken = (item, ids) => ids.has(item._id) && (
    item.type === "condition" || item.type === "melee"
    || (item._id === "BKFG2CdX8ncqlAtq" && item.system?.damage === "[object Object]")
  );
  const backup = [], changes = [];
  let total = 0;
  for (const [id, ids] of expected) {
    const source = scene.tokens.get(id)?.toObject();
    if (!source || source.actorLink || !Array.isArray(source.delta?.items)) {
      throw new Error("An affected token is missing or its data has changed. Nothing was modified.");
    }
    const items = source.delta.items;
    const kept = items.filter(item => !broken(item, ids));
    if (kept.length === items.length) continue;
    backup.push(source);
    total += items.length - kept.length;
    changes.push({_id: id, "delta.items": kept});
  }
  if (!total) return console.log("Reactor Room has no remaining records that match these errors.");
  if (!await foundry.applications.api.DialogV2.confirm({
    window: {title: "Repair Reactor Room"},
    content: `<p>Remove ${total} invalid items from ${changes.length} tokens? This downloads a backup first and keeps the tokens' other items and effects.</p>`,
    rejectClose: false
  })) return;
  foundry.utils.saveDataToFile(JSON.stringify({scene: scene.id, tokens: backup}, null, 2),
    "application/json", "reactor-room-tokens-before-repair.json");
  const updated = await scene.updateEmbeddedDocuments("Token", changes);
  const remaining = [...expected].flatMap(([id, ids]) =>
    (scene.tokens.get(id)?.toObject().delta?.items ?? []).filter(item => broken(item, ids)));
  if (updated.length !== changes.length || remaining.length) {
    throw new Error("Foundry did not finish the repair. Keep the downloaded backup.");
  }
  ui.notifications.info(`Reactor Room repaired. Removed ${total} invalid item records.`);
})();
