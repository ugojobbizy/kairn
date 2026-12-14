// Liens globaux du site. Modifie ici pour mettre à jour partout.
export const BOOKING_URL = 'https://calendly.com/contact-kairnagency/30min';
export const CONTACT_EMAIL = 'contact@kairnagency.com';
// Version des CGV de /cgv (src/legal.jsx), enregistrée avec chaque commande comme preuve d'acceptation.
// À changer en même temps que le texte et sa date, au format AAAA-MM-JJ.
export const CGV_VERSION = '2026-12-14';
// Téléphone d'Ugo : src/lib/phone.jsx (affiché seulement après un clic, demande du 18/11/2026).

// Numéro WhatsApp au format international, chiffres seulement (ex. 33612345678). Vide = onglet masqué.
export const WHATSAPP_NUMBER = '33781274179';
export const whatsappUrl = (text = 'Bonjour, je souhaite échanger sur un projet.') =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
