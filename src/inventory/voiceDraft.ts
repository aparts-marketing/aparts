export type VoiceKey =
  "name" | "category" | "retail" | "wholesale" | "purchase" | "qty" | "limit";
export type Draft = Partial<Record<VoiceKey, string>>;
export const labels: Record<VoiceKey, string> = {
  name: "Product name",
  category: "Category",
  retail: "Retail price",
  wholesale: "Wholesale price",
  purchase: "Purchase price",
  qty: "Opening stock",
  limit: "Low stock threshold",
};
const aliases: Record<VoiceKey, string> = {
  name: "product name|product|name|പ്രോഡക്റ്റ് പേര്|പേര്|പേരാണ്",
  category: "category|കാറ്റഗറി|വിഭാഗം",
  retail:
    "retail|selling|retail price|selling price|price|വില|റീട്ടെയിൽ പ്രൈസ്|റീട്ടെയിൽ റേറ്റ്|വിൽപ്പന വില|വില്പന വില|റീട്ടെയിൽ|റീട്ടെയ്ൽ|റീട്ടെയില്‍|റീട്ടെയിൽ വില",
  wholesale:
    "whole sale|wholesale|wholesale price|wholesale rate|ഹോൾസെയിൽ വില|ഹോൾസെയിൽ റേറ്റ്|ഹോൾസെയിൽ|ഹോൾസെയ്ൽ|ഹോൾ സെയിൽ|മൊത്തവില",
  purchase:
    "purchase|cost|purchase price|cost price|പർച്ചേസ് വില|പർച്ചേസ് റേറ്റ്|വാങ്ങിയ വില|പർച്ചേസ്|കോസ്റ്റ്",
  qty: "opening stock|quantity|stock|qty|എണ്ണം|സ്റ്റോക്ക്|സ്റ്റോക്കിൽ|ക്വാണ്ടിറ്റി",
  limit:
    "low stock threshold|low stock|threshold|minimum stock|limit|ലോ സ്റ്റോക്ക്|ലോ സ്റ്റോക്ക് ലിമിറ്റ്|പരിധി|മിനിമം സ്റ്റോക്ക്",
};
const keys = Object.keys(labels) as VoiceKey[];
const marker = new RegExp(
  "(^|[\\s,;:।])(" +
    keys
      .map((k) => aliases[k])
      .join("|")
      .split("|")
      .sort((a, b) => b.length - a.length)
      .join("|") +
    ")(?=$|[\\s:₹,=\\d])",
  "giu",
);
const numbers: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twenty: 20,
  fifty: 50,
  hundred: 100,
  thousand: 1000,
};
"പൂജ്യം ഒന്ന് രണ്ട് മൂന്ന് നാല് അഞ്ച് ആറ് ഏഴ് എട്ട് ഒൻപത് പത്ത് പതിനൊന്ന് പന്ത്രണ്ട് പതിമൂന്ന് പതിനാല് പതിനഞ്ച് പതിനാറ് പതിനേഴ് പതിനെട്ട് പത്തൊൻപത് ഇരുപത്"
  .split(" ")
  .forEach((word, i) => (numbers[word] = i));
