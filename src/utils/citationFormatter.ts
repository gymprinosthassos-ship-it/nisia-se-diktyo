import type { HistoricalEntry } from '../types/database.types';
import type { Language } from '../data/translations';

/**
 * Generates a standardized Europeana-style bibliographic citation string
 * for a student-curated historical entry.
 */
export function formatArchivalCitation(entry: HistoricalEntry, language: Language = 'el'): string {
  const school = entry.school?.name || (language === 'en' ? 'Inter-School Digital History Lab' : 'Διασχολικό Εργαστήριο Τοπικής Ιστορίας');
  const team = entry.team?.name ? ` (${entry.team.name})` : '';
  const primarySource = entry.sources?.[0];
  const holder = primarySource?.origin_holder || (language === 'en' ? 'Local Archival Collection' : 'Τοπικό Ιστορικό Αρχείο');
  const licence = primarySource?.licence_type || (language === 'en' ? 'Educational Public Domain' : 'Εκπαιδευτικό Δημόσιο Κτήμα');

  if (language === 'en') {
    return `${school}${team}, "${entry.title}" (${entry.date_display}), Source Holder: ${holder} [${licence}], Islands in Network: Thassos & Crete (19th c.), 2026–2027.`;
  }

  return `${school}${team}, «${entry.title}» (${entry.date_display}), Φορέας Πηγής: ${holder} [${licence}], Διασχολικό Εργαστήριο «Νησιά σε Δίκτυο: Θάσος & Κρήτη (19ος αι.)», 2026–2027.`;
}
