# APARTS Marketing

വീട്ടുപകരണങ്ങളുടെ സ്പെയർ പാർട്സ് കടയ്ക്കായി തയ്യാറാക്കിയ മൊബൈൽ ഇൻവെന്ററി, ബില്ലിങ് പ്രോട്ടോടൈപ്പ്. ഇംഗ്ലീഷ് ഇന്റർഫേസിൽ കടയുടമയ്ക്ക് 16 സാമ്പിൾ ഉൽപ്പന്നങ്ങൾ ഉപയോഗിച്ച് ആദ്യ ഘട്ടം പരീക്ഷിക്കാം.

**യഥാർഥ ഇടപാടുകൾക്ക് ഉപയോഗിക്കരുത്.** ഈ ഡെമോയിൽ ലോഗിനോ ക്ലൗഡ് ബാക്കപ്പോ ഇല്ല. ഒരേ ബ്രൗസറിലെ ഒരേ വിലാസത്തിൽ മാത്രം വിവരങ്ങൾ നിലനിൽക്കും. യഥാർഥ ഫോട്ടോകൾ, ഉപഭോക്തൃ വിവരങ്ങൾ, പാസ്‌വേഡുകൾ എന്നിവ ചേർക്കരുത്.

## പ്രവർത്തിപ്പിക്കാൻ

Node.js 24, npm എന്നിവ ഉപയോഗിച്ച് പ്രോജക്ടിന്റെ പ്രധാന ഫോൾഡറിൽ പ്രവർത്തിപ്പിക്കുക.

```sh
npm ci
npm run dev
```

ടെർമിനലിൽ കാണുന്ന വിലാസം Chrome-ൽ തുറക്കുക. API കീയും പണമടയ്ക്കേണ്ട സേവനങ്ങളും ആവശ്യമില്ല. ആദ്യ പരീക്ഷണത്തിന് [ഉപയോഗക്രമം](docs/USER_GUIDE.md) വായിക്കുക.

## പരിശോധന

- `npm test` ബിസിനസ് നിയമങ്ങൾ പരിശോധിക്കും.
- `npm run build` TypeScript പരിശോധിച്ച് വിതരണത്തിനുള്ള ഫയലുകൾ `dist/`-ൽ സൃഷ്ടിക്കും.
- `npm run test:ui` ആ ബിൽഡ് വീണ്ടും തയ്യാറാക്കി Chromium-ൽ പരീക്ഷിക്കും. [വിശദാംശങ്ങൾ](docs/TESTING.md).

## റൂട്ടിങ്ങും പ്രിവ്യൂ പേജുകളും

- `/` — Phase 04.1–04.6 ഹോം സ്ക്രീൻ (IST ആശംസ, `Quick Actions`, പങ്കിട്ട പ്രൈവസി ടോഗിളുള്ള `Today's Summary`, `Low Stock Alerts`, `Recent Transactions`, സ്കെലിറ്റണുകൾ & പിശക് അതിരുകൾ) & React Router ആപ്പ് ഷെൽ (23 റൂട്ടുകൾ + `/inventory/:sku` + 404; Cloudflare Pages-ന് `public/_redirects`).
- `/inventory` — Phase 05.1 ഇൻവെന്ററി പേജ് ലേഔട്ട് (സ്റ്റിക്കി തിരച്ചിൽ, കാറ്റഗറി ചിപ്പുകൾ, List/Grid സ്വിച്ചർ, `?filter=stock-alerts` ഏകീകരണം, താൽക്കാലിക വരികൾ).
- `/prototype.html` — പഴയ Dexie ഇൻവെന്ററി/ബില്ലിങ് പ്രോട്ടോടൈപ്പ് (സംരക്ഷിച്ചിരിക്കുന്നു).
- ഡെവലപ്മെന്റ്-മാത്രമായ പ്രിവ്യൂ റൂട്ടുകൾ (`npm run dev`-ൽ മാത്രം): `/dev/design-system`, `/dev/logo-concepts`, `/dev/logo-final`, `/dev/branding`.
- സ്റ്റാൻഡ്‌അലോൺ റഫറൻസ് HTML പേജുകൾ: `/design-system.html`, `/logo-concepts.html`, `/logo-final.html`, `/branding.html`, `/layout.html`.

## രേഖകൾ

- [ആവശ്യകതകളും നിർദേശിച്ച രൂപകൽപ്പനയും v3](docs/Requirements.md) · [Word പകർപ്പ്](docs/APARTS_Requirements_v3.docx)
- [സൗകര്യങ്ങൾ](docs/FEATURES.md) · [ബിസിനസ് നിയമങ്ങൾ](docs/BUSINESS_LOGIC.md) · [തീരുമാനങ്ങൾ](docs/DECISIONS.md)
- [സാങ്കേതിക ഘടന](docs/ARCHITECTURE.md) · [ഡാറ്റ](docs/DATABASE.md) · [API](docs/API.md) · [അനുമതികൾ](docs/PERMISSIONS.md)
- [വിന്യാസം](docs/DEPLOYMENT.md) · [പരിമിതികൾ](docs/KNOWN_ISSUES.md) · [അടുത്ത ഘട്ടങ്ങൾ](docs/ROADMAP.md)
- [വികസന നിർദേശങ്ങൾ](AGENTS.md) · [മാറ്റങ്ങൾ](CHANGELOG.md)

കടയുടമ മൊബൈൽ പ്രവർത്തനക്രമം വിലയിരുത്തിയ ശേഷം മാത്രമേ ബാക്കെൻഡ് വികസിപ്പിക്കൂ.
