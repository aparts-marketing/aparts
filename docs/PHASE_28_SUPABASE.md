# Phase 28 — Supabase സജ്ജീകരണം

APARTS-ന്റെ React + Vite ആപ്പിൽ `@supabase/supabase-js` ഉപയോഗിക്കുന്ന ബ്രൗസർ ക്ലയന്റ് `src/supabase/client.ts`-ൽ ഉണ്ട്. ഭാവിയിലെ Supabase Auth ഉപയോഗത്തിൽ SDK ബ്രൗസറിലെ സെഷൻ കൈകാര്യം ചെയ്യും. നിലവിലെ ലോഗിനും ഡാറ്റയും ഇപ്പോഴും ബ്രൗസറിലെ ഡെമോയാണ്.

## ലോക്കൽ കോൺഫിഗറേഷൻ

`.env.example` പകർത്തി `.env.local` ഉണ്ടാക്കുക. Supabase Dashboard-ലെ **Connect** വിഭാഗത്തിൽ നിന്ന് Project URL ഉം publishable key ഉം എടുക്കുക.

| Variable | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_` എന്നതിൽ തുടങ്ങുന്ന key |

Vite ഈ variables ബ്രൗസറിന് ലഭ്യമാക്കുന്നതിനാൽ database password, secret key, `service_role` key എന്നിവ ഇവിടെ ചേർക്കരുത്. `.env.local` Git അവഗണിക്കും.

```sh
npm run check:supabase
npm run build
```

ആദ്യ കമാൻഡ് Supabase Auth-ന്റെ settings endpoint-ലേക്ക് ഒരു read-only request അയക്കുന്നു. അത് വിജയിച്ചാൽ endpoint ഉം publishable key ഉം എത്തുന്നുണ്ടെന്ന് സ്ഥിരീകരിക്കാം. ഡാറ്റാബേസിലെ പട്ടികകളോ access rules ഓ ഈ പരിശോധന പരിശോധിക്കില്ല. ഈ workspace-ൽ Supabase വിലാസത്തിലേക്കുള്ള HTTPS tunnel പ്രോക്സി തടഞ്ഞു. നെറ്റ്‌വർക്ക് ലഭ്യമായിടത്ത് കമാൻഡ് വീണ്ടും പ്രവർത്തിപ്പിക്കാം.

Cloudflare Pages-ന് വേണ്ടി ഇതേ രണ്ടു variables പ്രോജക്റ്റിന്റെ **Settings → Variables and Secrets** എന്നതിൽ നൽകി അടുത്ത build പ്രവർത്തിപ്പിക്കുക. Phase 29-ൽ ഡാറ്റാബേസ് പട്ടികകളും RLS നയങ്ങളും സജ്ജീകരിച്ച ശേഷം സാമ്പിൾ ഡാറ്റയിൽ വായനയും എഴുത്തും പരിശോധിക്കാം.
