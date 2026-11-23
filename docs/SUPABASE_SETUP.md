# Supabase Migration & Setup Guide (ወደ Supabase መቀየር)

ይህ መመሪያ ONCO PERSONAL OS ዳታቤዙን ከ local SQLite ወደ **Supabase (PostgreSQL)** እንዴት እንደምትቀይሩ ያብራራል።

---

## 1. Supabase ላይ አዲስ Project መክፈት (Create Supabase Project)
1. ወደ [supabase.com](https://supabase.com) ይሂዱና Login / Sign up ያድርጉ።
2. **"New Project"** የሚለውን ይጫኑ።
3. Project Name (ለምሳሌ `onco-personal-os`)፣ Database Password እና Region ይምረጡ።
4. **"Create new project"** ይጫኑና እስኪዘጋጅ ጥቂት ሰከንድ ይጠብቁ።

---

## 2. የዳታቤዝ Schema መጫን (Run Schema SQL)
1. በግራ በኩል ካለው ሜኑ **SQL Editor** የሚለውን ይምረጡ።
2. **"New query"** የሚለውን ይጫኑ።
3. በፕሮጀክቱ ውስጥ የሚገኘውን [`backend/supabase_schema.sql`](file:///c:/Users/Min/OneDrive/AppData/Skrivbord/onco-personal-os/backend/supabase_schema.sql) ፋይል ኮፒ አድርገው በሙሉ በ SQL Editor ውስጥ paste ያድርጉ።
4. **"Run"** የሚለውን አረንጓዴ ቁልፍ ይጫኑ።
5. ሁሉም 14 ሰንጠረዦች (Tables) እና የ Row Level Security (RLS) ፖሊሲዎች ወዲያውኑ ይፈጠራሉ።

---

## 3. የ API Keys ማግኘትና በ .env ውስጥ መመዝገብ (Get Supabase Keys)
1. በ Supabase Dashboard ወደ **Project Settings (የማርሽ ምልክት) -> API** ይሂዱ።
2. የሚከተሉትን ሁለት መረጃዎች ኮፒ ያድርጉ:
   - **Project URL** (ለምሳሌ: `https://xyzcompany.supabase.co`)
   - **service_role secret key** (ይህ ሰርቨር backend ሙሉ ዳታውን እንዲያነብ እና እንዲጽፍ ያደርገዋል)
3. በ [`backend/.env`](file:///c:/Users/Min/OneDrive/AppData/Skrivbord/onco-personal-os/backend/.env) ፋይል ውስጥ ያስገቡ:
   ```env
   SUPABASE_URL=https://your-project-id.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
   ```

---

## 4. Backend ማስነሳት (Start Backend)
```powershell
cd backend
npm start
```
ወይም ለ development (auto-reload):
```powershell
npm run dev
```

የሞባይል አፑ (`mobile/`) ከዚህ backend ጋር ያለምንም ችግር በቀጥታ ማመሳከር (Sync) ማድረግ ይችላል።
