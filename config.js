/* Réglages de Xool. La clé ci-dessous est la clé « publique » (sb_publishable…) : elle peut être dans le site.
   Ne mets JAMAIS ici la clé secrète (secret / service_role) ni le mot de passe de la base. */
window.XOOL_CONFIG = {
  supabaseUrl: 'https://vmiqcdozdmwklltbhcem.supabase.co',   // ex. https://abcdefgh.supabase.co
  supabaseKey: 'sb_publishable_KWzgcFMvsrs9JX7WpRttAg_uaWELpYJ'    // ex. sb_publishable_xxxxxxxx
};
/* Paiement des abonnements (numéros du propriétaire de Xool) */
window.XOOL_CONFIG.ownerName = 'EL THIAM';
window.XOOL_CONFIG.payWave = '70 744 19 20';
window.XOOL_CONFIG.payOM = '78 659 22 14';
window.XOOL_CONFIG.ownerWhatsapp = '221786592214'; // WhatsApp qui reçoit les « J'ai payé »
