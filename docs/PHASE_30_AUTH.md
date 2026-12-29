# Phase 30 — Supabase Auth

1. Supabase → Authentication → Users-ൽ ഉടമയുടെ സ്ഥിരീകരിച്ച ഇമെയിൽ നോക്കി UID പകർത്തുക. പൊതു സൈൻ അപ്പ് ഓഫ് ചെയ്യുക.
2. [Owner SQL](../supabase/bootstrap-owner.sql) തുറന്ന് OWNER_UID എന്നതിനുപകരം ആ UID നൽകുക. ഒറ്റ ഉദ്ധരണികൾ നിലനിർത്തുക. SQL Editor-ൽ പ്രവർത്തിപ്പിക്കുക. ഫലത്തിൽ Shop Owner, owner, true കാണണം.
3. Cloudflare Pages-ലെ പ്രോജക്റ്റിൽ Settings → Variables and Secrets → Production തുറക്കുക. VITE_AUTH_MODE എന്നതിന് supabase നൽകുക. VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY എന്നിവയ്ക്ക് Supabase Connect പേജിലെ മൂല്യങ്ങൾ നൽകുക. ഈ പതിപ്പ് GitHub-ൽ എത്തിയ ശേഷം പുതിയ build നടത്തുക.
4. Supabase Authentication → URL Configuration-ൽ Site URL ആയി ആപ്പിന്റെ HTTPS വിലാസവും Redirect URLs-ൽ അതേ വിലാസത്തിന്റെ അവസാനം /reset-password ചേർത്തും നൽകുക.
5. ലോഗിൻ ചെയ്ത് Reports തുറക്കുക. റീലോഡ് ചെയ്യുക. പ്രൊഫൈലിൽ നിന്ന് ലോഗൗട്ട് ചെയ്ത് വീണ്ടും പ്രവേശിക്കുക. Forgot password ലിങ്ക് സ്വന്തം ഇമെയിലിൽ പരീക്ഷിക്കുക.

VITE_AUTH_MODE ഒഴിവാക്കിയാൽ പഴയ ഡെമോ പ്രവർത്തിക്കും. supabase മോഡിൽ സജീവമായ profiles രേഖ ആവശ്യമുണ്ട്. അതിലെ admin എന്നത് ജീവനക്കാരനാണ്. ജീവനക്കാരനെ ചേർക്കാൻ സ്ഥിരീകരിച്ച Auth UID ഉപയോഗിച്ച് Table Editor-ൽ profiles രേഖ ചേർക്കുക. role ആയി admin, active ആയി true, display_name ആയി ജീവനക്കാരന്റെ പേര് നൽകുക. ആദ്യ Owner-നുള്ള SQL ജീവനക്കാർക്ക് ഉപയോഗിക്കരുത്.

ആപ്പ് തുറക്കുമ്പോൾ പ്രൊഫൈൽ പരിശോധിക്കാൻ ഇന്റർനെറ്റ് വേണം. സൈൻ ഇൻ ചെയ്ത വിൻഡോയിൽ സെഷൻ കാലാവധി വരെ ഓഫ്ലൈനിൽ തുടരാം. ഈ ഘട്ടത്തിൽ ഇൻവെന്ററി, ബില്ലുകൾ, സ്റ്റാഫ് മാനേജ്മെന്റ് സ്ക്രീൻ എന്നിവ ബ്രൗസറിലെ ഡെമോ ഡാറ്റ ഉപയോഗിക്കുന്നു. യഥാർഥ രേഖകൾ ചേർക്കുന്നതിനു മുമ്പ് ഓരോ അക്കൗണ്ടിന്റെയും കാഷ് വേർതിരിക്കുകയും ബിസിനസ് പ്രവർത്തനങ്ങൾ സെർവറുമായി ബന്ധിപ്പിക്കുകയും വേണം.
