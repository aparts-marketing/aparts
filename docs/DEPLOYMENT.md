# പ്രവർത്തിപ്പിക്കലും വിന്യാസവും

ഇപ്പോൾ പ്രാദേശികമായി പ്രവർത്തിപ്പിക്കാൻ [README](../README.md) കാണുക. `npm run build` കഴിഞ്ഞ് `npm run preview` ഉപയോഗിച്ച് `dist/` പരിശോധിക്കാം. വികസന സെർവറും പ്രിവ്യൂവും വ്യത്യസ്ത വിലാസങ്ങളായതിനാൽ ഡെമോ ഡാറ്റ പങ്കിടില്ല.

## Vercel

പ്രോജക്ടിന്റെ പ്രധാന ഫോൾഡറിൽ നിന്ന് Node.js 24 ഉപയോഗിച്ച് `npm run build` പ്രവർത്തിപ്പിക്കുക. Vite ബിൽഡിന്റെ ഔട്ട്പുട്ട് `dist` ആണ്. സാമ്പിൾ ഡാറ്റ മാത്രം ഉപയോഗിക്കുക. രഹസ്യങ്ങളും സ്വകാര്യ ഫോട്ടോകളും ഉൾപ്പെടുത്തരുത്.

നിലവിലുള്ള ഫയലുകൾ Vercel നേരിട്ട് നൽകും. മറ്റ് പാതകൾക്ക് [vercel.json](../vercel.json) വഴി `/index.html` ലഭിക്കും. ബ്രൗസറിലെ വിലാസം മാറാതെ React Router അതത് പേജ് തുറക്കും. Cloudflare Pages-ൽ ഇതേ ആവശ്യത്തിന് `public/_redirects` ഉപയോഗിക്കുന്നു.

വിന്യാസത്തിനു ശേഷം പുതിയ ടാബിൽ `/inventory/new` നേരിട്ട് തുറന്ന് റിഫ്രഷ് ചെയ്യുക. രണ്ടു തവണയും അതേ വിലാസത്തിൽ **Add Product** ഫോമിലെ **Product Name** കാണണം. `/prototype.html` തുറക്കുമ്പോൾ പഴയ പ്രോട്ടോടൈപ്പ് ലഭിക്കണം. പ്രാദേശിക Vite പ്രിവ്യൂവിൽ മാത്രം പരീക്ഷിച്ചാൽ Vercel ക്രമീകരണം ഉറപ്പാക്കാനാവില്ല.

## Cloudflare Workers

[Voice assistant](VOICE_PRODUCTS.md) സേവനത്തിന് worker/index.mjs, AI, ASSETS bindings, /api/product-voice റൂട്ട് എന്നിവ wrangler.jsonc-ൽ ഉൾപ്പെടുത്തിയിട്ടുണ്ട്. ബിൽഡ് ചെയ്യുമ്പോൾ VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY എന്നിവയിൽനിന്ന് dist/voice-settings.json ഉണ്ടാകും. ഇവ ബ്രൗസറിനുള്ള പൊതുവിവരങ്ങളാണ്. രഹസ്യ കീ ചേർക്കരുത്. ഓഡിയോ അയയ്ക്കാൻ സ്വന്തം സൈറ്റിൽ മൈക്കിന് അനുമതി വേണം.

Git repository-യുടെ root, production branch `main`, build command `npm run build`, deploy command `npx wrangler deploy` ഉപയോഗിക്കുക. Worker പേര് `aparts`. `wrangler.jsonc`-ൽ `dist` static assets directory-യും SPA fallback-ഉം സജ്ജീകരിച്ചിട്ടുണ്ട്. Wrangler custom build വീണ്ടും build ചെയ്ത് `scripts/prepareWorkersAssets.mjs` വഴി `dist/_redirects` നീക്കം ചെയ്യുന്നു; Pages-ന് `public/_redirects` മാറ്റമില്ല. Cloudflare error 100324 (redirect loop) ഒഴിവാക്കാനാണ് ഇത്. Node 24-ൽ `tests/workersAssets.test.ts` വിജയിച്ചു; പൂർണ്ണ suite-ഉം live deployment-ഉം വീണ്ടും പരിശോധിക്കണം.
