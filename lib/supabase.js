import { createClient } from "@supabase/supabase-js";

const getSupabase = () =>
  createClient(
    "https://nangxwmjehrvvzpgzpye.supabase.co",
    "sb_publishable_dpXd7p0vKIJXJIoH1v7Fcg_CftKWpCG"
  );

export default getSupabase();
export { getSupabase };