Object.assign(numbers, {
  ഒരു: 1,
  രണ്ടു: 2,
  മൂന്നു: 3,
  അഞ്ചു: 5,
  പത്തു: 10,
  മുപ്പത്: 30,
  നാൽപത്: 40,
  അമ്പത്: 50,
  അറുപത്: 60,
  എഴുപത്: 70,
  എൺപത്: 80,
  തൊണ്ണൂറ്: 90,
  നൂറ്: 100,
  ഇരുനൂറ്: 200,
  മുന്നൂറ്: 300,
  നാനൂറ്: 400,
  അഞ്ഞൂറ്: 500,
  അറുനൂറ്: 600,
  എഴുനൂറ്: 700,
  എണ്ണൂറ്: 800,
  തൊള്ളായിരം: 900,
  ആയിരം: 1000,
});
function clean(s: string) {
  return s
    .trim()
    .replace(/^[,:=;\s]+|[.,;।?!\s]+$/gu, "")
    .trim();
}
export function valueOf(key: VoiceKey, s: string) {
  const text = clean(
    s
      .normalize("NFC")
      .replace(/[൦-൯]/gu, (d) => String(d.charCodeAt(0) - 3430)),
  );
  if (key === "name" || key === "category")
    return text && text.length <= (key === "name" ? 160 : 80)
      ? text
      : undefined;
  const count = key === "qty" || key === "limit";
  const raw = text
    .toLowerCase()
    .replace(/^(?:(?:price|rate|വില|റേറ്റ്|is|rs\.?|inr|₹)\s*)+/u, "")
    .replace(
      /\s*(?:pieces?|pcs?|units?|പീസ്|പീസുകൾ|എണ്ണം|രൂപ|rupees?|ആണ്|ഉണ്ട്|ഉണ്ട്\.)[\s.]*$/u,
      "",
    )
    .trim();
  const n = Object.hasOwn(numbers, raw) ? String(numbers[raw]) : raw;
  if (
    !(count ? /^\d+$/ : /^\d+(?:\.\d{1,2})?$/).test(n) ||
    Number(n) > (count ? 2147483647 : 999999999.99)
  )
    return;
  return String(Number(n));
}
export function extractVoice(text: string, owner: boolean) {
  let input = text
    .normalize("NFC")
    .replace(/[൦-൯]/gu, (d) => String(d.charCodeAt(0) - 3430))
    .replace(/(\d),(?=\d{3}\b)/g, "$1");
  // A trailing piece count may come before the next labelled field.
  if (!/(?:stock|qty|quantity|എണ്ണം|സ്റ്റോക്ക്)/iu.test(input)) {
    input = input.replace(
      /(^|[\s,])([0-9]+|[\p{L}\p{M}]+)\s+(?:pieces?|pcs?|പീസ്|പീസുകൾ)(?=$|[\s.,])/iu,
      (all, space, n) => (valueOf("qty", n) ? space + "stock " + n : all),
    );
  }
  const hits = Array.from(input.matchAll(marker));
  const draft: Draft = {};
  const doubts = new Set<VoiceKey>();
  const prefix = clean(input.slice(0, hits[0]?.index ?? input.length));
  if (
    prefix &&
    !/^[\d₹.,\s]+$/.test(prefix) &&
    !/\d+\s*(?:pieces?|pcs?|പീസ്|രൂപ)/i.test(prefix)
  )
    draft.name = valueOf("name", prefix);
  for (const [i, hit] of hits.entries()) {
    const key = keys.find((k) =>
      aliases[k].split("|").includes(hit[2].toLowerCase()),
    )!;
    if (!owner && (key === "purchase" || key === "limit")) continue;
    const v = valueOf(
      key,
      input.slice(
        hit.index! + hit[0].length,
        hits[i + 1]?.index ?? input.length,
      ),
    );
    if (!v || (draft[key] !== undefined && draft[key] !== v)) doubts.add(key);
    else draft[key] = v;
  }
  if (!draft.name) doubts.add("name");
  if (!draft.qty) doubts.add("qty");
  if (!draft.retail && !draft.wholesale) doubts.add("retail");
  for (const k of doubts) delete draft[k];
  return { draft, questions: [...doubts] };
}

// Treat model output as an untrusted draft. Never prefill a disputed value.
export function googleDraft(
  fields: Draft,
  uncertain: string[],
  owner: boolean,
) {
  const draft: Draft = {};
  const doubts = new Set<VoiceKey>();
  for (const key of Object.keys(labels) as VoiceKey[]) {
    if (!owner && (key === "purchase" || key === "limit")) continue;
    const raw = fields[key];
    if (uncertain.includes(key)) {
      doubts.add(key);
      continue;
    }
    if (!raw) continue;
    const v = typeof raw === "string" ? valueOf(key, raw) : undefined;
    if (v === undefined) doubts.add(key);
    else draft[key] = v;
  }
  if (!draft.name) doubts.add("name");
  if (!draft.qty) doubts.add("qty");
  if (!draft.retail && !draft.wholesale && !doubts.has("wholesale"))
    doubts.add("retail");
  return { draft, questions: [...doubts] };
}
