# ጉርሻ — የምግብ ቤት ድረ-ገጽ (Next.js 14)
Frontend + Backend (API routes) ሁሉም በ Next.js።

## መጀመር
    npm install
    npm run dev        # http://localhost:3000
- አስተዳዳሪ፦ /admin  (ነባሪ የይለፍ ቃል `admin123` — `.env.local` ውስጥ ይቀይሩ)
- ዳታ፦ `data/db.json` (ምናሌ እና ትዕዛዞች)። ለ production (Vercel) ዳታቤዝ (Postgres/Supabase) ይጠቀሙ፤ `lib/db.js` ብቻ ይቀይሩ።

## ባህሪያት
ምናሌ በምድብ፣ ቅርጫት እና ትዕዛዝ (መውሰድ/ማድረስ)፣ ዋጋ በሰርቨር ይሰላል፣ አስተዳዳሪ፦ ትዕዛዝ ሁኔታ፣ ምናሌ መጨመር/ዋጋ/ማብቃት/መሰረዝ።
