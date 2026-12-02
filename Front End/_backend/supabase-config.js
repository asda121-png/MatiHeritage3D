/**
 * Supabase browser config — paste keys from Dashboard → Project Settings → API
 * The anon key is safe to use in the browser (RLS protects your data).
 */
window.MATI_SUPABASE_CONFIG = {
  enabled: true,
  url: "https://cicrbvjykbsyptivlvzi.supabase.co",
  anonKey: "sb_publishable_c6mccdd4Csf9m3q2PfoPMA_qxIthnhn",
  useSupabaseAuth: true,
  /** Set true after enabling Google provider in Supabase Auth */
  googleSignInEnabled: true,
  /** Public URL after Pylon.glb is in Storage → heritage-models → pylon/Pylon.glb */
  pylonModelUrl:
    "https://cicrbvjykbsyptivlvzi.supabase.co/storage/v1/object/public/heritage-models/pylon/Pylon.glb",
  /** Public login destination after email confirmation. */
  emailConfirmationRedirect: "https://matiheritage3d.netlify.app/login",
};
