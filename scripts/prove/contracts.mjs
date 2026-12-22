// Contracts are comments, so they read the same in every language and need no build step:
//
//   /* @prove name: what it means     <!-- @prove ... -->     // @prove ...
//    * forall --chic-space            values to prove it for (all of them, not samples)
//    * scheme dark                    CSS colors only: prove one scheme instead of both
//    * requires 0px < var(--chic-space)
//    * ensures var(--chic-space-1) < var(--chic-space-2)
//    */
//
// A clause may wrap onto the next line. Conditions use the language's own expressions.
const comments = {
  css: /\/\*(?!!)([\s\S]*?)\*\//g,
  html: /<!--([\s\S]*?)-->/g,
  js: /((?:^[ \t]*\/\/.*\n)+)/gm,
};

export function readContracts(source, language) {
  const contracts = [];
  for (const [, body] of source.matchAll(comments[language])) {
    if (!body.includes("@prove")) continue;
    let contract;
    let clause;
    for (const raw of body.split("\n")) {
      const line = raw.replace(/^\s*(\/\/|\*)?\s*/, "").trim();
      const start = line.match(/^@prove\s+([\w-]+)(?::\s*(.*))?$/);
      const keyword = line.match(/^(forall|scheme|requires|ensures)\s+(.*)$/);
      if (start) {
        contract = { name: start[1], about: start[2] ?? "", clauses: [] };
        contracts.push(contract);
        clause = undefined;
      } else if (!contract || !line) continue;
      else if (keyword) {
        clause = { kind: keyword[1], text: keyword[2] };
        contract.clauses.push(clause);
      } else if (clause) clause.text += ` ${line}`;
      else contract.about += ` ${line}`;
    }
    if (!contract) throw new Error(`Malformed @prove comment: ${body.trim().slice(0, 80)}`);
  }
  for (const contract of contracts) {
    const texts = (kind) => contract.clauses.filter((c) => c.kind === kind).map((c) => c.text);
    contract.forall = texts("forall").flatMap((text) => text.split(/\s*,\s*/));
    contract.schemes = texts("scheme");
    contract.requires = texts("requires");
    contract.ensures = texts("ensures");
    delete contract.clauses;
    if (!contract.ensures.length)
      throw new Error(`${contract.name}: nothing to prove (no ensures)`);
  }
  return contracts;
}
