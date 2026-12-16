import { ChaniaLighthouseIcon } from './ChaniaLighthouseIcon';
import React, { useState, useEffect } from 'react';
import { 
  Building, 
  Users, 
  GraduationCap, 
Anchor, 
  ScrollText, 
  MonitorPlay, 
  MapPin, 
  Sparkles, 
  ArrowRight,
  ArrowDown,
  Layers,
  GitMerge,
  Globe,
  BookOpen,
  Ship,
  Landmark,
  Lightbulb,
  UserCheck,
  CheckCircle2,
  Edit3,
  X,
  Plus,
  Trash2,
  UserPlus,
  FolderPlus,
  ShieldCheck,
  Lock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { Team } from '../types/database.types';
import { islandParticipantsData, type IslandParticipants } from '../data/participantsData';
import type { Language } from '../data/translations';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

interface ProjectIdentityViewProps {
  teams: Team[];
  language?: Language;
  onNavigateToTab: (tab: 'timeline' | 'map' | 'teams' | 'teachers') => void;
}

export const ProjectIdentityView: React.FC<ProjectIdentityViewProps> = ({ onNavigateToTab, language = 'el' }) => {
  const isEn = language === 'en';
  // Αρχική κατάσταση με ανάγνωση από localStorage ως γρήγορη προσωρινή μνήμη
  const [participants, setParticipants] = useState<IslandParticipants[]>(() => {
    try {
      const saved = localStorage.getItem('nisia_participants_data_v4');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // fallback
    }
    return islandParticipantsData;
  });

  const [isEditingNames, setIsEditingNames] = useState<boolean>(false);
  const [editSchoolId, setEditSchoolId] = useState<'school-prinos' | 'school-chania'>('school-prinos');
  const [tempParticipants, setTempParticipants] = useState<IslandParticipants[]>(participants);
  const [saveNotification, setSaveNotification] = useState<string>('');

  // Κατάσταση 3 αναπτυσσόμενων μερών αρχικής σελίδας (Accordion)
  const [openSections, setOpenSections] = useState<{
    part1: boolean;
    part2: boolean;
    part3: boolean;
  }>({
    part1: false, // Συνεπτυγμένο με βελάκι προς τα κάτω για μηδενικό scroll
    part2: false,
    part3: false
  });

  const toggleSection = (section: 'part1' | 'part2' | 'part3') => {
    setOpenSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };


  const [securityPin, setSecurityPin] = useState<string>('');
    const [pinError, setPinError] = useState<string>('');
  

  // Αυτόματη ανάκτηση συμμετεχόντων από τη ζωντανή βάση δεδομένων Supabase
  useEffect(() => {
    async function fetchLiveParticipants() {
      if (!isSupabaseConfigured()) return;
      try {
        const { data, error } = await supabase
          .from('project_participants')
          .select('*');

        if (!error && data && data.length > 0) {
          const formatted: IslandParticipants[] = data.map((row: any) => ({
            schoolId: row.school_id,
            island: row.island,
            schoolName: row.school_name,
            region: row.region,
            teachers: row.teachers || [],
            teams: row.teams || []
          }));
          const sorted = formatted.sort((a, b) => (a.schoolId === 'school-prinos' ? -1 : (b.schoolId === 'school-prinos' ? 1 : 0)));
          setParticipants(sorted);
          try {
            localStorage.setItem('nisia_participants_data_v4', JSON.stringify(formatted));
          } catch {
            // ignore
          }
        }
      } catch (err) {
        console.error('Error fetching participants from Supabase:', err);
      }
    }

    fetchLiveParticipants();
  }, []);

  const handleOpenEdit = (schoolId: 'school-prinos' | 'school-chania') => {
    setEditSchoolId(schoolId);
    setTempParticipants(JSON.parse(JSON.stringify(participants)));
    setSecurityPin('');
    setPinError('');
    setIsEditingNames(true);
  };

  const handleSaveEdit = async () => {
    if (securityPin.trim() !== '64010') {
      setPinError('Λάθος κωδικός ασφαλείας! Παρακαλώ εισάγετε τον έγκυρο κωδικό.');
      return;
    }
    setPinError('');
    setParticipants(tempParticipants);
    setIsEditingNames(false);

    // Αποθήκευση τοπικά
    try {
      localStorage.setItem('nisia_participants_data_v4', JSON.stringify(tempParticipants));
    } catch {
      // ignore
    }

    // Ζωντανή αποθήκευση στη βάση Supabase (για όλους τους χρήστες)
    if (isSupabaseConfigured()) {
      try {
        const payload = tempParticipants.map(item => ({
          id: item.schoolId,
          school_id: item.schoolId,
          island: item.island,
          school_name: item.schoolName,
          region: item.region,
          teachers: item.teachers,
          teams: item.teams,
          updated_at: new Date().toISOString()
        }));

        const { error } = await supabase
          .from('project_participants')
          .upsert(payload);

        if (error) {
          console.error('Error saving participants to Supabase:', error);
          setSaveNotification('Αποθηκεύτηκε τοπικά (σφάλμα δικτύου)');
        } else {
          setSaveNotification('Οι αλλαγές αποθηκεύτηκαν ζωντανά στη βάση δεδομένων!');
        }
      } catch (err) {
        console.error('Supabase save error:', err);
        setSaveNotification('Αποθηκεύτηκε τοπικά');
      }
    } else {
      setSaveNotification('Οι αλλαγές αποθηκεύτηκαν!');
    }

    
    setTimeout(() => setSaveNotification(''), 4000);
  };

  const handleResetDefaults = async () => {
    const pin = window.prompt('Εισάγετε τον Κωδικό Ασφαλείας για επαναφορά στις αρχικές ρυθμίσεις:');
    if (pin !== '64010') {
      alert('Λάθος κωδικός ασφαλείας! Η επαναφορά ακυρώθηκε.');
      return;
    }
    if (window.confirm('Είστε σίγουροι ότι θέλετε επαναφορά στις αρχικές ρυθμίσεις;')) {
      setParticipants(islandParticipantsData);
      localStorage.removeItem('nisia_participants_data_v4');
      setIsEditingNames(false);

      if (isSupabaseConfigured()) {
        try {
          const payload = islandParticipantsData.map(item => ({
            id: item.schoolId,
            school_id: item.schoolId,
            island: item.island,
            school_name: item.schoolName,
            region: item.region,
            teachers: item.teachers,
            teams: item.teams,
            updated_at: new Date().toISOString()
          }));
          await supabase.from('project_participants').upsert(payload);
          setSaveNotification('Έγινε επαναφορά στις αρχικές ρυθμίσεις στη βάση!');
          setTimeout(() => setSaveNotification(''), 4000);
        } catch (err) {
          console.error('Reset error:', err);
        }
      }
    }
  };

    // --- Χειριστές Διαχείρισης Εκπαιδευτικών ---
  const handleAddTeacher = () => {
    setTempParticipants(prev => {
      const copy: IslandParticipants[] = JSON.parse(JSON.stringify(prev));
      const target = copy.find(p => p.schoolId === editSchoolId);
      if (target) {
        target.teachers.push({
          name: '',
          role: 'Συντονιστής Εκπαιδευτικός'
        });
      }
      return copy;
    });
  };

  const handleRemoveTeacher = (tIdx: number) => {
    setTempParticipants(prev => {
      const copy: IslandParticipants[] = JSON.parse(JSON.stringify(prev));
      const target = copy.find(p => p.schoolId === editSchoolId);
      if (target && target.teachers.length > 1) {
        target.teachers.splice(tIdx, 1);
      }
      return copy;
    });
  };

  const handleTeacherChange = (tIdx: number, field: 'name' | 'role', value: string) => {
    setTempParticipants(prev => {
      const copy: IslandParticipants[] = JSON.parse(JSON.stringify(prev));
      const target = copy.find(p => p.schoolId === editSchoolId);
      if (target && target.teachers[tIdx]) {
        target.teachers[tIdx][field] = value;
      }
      return copy;
    });
  };

  // --- Χειριστές Διαχείρισης Ομάδων ---
  const handleAddTeam = () => {
    setTempParticipants(prev => {
      const copy: IslandParticipants[] = JSON.parse(JSON.stringify(prev));
      const target = copy.find(p => p.schoolId === editSchoolId);
      if (target) {
        const isThassos = editSchoolId === 'school-prinos';
        const nextNum = target.teams.length + 1;
        const wingCode = isThassos ? (nextNum <= 4 ? 'Α' : 'Β') : 'Γ';
        const wingTitle = isThassos 
          ? (nextNum <= 4 ? 'ΠΤΕΡΥΓΑ Α — ΑΡΧΕΙΑΚΗ ΕΡΕΥΝΑ' : 'ΠΤΕΡΥΓΑ Β — ΨΗΦΙΑΚΗ ΔΗΜΙΟΥΡΓΙΑ')
          : 'ΠΤΕΡΥΓΑ Γ — ΧΑΝΙΑ';
        target.teams.push({
          wing: wingCode as any,
          wingTitle,
          code: `${wingCode}${nextNum}`,
          name: `Νέα Μαθητική Ομάδα ${wingCode}${nextNum}`,
          students: ["(1) Νέος Μαθητής", "(2) Νέος Μαθητής"]
        });
      }
      return copy;
    });
  };

  const handleRemoveTeam = (tmIdx: number) => {
    if (!window.confirm('Είστε σίγουροι ότι θέλετε να διαγράψετε αυτή την ομάδα;')) return;
    setTempParticipants(prev => {
      const copy: IslandParticipants[] = JSON.parse(JSON.stringify(prev));
      const target = copy.find(p => p.schoolId === editSchoolId);
      if (target && target.teams.length > 1) {
        target.teams.splice(tmIdx, 1);
      }
      return copy;
    });
  };

  const handleTeamMetaChange = (tmIdx: number, field: 'code' | 'name', value: string) => {
    setTempParticipants(prev => {
      const copy: IslandParticipants[] = JSON.parse(JSON.stringify(prev));
      const target = copy.find(p => p.schoolId === editSchoolId);
      if (target && target.teams[tmIdx]) {
        target.teams[tmIdx][field] = value;
      }
      return copy;
    });
  };

  // --- Χειριστές Διαχείρισης Μαθητών μέσα σε Ομάδα ---
  const handleAddStudent = (tmIdx: number) => {
    setTempParticipants(prev => {
      const copy: IslandParticipants[] = JSON.parse(JSON.stringify(prev));
      const target = copy.find(p => p.schoolId === editSchoolId);
      if (target && target.teams[tmIdx]) {
        target.teams[tmIdx].students.push('');
      }
      return copy;
    });
  };

  const handleRemoveStudent = (tmIdx: number, sIdx: number) => {
    setTempParticipants(prev => {
      const copy: IslandParticipants[] = JSON.parse(JSON.stringify(prev));
      const target = copy.find(p => p.schoolId === editSchoolId);
      if (target && target.teams[tmIdx] && target.teams[tmIdx].students.length > 1) {
        target.teams[tmIdx].students.splice(sIdx, 1);
      }
      return copy;
    });
  };

  const handleStudentChange = (tmIdx: number, sIdx: number, value: string) => {
    setTempParticipants(prev => {
      const copy: IslandParticipants[] = JSON.parse(JSON.stringify(prev));
      const target = copy.find(p => p.schoolId === editSchoolId);
      if (target && target.teams[tmIdx]) {
        target.teams[tmIdx].students[sIdx] = value;
      }
      return copy;
    });
  };

  const [bulkModeMap, setBulkModeMap] = useState<Record<string, boolean>>({});
  const toggleBulkMode = (code: string) => {
    setBulkModeMap(prev => ({ ...prev, [code]: !prev[code] }));
  };

  const handleBulkStudentsChange = (tmIdx: number, text: string) => {
    const list = text.split(',').map(s => s.trim()).filter(Boolean);
    setTempParticipants(prev => {
      const copy: IslandParticipants[] = JSON.parse(JSON.stringify(prev));
      const target = copy.find(p => p.schoolId === editSchoolId);
      if (target && target.teams[tmIdx]) {
        target.teams[tmIdx].students = list;
      }
      return copy;
    });
  };

  // Διασφαλίζουμε ότι η Θάσος είναι πάντα στα αριστερά (1η) και τα Χανιά στα δεξιά (2α)
  const orderedParticipants = [...participants].sort((a, b) => (a.schoolId === 'school-prinos' ? -1 : (b.schoolId === 'school-prinos' ? 1 : 0)));

  
  const getTeamDisplayName = (code: string, isThassos: boolean, defaultName: string) => {
    if (!isEn) return defaultName;
    if (isThassos) {
      switch (code) {
        case 'Α1': return 'Society & Everyday Life in Thassos';
        case 'Α2': return 'Muhammad Ali & Thassos';
        case 'Α3': return 'Architecture & Monuments of Thassos';
        case 'Α4': return 'Economy & Maritime Trade of Thassos';
        case 'Β1': return 'Digital Archive & Interactive Timeline';
        case 'Β2': return 'Interactive Maritime Cartography & GIS';
        case 'Β3': return 'Oral History & Local Community Memory';
        case 'Β4': return 'Documentary Film & Digital Dissemination';
        default: return defaultName;
      }
    } else {
      switch (code) {
        case 'Α1': return 'Port of Chania & Egyptian Lighthouse';
        case 'Α2': return 'Mustafa Naili Pasha & Egyptian Administration';
        case 'Α3': return 'Economy, Olive Oil Trade & Agrarian Reform';
        case 'Α4': return 'Archival Sources of GAK Chania & Records';
        case 'Β1': return 'Digital Cartography of Egyptian Crete';
        case 'Β2': return 'Venetian & Egyptian Monuments of Chania';
        case 'Β3': return 'Photographic & Video Archiving';
        case 'Β4': return 'Oral Traditions & Living Memory';
        default: return defaultName;
      }
    }
  };

  const currentEditIsland = tempParticipants.find(p => p.schoolId === editSchoolId);

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-8 space-y-12">
      {/* Toast Notification */}
      {saveNotification && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-bold animate-bounce">
          <CheckCircle2 className="w-4 h-4" />
          <span>{saveNotification}</span>
        </div>
      )}

      {/* Λωρίδα Γρήγορης Επισκόπησης (Museum Highlights Strip) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 -mt-2">
        <div className="museum-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#0b1d3a] text-[#e5c17b] flex items-center justify-center shrink-0 shadow-sm">
            <Anchor className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#855c1f]">
              {isEn ? '2 Partner Islands' : '2 Νησιά σε Διάλογο'}
            </div>
            <div className="text-sm sm:text-base font-serif font-bold text-[#0b1d3a] truncate">
              {isEn ? 'Thassos ⟷ Crete' : 'Θάσος ⟷ Κρήτη'}
            </div>
          </div>
        </div>

        <div className="museum-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#0b1d3a] text-[#e5c17b] flex items-center justify-center shrink-0 shadow-sm">
            <ScrollText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#855c1f]">
              {isEn ? 'Historical Era' : 'Ιστορική Περίοδος'}
            </div>
            <div className="text-sm sm:text-base font-serif font-bold text-[#0b1d3a] truncate">
              {isEn ? '19th c. Mediterranean' : '19ος αι. • Μεχμέτ Αλή'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateToTab('map')}
          className="museum-card rounded-2xl p-4 flex items-center gap-3.5 text-left hover:-translate-y-0.5 cursor-pointer group"
        >
          <div className="w-11 h-11 rounded-xl bg-[#d4a853] text-[#08162c] flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition">
            <Globe className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#855c1f]">
              {isEn ? 'Maritime Atlas' : 'Θαλάσσιος Άτλας'}
            </div>
            <div className="text-sm sm:text-base font-serif font-bold text-[#0b1d3a] group-hover:text-[#a9792b] transition truncate">
              {isEn ? 'Interactive Map →' : 'Διαδραστικός Χάρτης →'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToTab('timeline')}
          className="museum-card rounded-2xl p-4 flex items-center gap-3.5 text-left hover:-translate-y-0.5 cursor-pointer group"
        >
          <div className="w-11 h-11 rounded-xl bg-[#102a4c] text-[#e5c17b] flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#855c1f]">
              {isEn ? 'Chronicle' : 'Χρονικό Τεκμηρίων'}
            </div>
            <div className="text-sm sm:text-base font-serif font-bold text-[#0b1d3a] group-hover:text-[#a9792b] transition truncate">
              {isEn ? 'Timeline View →' : 'Ιστορικό Χρονολόγιο →'}
            </div>
          </div>
        </button>
      </div>

      {/* Αναλυτική Περιγραφή Ταυτότητας Έργου — Εκδοτικό Πλαίσιο */}
      <div className="museum-card max-w-5xl mx-auto rounded-3xl p-6 sm:p-10 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#0b1d3a] via-[#d4a853] to-[#0b1d3a]" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-5 mb-6 border-b border-[#e5dac7]">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-[#0b1d3a] text-[#e5c17b] flex items-center justify-center shadow-sm">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#a9792b] block">
                {isEn ? 'PROJECT MANIFESTO' : 'ΤΑΥΤΟΤΗΤΑ & ΣΚΟΠΟΣ ΕΡΓΑΣΤΗΡΙΟΥ'}
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold font-serif text-[#0b1d3a] tracking-tight leading-tight">
                {isEn ? 'Project Identity & Overview' : 'Η ταυτότητα του έργου'}
              </h2>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f8eed8] text-[#855c1f] border border-[#e5c17b]/60 text-xs font-semibold self-start sm:self-center">
            <span>2026 – 2027</span>
          </span>
        </div>

        <div className="space-y-4 text-slate-700 text-base sm:text-[18px] leading-[1.8] font-serif text-justify">
          <p>
            {isEn 
              ? 'The Inter-School Digital Local History Lab, bringing together the student history research teams of the Junior High School of Prinos, Thassos, and the 3rd Senior High School of Chania, Crete, implements during the 2026–2027 academic year the digital humanities project entitled "Islands in Network – Thassos and Crete in the Ottoman Mediterranean of Muhammad Ali (19th c.)".'
              : 'Το Διασχολικό Εργαστήριο Ψηφιακής Τοπικής Ιστορίας, στο οποίο συνεργάζονται οι ομάδες Ιστορίας του Γυμνασίου Πρίνου Θάσου και του 3ου Γενικού Λυκείου Χανίων, υλοποιεί κατά το σχολικό έτος 2026–2027 το πρόγραμμα Ψηφιακής Ιστορίας με τίτλο «Νησιά σε δίκτυο – Θάσος και Κρήτη στην Οθωμανική Μεσόγειο του Μεχμέτ Αλή (19ος αι.)».'}
          </p>
          <p>
            {isEn
              ? 'At the heart of our historical inquiry lies the Mediterranean maritime space, specifically Thassos and Crete—two islands placed, during differing periods and under distinct historical conditions, within the sphere of Egyptian administration under Muhammad Ali Pasha during the 19th century.'
              : 'Στο επίκεντρο της ιστορικής μας έρευνας βρίσκεται ο μεσογειακός θαλάσσιος χώρος και ειδικότερα η Θάσος και η Κρήτη, δύο νησιά που βρέθηκαν, σε διαφορετικές περιόδους και υπό διαφορετικές συνθήκες, στη σφαίρα της αιγυπτιακής διοίκησης του Μεχμέτ Αλή κατά τον 19ο αιώνα.'}
          </p>
          <p>
            {isEn
              ? 'Through the examination of primary archival records, social history, architecture, material culture, and seafaring networks, secondary students explore the historical ties between the two islands, uncovering parallels, divergences, and institutional linkages across the Ottoman Mediterranean.'
              : 'Μέσα από τη μελέτη ιστορικών πηγών, της κοινωνίας, της αρχιτεκτονικής, του υλικού πολιτισμού και των μεσογειακών δικτύων, οι μαθητές διερευνούν τις ιστορικές συνδέσεις των δύο νησιών, αναζητώντας ομοιότητες, διαφορές και πιθανές διασυνδέσεις μέσα στο ευρύτερο πλαίσιο της Οθωμανικής Μεσογείου.'}
          </p>
          <p>
            {isEn
              ? 'Both school teams conduct localized research on their own islands, exchange historical findings, and collaborate to build a shared interactive platform showcasing student investigations, digitized archives, and creative digital outputs.'
              : 'Οι δύο σχολικές ομάδες εργάζονται στον δικό τους τόπο, ανταλλάσσουν ιστορικά ευρήματα και συνεργάζονται για τη δημιουργία ενός κοινού διαδραστικού ιστοτόπου, στον οποίο παρουσιάζονται τα αποτελέσματα της έρευνας και οι ψηφιακές δημιουργίες των μαθητών.'}
          </p>
          <blockquote className="mt-6 pl-5 py-3 pr-4 border-l-4 border-[#d4a853] bg-[#faf4e8]/80 rounded-r-2xl font-semibold text-[#0b1d3a] italic text-base sm:text-[19px]">
            {isEn
              ? 'Local island history meets the grand narrative of the Mediterranean, forged through cross-school collaboration, rigorous historical inquiry, and creative digital technologies.'
              : 'Η τοπική ιστορία συναντά τη μεγάλη ιστορία της Μεσογείου, μέσα από τη συνεργασία, την ιστορική έρευνα και τη δημιουργική αξιοποίηση των ψηφιακών τεχνολογιών.'}
          </blockquote>
        </div>
      </div>

      {/* ============================================================== */}
      {/* ΜΕΡΟΣ 1: ΤΑΥΤΟΤΗΤΑ ΕΡΓΟΥ & ΣΥΝΕΡΓΑΖΟΜΕΝΑ ΣΧΟΛΕΙΑ */}
      {/* ============================================================== */}
      <div className="museum-card rounded-3xl overflow-hidden">
        <button
          onClick={() => toggleSection('part1')}
          className="w-full text-left p-5 sm:p-6 bg-gradient-to-r from-[#faf4e8]/80 via-white to-white hover:from-[#f6ebd8]/80 transition flex items-center justify-between gap-4 select-none cursor-pointer"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#0b1d3a] text-[#e5c17b] border border-[#d4a853]/50 font-serif font-bold text-xl flex items-center justify-center shrink-0 shadow-md">
              01
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="px-2.5 py-0.5 rounded-full bg-[#f8eed8] text-[#855c1f] text-[10px] font-bold uppercase tracking-wider border border-[#e5c17b]/60">
                  {isEn ? 'PART 1' : 'ΜΕΡΟΣ 1'}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  {isEn ? 'Junior High School of Prinos, Thassos & 3rd Senior High School of Chania' : 'Γυμνάσιο Πρίνου Θάσου & 3ο ΓΕΛ Χανίων'}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#0b1d3a] leading-snug">
                {isEn ? 'Project Identity & Partner Schools' : 'Ταυτότητα Έργου & Συνεργαζόμενα Σχολεία'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className={`px-4 py-2 rounded-xl flex items-center gap-2 font-semibold text-xs sm:text-sm transition-all shadow-sm ${
              openSections.part1
                ? 'bg-[#0b1d3a] text-[#e5c17b] ring-2 ring-[#d4a853]/50'
                : 'bg-[#f8eed8] text-[#0b1d3a] border border-[#e5c17b]/70 hover:bg-[#efd9ad]'
            }`}>
              <span>{openSections.part1 ? (isEn ? "Collapse" : "Σύμπτυξη") : (isEn ? "Expand" : "Ανάπτυξη")}</span>
              {openSections.part1 ? (
                <ChevronUp className="w-4 h-4 text-[#e5c17b] stroke-[2.5]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#855c1f] stroke-[2.5]" />
              )}
            </div>
          </div>
        </button>

        {openSections.part1 && (
          <div className="p-5 sm:p-7 pt-4 border-t border-slate-100 space-y-6 animate-fadeIn">
            {/* Συνεργαζόμενα Σχολεία - Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Σχολείο 1: Γυμνάσιο Πρίνου */}
        <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/90 shadow-md hover:shadow-lg transition">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center shrink-0">
              <Anchor className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 text-blue-700 font-bold text-xs uppercase tracking-wider mb-1">
                <MapPin className="w-3.5 h-3.5" />
                <span>{isEn ? "NORTH AEGEAN • THASSOS" : "ΒΟΡΕΙΟ ΑΙΓΑΙΟ • ΘΑΣΟΣ"}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-slate-900">
                {isEn ? "Junior High School of Prinos, Thassos" : "Γυμνάσιο Πρίνου Θάσου"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEn ? "Prinos, Thassos (Eastern Macedonia & Thrace Region)" : "Πρίνος, Θάσος (Περιφέρεια Ανατολικής Μακεδονίας & Θράκης)"}
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-start gap-2 text-xs">
              <GraduationCap className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-800">{isEn ? "Supervising Teachers:" : "Συντονισμός Εκπαιδευτικών:"}</strong>
                <p className="text-slate-600 mt-0.5">
                  Στυλιανή Λεπίδα, Αναστάσιος Καλλίνικος, Φίλιππος Παπαγεωργίου, Χαλίλ Αλ Χανάκτε
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2 text-xs">
              <ScrollText className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-800">{isEn ? "Project Participation:" : "Συμμετοχή στο Έργο:"}</strong>
                <p className="text-slate-600 mt-0.5">
                  {isEn ? (
                    <>
                      <strong>Wing A (Archival Research) & Wing B (Digital Creation):</strong> 8 Student research sub-teams investigating primary sources, historical records, web dissemination, and multimedia assets.
                    </>
                  ) : (
                    <>
                      <strong>Α΄ Πτέρυγα (Αρχειακή Έρευνα) & Β΄ Πτέρυγα (Ψηφιακή Δημιουργία):</strong> 8 Μαθητικές υποομάδες έρευνας πηγών, ιστοσελίδας, αρχείων και παραγωγής.
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Σχολείο 2: 3ο ΓΕΛ Χανίων */}
        <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/90 shadow-md hover:shadow-lg transition">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center shrink-0">
              <ChaniaLighthouseIcon className="w-6 h-6 text-blue-700" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 text-amber-700 font-bold text-xs uppercase tracking-wider mb-1">
                <MapPin className="w-3.5 h-3.5" />
                <span>{isEn ? "SOUTH MEDITERRANEAN • CRETE" : "ΝΟΤΙΑ ΜΕΣΟΓΕΙΟΣ • ΚΡΗΤΗ"}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-slate-900">
                {isEn ? "3rd Senior High School of Chania" : "3ο Γενικό Λύκειο Χανίων"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEn ? "Chania, Crete (Region of Crete)" : "Χανιά, Κρήτη (Περιφέρεια Κρήτης)"}
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-start gap-2 text-xs">
              <GraduationCap className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-800">{isEn ? "Supervising Teachers:" : "Συντονισμός Εκπαιδευτικών:"}</strong>
                <p className="text-slate-600 mt-0.5">
                  {isEn ? "Lead coordinating educators of the 3rd Senior High School of Chania" : "Υπεύθυνοι καθηγητές & συντονιστές του 3ου ΓΕΛ Χανίων"}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2 text-xs">
              <MonitorPlay className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-800">{isEn ? "Project Participation:" : "Συμμετοχή στο Έργο:"}</strong>
                <p className="text-slate-600 mt-0.5">
                  {isEn ? (
                    <>
                      <strong>Collaborating School Unit of Crete:</strong> Parallel local research across the 4 established thematic pillars for the period of Egyptian rule in Crete (1830–1840).
                    </>
                  ) : (
                    <>
                      <strong>Συνεργαζόμενη Σχολική Μονάδα Κρήτης:</strong> Παράλληλη τοπική έρευνα στις 4 καθορισμένες θεματικές για την περίοδο της Αιγυπτιοκρατίας στην Κρήτη (1830–1840).
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* ΜΕΡΟΣ 2: ΤΑ ΤΡΙΑ ΣΤΑΔΙΑ ΤΗΣ ΕΡΕΥΝΗΤΙΚΗΣ ΔΙΑΔΙΚΑΣΙΑΣ */}
      {/* ============================================================== */}
      <div className="museum-card rounded-3xl overflow-hidden">
        <button
          onClick={() => toggleSection('part2')}
          className="w-full text-left p-5 sm:p-6 bg-gradient-to-r from-[#faf4e8]/80 via-white to-white hover:from-[#f6ebd8]/80 transition flex items-center justify-between gap-4 select-none cursor-pointer"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#0b1d3a] text-[#e5c17b] border border-[#d4a853]/50 font-serif font-bold text-xl flex items-center justify-center shrink-0 shadow-md">
              02
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="px-2.5 py-0.5 rounded-full bg-[#f8eed8] text-[#855c1f] text-[10px] font-bold uppercase tracking-wider border border-[#e5c17b]/60">
                  {isEn ? 'PART 2' : 'ΜΕΡΟΣ 2'}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  {isEn ? 'Methodology, Local Inquiry & Digital Hub' : 'Μεθοδολογία, Τοπική Έρευνα & Ψηφιακός Κόμβος'}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#0b1d3a] leading-snug">
                {isEn ? "The Three Stages of the Research Process" : "Τα Τρία Στάδια της Ερευνητικής Διαδικασίας"}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className={`px-4 py-2 rounded-xl flex items-center gap-2 font-semibold text-xs sm:text-sm transition-all shadow-sm ${
              openSections.part2
                ? 'bg-[#0b1d3a] text-[#e5c17b] ring-2 ring-[#d4a853]/50'
                : 'bg-[#f8eed8] text-[#0b1d3a] border border-[#e5c17b]/70 hover:bg-[#efd9ad]'
            }`}>
              <span>{openSections.part2 ? (isEn ? "Collapse" : "Σύμπτυξη") : (isEn ? "Expand" : "Ανάπτυξη")}</span>
              {openSections.part2 ? (
                <ChevronUp className="w-4 h-4 text-[#e5c17b] stroke-[2.5]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#855c1f] stroke-[2.5]" />
              )}
            </div>
          </div>
        </button>

        {openSections.part2 && (
          <div className="p-5 sm:p-7 pt-4 border-t border-slate-100 space-y-6 animate-fadeIn">
            {/* ============================================================== */}
      {/* ΤΑ ΤΡΙΑ ΣΤΑΔΙΑ ΤΗΣ ΕΡΕΥΝΗΤΙΚΗΣ ΔΙΑΔΙΚΑΣΙΑΣ */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl p-6 sm:p-9 border border-amber-200/90 shadow-md space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-50 text-amber-900 border border-amber-300 rounded-full text-xs font-bold uppercase tracking-wider">
            <Layers className="w-3.5 h-3.5 text-amber-700" />
            <span>{isEn ? "METHODOLOGY & RESEARCH DESIGN" : "ΜΕΘΟΔΟΛΟΓΙΑ & ΣΧΕΔΙΑΣΜΟΣ"}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900">
            {isEn ? "The Three Stages of the Research Process" : "Τα Τρία Στάδια της Ερευνητικής Διαδικασίας"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 font-serif">
            {isEn ? "How the two schools collaborate: from local primary source inquiry to shared digital synthesis" : "Πώς συνεργάζονται τα δύο σχολεία: από την τοπική έρευνα πηγών έως την κοινή ψηφιακή σύνθεση"}
          </p>
        </div>

        {/* Διάγραμμα 3 Σταδίων */}
        <div className="space-y-6">
          {/* 1ο ΣΤΑΔΙΟ */}
          <div className="relative bg-gradient-to-br from-amber-50/60 to-white border-2 border-amber-300/80 rounded-2xl p-6 sm:p-7 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-amber-200">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 font-black flex items-center justify-center text-sm shadow">
                  1
                </span>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-800 block">
                    {isEn ? "STAGE 1 | PARALLEL LOCAL INQUIRY" : "1ο ΣΤΑΔΙΟ | ΠΑΡΑΛΛΗΛΗ ΤΟΠΙΚΗ ΕΡΕΥΝΑ"}
                  </span>
                  <h3 className="text-lg sm:text-xl font-serif font-bold text-slate-900">
                    {isEn ? "Inquiry per School Unit" : "Έρευνα ανά Σχολική Μονάδα"}
                  </h3>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-amber-100/70 px-3 py-1.5 rounded-lg border border-amber-200 w-fit">
                <span>{isEn ? "Junior High School of Prinos • Thassos" : "Γυμνάσιο Πρίνου Θάσου • Θάσος"}</span>
                <span>⟷</span>
                <span>{isEn ? "3rd Senior High School of Chania • Crete" : "3ο ΓΕΛ Χανίων • Κρήτη"}</span>
              </div>
            </div>

            <p className="mt-4 text-xs sm:text-sm text-slate-700 italic font-serif">
              {isEn ? "Each school investigates its local heritage across four defined research themes, gathering, documenting, and interpreting primary historical sources." : "Κάθε σχολείο μελετά την ιστορία του τόπου του με βάση τις τέσσερις ήδη καθορισμένες θεματικές, συλλέγοντας, καταχωρώντας και τεκμηριώνοντας ιστορικές πηγές."}
            </p>

            {/* Οι 4 Καθορισμένες Θεματικές */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-5">
              <div className="bg-white p-4 rounded-xl border border-amber-200/80 shadow-sm flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-100 text-amber-800 shrink-0 mt-0.5">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                    {isEn ? "1. Society and Daily Life in Thassos/Crete" : "1. Κοινωνία και καθημερινή ζωή στη Θάσο/Κρήτη"}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {isEn ? "Investigating community structures, traditions, customs, and daily livelihoods during the 19th century." : "Αναζητούμε πληροφορίες για την κοινωνία, τις συνήθειες και τη ζωή των κατοίκων τον 19ο αιώνα."}
                  </p>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-amber-200/80 shadow-sm flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-100 text-amber-800 shrink-0 mt-0.5">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                    {isEn ? "2. Muhammad Ali and Thassos/Crete" : "2. Ο Μεχμέτ Αλής και η Θάσος/Κρήτη"}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {isEn ? "Examining Muhammad Ali’s institutional relation to the island, governance models, and waqf administrative rule." : "Μελετούμε τη σχέση του Μεχμέτ Αλή με το νησί, την εξουσία και τη διοίκηση."}
                  </p>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-amber-200/80 shadow-sm flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-100 text-amber-800 shrink-0 mt-0.5">
                  <Ship className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                    {isEn ? "3. Commerce, Harbors, and Maritime Networks" : "3. Εμπόριο, λιμάνια και μεσογειακά δίκτυα"}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {isEn ? "Tracing seafaring routes, coastal harbors, and Mediterranean trade connections between Thassos and Crete." : "Εξερευνούμε τις θαλάσσιες διαδρομές και τις εμπορικές συνδέσεις της Θάσου και της Κρήτης."}
                  </p>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-amber-200/80 shadow-sm flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-100 text-amber-800 shrink-0 mt-0.5">
                  <Landmark className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                    {isEn ? "4. Architecture and Material Culture" : "4. Αρχιτεκτονική και υλικός πολιτισμός"}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {isEn ? "Analyzing historic buildings, oil mills, defensive works, artifacts, and material traces of the past." : "Μελετούμε κτίρια, αντικείμενα και άλλα υλικά ίχνη του παρελθόντος."}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Βέλος Μετάβασης 1 -> 2 */}
          <div className="flex justify-center -my-2">
            <div className="w-8 h-8 rounded-full bg-amber-200/80 border border-amber-400 text-amber-900 flex items-center justify-center shadow-sm">
              <ArrowDown className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>

          {/* 2ο ΣΤΑΔΙΟ */}
          <div className="relative bg-gradient-to-br from-blue-50/60 to-white border-2 border-blue-300/80 rounded-2xl p-6 sm:p-7 shadow-sm">
            <div className="flex items-center gap-3 pb-3 border-b border-blue-200">
              <span className="w-9 h-9 rounded-xl bg-blue-600 text-white font-black flex items-center justify-center text-sm shadow">
                2
              </span>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-blue-900 block">
                  {isEn ? "STAGE 2 | CROSS-SYNTHESIS & COMPARATIVE INQUIRY" : "2ο ΣΤΑΔΙΟ | ΚΟΙΝΗ ΣΥΝΘΕΣΗ ΚΑΙ ΣΥΓΚΡΙΣΗ"}
                </span>
                <h3 className="text-lg sm:text-xl font-serif font-bold text-slate-900">
                  {isEn ? "Cross-School Synthesis of Archival Findings" : "Συνάντηση των Ευρημάτων των Δύο Σχολείων"}
                </h3>
              </div>
            </div>
            <div className="mt-4 flex items-start gap-3">
              <div className="p-2 rounded-lg bg-blue-100 text-blue-800 shrink-0 mt-0.5">
                <GitMerge className="w-5 h-5" />
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-serif">
                {isEn ? "Students contrast research results per theme, identifying parallels, divergent trajectories, and historical connections to forge joint conclusions." : "Οι μαθητές αντιπαραβάλλουν τα αποτελέσματα ανά θεματική, εντοπίζουν ομοιότητες, διαφορές και ιστορικές συνδέσεις και διαμορφώνουν κοινά συμπεράσματα."}
              </p>
            </div>
          </div>

          {/* Βέλος Μετάβασης 2 -> 3 */}
          <div className="flex justify-center -my-2">
            <div className="w-8 h-8 rounded-full bg-blue-200/80 border border-blue-400 text-blue-900 flex items-center justify-center shadow-sm">
              <ArrowDown className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>

          {/* 3ο ΣΤΑΔΙΟ */}
          <div className="relative bg-gradient-to-br from-emerald-50/60 to-white border-2 border-emerald-300/80 rounded-2xl p-6 sm:p-7 shadow-sm">
            <div className="flex items-center gap-3 pb-3 border-b border-emerald-200">
              <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white font-black flex items-center justify-center text-sm shadow">
                3
              </span>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-900 block">
                  {isEn ? "STAGE 3 | SHARED DIGITAL DISSEMINATION" : "3ο ΣΤΑΔΙΟ | ΚΟΙΝΗ ΨΗΦΙΑΚΗ ΠΑΡΟΥΣΙΑΣΗ"}
                </span>
                <h3 className="text-lg sm:text-xl font-serif font-bold text-slate-900">
                  {isEn ? "\"Islands in Network\" — Shared Interactive Platform" : "«Νησιά σε Δίκτυο» — Κοινός Διαδραστικός Ιστότοπος"}
                </h3>
              </div>
            </div>
            <div className="mt-4 flex items-start gap-3">
              <div className="p-2 rounded-lg bg-emerald-100 text-emerald-800 shrink-0 mt-0.5">
                <Globe className="w-5 h-5" />
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-serif">
                {isEn ? "The comparative historical narrative is disseminated publicly through collaborative texts, primary evidence, oral recordings, and an interactive GIS map." : "Η συγκριτική ιστορική αφήγηση παρουσιάζεται μέσα από κείμενα, τεκμήρια, οπτικοακουστικό υλικό και διαδραστικό χάρτη."}
              </p>
            </div>
          </div>
        </div>

        {/* Σημείωση — Η Λογική της Συγκριτικής Προσέγγισης */}
        <div className="bg-amber-100/60 border-l-4 border-amber-600 rounded-2xl p-5 sm:p-6 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900 mb-2">
            <Lightbulb className="w-4 h-4 text-amber-700" />
            <span>{isEn ? "NOTE — THE RATIONALE OF THE COMPARATIVE APPROACH" : "ΣΗΜΕΙΩΣΗ — Η ΛΟΓΙΚΗ ΤΗΣ ΣΥΓΚΡΙΤΙΚΗΣ ΠΡΟΣΕΓΓΙΣΗΣ"}</span>
          </div>
          <p className="text-xs sm:text-sm text-amber-950 leading-relaxed font-serif text-justify">
            {isEn ? "«The comparison must not be limited to a simple inventory of similarities and differences. It must strive to explain why Egyptian rule unfolded with distinct characteristics and consequences on each island, taking into rigorous account their divergent historical, economic, and institutional settings.»" : "«Η σύγκριση δεν πρέπει να περιοριστεί σε μια απλή καταγραφή ομοιοτήτων και διαφορών. Θα πρέπει να επιχειρήσει να εξηγήσει γιατί η αιγυπτιακή διοίκηση είχε διαφορετικά χαρακτηριστικά και συνέπειες στα δύο νησιά, λαμβάνοντας υπόψη τις διαφορετικές ιστορικές συνθήκες.»"}
          </p>
        </div>
      </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* ΜΕΡΟΣ 3: ΕΚΠΑΙΔΕΥΤΙΚΟΙ & ΜΑΘΗΤΙΚΕΣ ΟΜΑΔΕΣ ΕΡΓΑΣΙΑΣ */}
      {/* ============================================================== */}
      <div className="museum-card rounded-3xl overflow-hidden">
        <button
          onClick={() => toggleSection('part3')}
          className="w-full text-left p-5 sm:p-6 bg-gradient-to-r from-[#faf4e8]/80 via-white to-white hover:from-[#f6ebd8]/80 transition flex items-center justify-between gap-4 select-none cursor-pointer"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#0b1d3a] text-[#e5c17b] border border-[#d4a853]/50 font-serif font-bold text-xl flex items-center justify-center shrink-0 shadow-md">
              03
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="px-2.5 py-0.5 rounded-full bg-[#f8eed8] text-[#855c1f] text-[10px] font-bold uppercase tracking-wider border border-[#e5c17b]/60">
                  {isEn ? 'PART 3' : 'ΜΕΡΟΣ 3'}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  {isEn ? 'Thassos (Left) & Chania (Right) • Wings A & B • Names & Teams' : 'Θάσος (Αριστερά) & Χανιά (Δεξιά) • Πτέρυγες Α & Β • Ονόματα & Ομάδες'}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#0b1d3a] leading-snug">
                {isEn ? 'Supervising Teachers & Student Research Teams' : 'Καθηγητές & Μαθητικές Ομάδες Εργασίας'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className={`px-4 py-2 rounded-xl flex items-center gap-2 font-semibold text-xs sm:text-sm transition-all shadow-sm ${
              openSections.part3
                ? 'bg-[#0b1d3a] text-[#e5c17b] ring-2 ring-[#d4a853]/50'
                : 'bg-[#f8eed8] text-[#0b1d3a] border border-[#e5c17b]/70 hover:bg-[#efd9ad]'
            }`}>
              <span>{openSections.part3 ? (isEn ? "Collapse" : "Σύμπτυξη") : (isEn ? "Expand" : "Ανάπτυξη")}</span>
              {openSections.part3 ? (
                <ChevronUp className="w-4 h-4 text-[#e5c17b] stroke-[2.5]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#855c1f] stroke-[2.5]" />
              )}
            </div>
          </div>
        </button>

        {openSections.part3 && (
          <div className="p-5 sm:p-7 pt-4 border-t border-slate-100 space-y-6 animate-fadeIn">
            {/* ============================================================== */}
      {/* ΧΩΡΟΣ ΑΝΑΓΡΑΦΗΣ ΟΝΟΜΑΤΩΝ ΚΑΘΗΓΗΤΩΝ & ΜΑΘΗΤΩΝ ΑΝΑ ΝΗΣΙ */}
      {/* ============================================================== */}
      <div className="space-y-6">
        <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-0.5 bg-amber-50 text-amber-900 border border-amber-300 rounded-full text-xs font-bold uppercase tracking-wider mb-1">
              <Users className="w-3.5 h-3.5 text-amber-700" />
              <span>{isEn ? "RESEARCH WINGS & PARTICIPANTS" : "ΣΥΜΜΕΤΕΧΟΝΤΕΣ ΑΝΑ ΝΗΣΙ"}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900">
              {isEn ? 'Supervising Teachers & Student Research Teams' : 'Καθηγητές & Μαθητικές Ομάδες Εργασίας'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              {isEn ? "Coordinating teachers and student researchers per island (Thassos: Wings A & B • Crete: Chania Research Teams)" : "Ονόματα των υπεύθυνων εκπαιδευτικών και των μαθητών ανά νησί (Θάσος: Πτέρυγες Α & Β • Κρήτη: Ερευνητικές Ομάδες Χανίων)"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleOpenEdit('school-prinos')}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition shadow-sm"
              title="Επεξεργασία ονομάτων Θάσου"
            >
              <Edit3 className="w-3.5 h-3.5 text-amber-700" />
              <span>{isEn ? "Edit Thassos" : "Επεξεργασία Θάσου"}</span>
            </button>
            <button
              onClick={() => handleOpenEdit('school-chania')}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-300 rounded-xl text-xs font-bold transition shadow-sm"
              title="Επεξεργασία ονομάτων Κρήτης"
            >
              <Edit3 className="w-3.5 h-3.5 text-blue-700" />
              <span>{isEn ? "Edit Crete" : "Επεξεργασία Κρήτης"}</span>
            </button>
          </div>
        </div>

        {/* 2 ΣΤΗΛΕΣ ΑΝΑ ΝΗΣΙ (ΘΑΣΟΣ & ΚΡΗΤΗ) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          {orderedParticipants.map((island) => {
            const isThassos = island.schoolId === 'school-prinos';
            const wingAGroups = island.teams.filter(t => t.wing === 'Α');
            const wingBGroups = island.teams.filter(t => t.wing === 'Β');
            const extraGroups = island.teams.filter(t => t.wing !== 'Α' && t.wing !== 'Β');

            return (
              <div 
                key={island.schoolId}
                className="bg-slate-900 text-white rounded-3xl p-6 sm:p-7 shadow-xl border border-slate-800 space-y-6 flex flex-col justify-between"
              >
                <div className="space-y-6">
                  {/* Header Σχολείου & Νησιού */}
                  <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-xl ${isThassos ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'}`}>
                        {isThassos ? <Anchor className="w-6 h-6" /> : <ChaniaLighthouseIcon className="w-6 h-6" />}
                      </div>
                      <div>
                        <span className={`${isThassos ? 'text-amber-400' : 'text-blue-400'} text-xs font-bold uppercase tracking-wider block`}>
                          {isEn ? (isThassos ? `Junior High School of Prinos, Thassos (${island.teams.length} Teams)` : `3rd Senior High School of Chania (${island.teams.length} Teams)`) : `${island.schoolName} (${island.teams.length} Ομάδες)`}
                        </span>
                        <h3 className="text-xl font-serif font-bold text-white">
                          {isEn ? (isThassos ? 'Junior High School of Prinos, Thassos' : '3rd Senior High School of Chania') : island.schoolName}
                        </h3>
                        <span className="text-[11px] text-slate-400 block mt-0.5">
                          {isEn ? 'Seat: ' : 'Έδρα: '}<strong>{isEn ? (isThassos ? 'Thassos' : 'Chania, Crete') : island.island}</strong> ({isEn ? (isThassos ? 'North Aegean' : 'Crete') : island.region})
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleOpenEdit(island.schoolId as 'school-prinos' | 'school-chania')}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                      title="Επεξεργασία Ονομάτων"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 1. Εκπαιδευτικοί Συντονιστές */}
                  <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300 mb-3">
                      <GraduationCap className="w-4 h-4 text-amber-400" />
                      <span>{isEn ? (isThassos ? "Coordinating Educators (Thassos)" : "Coordinating Educators (Chania)") : ("Εκπαιδευτικοί Συντονιστές " + (isThassos ? "Θάσου" : "Χανίων"))} ({island.teachers.length})</span>
                    </div>

                    <div className="space-y-2">
                      {island.teachers.map((teacher, tIdx) => (
                        <div 
                          key={tIdx} 
                          className="flex items-center justify-between p-2.5 bg-slate-900/90 rounded-xl border border-slate-800/80 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 font-bold flex items-center justify-center text-[11px]">
                              {tIdx + 1}
                            </span>
                            <strong className="text-slate-100 font-serif text-sm">
                              {teacher.name}
                            </strong>
                          </div>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                            {isEn 
                              ? (teacher.role.includes('Υπεύθυνη') ? 'Lead Coordinator / Educator' : 'Coordinating Educator') 
                              : teacher.role}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 2. Μαθητικές Ομάδες σε Πτέρυγες (Και για Θάσο και για Χανιά) */}
                  <div className="space-y-6">
                    {/* ΠΤΕΡΥΓΑ Α */}
                    {wingAGroups.length > 0 && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400 px-1 border-b border-slate-800/80 pb-1.5">
                          <ScrollText className="w-4 h-4 text-amber-400" />
                          <span>{isEn ? ("Wing A — Archival Research (" + wingAGroups.length + " Teams)") : ("Πτέρυγα Α — Αρχειακή Έρευνα (" + wingAGroups.length + " Ομάδες)")}</span>
                        </div>

                        <div className="space-y-3">
                          {wingAGroups.map((group) => (
                            <div 
                              key={group.code}
                              className="bg-slate-950/70 border border-slate-800/90 rounded-2xl p-4 hover:border-amber-500/40 transition"
                            >
                              <div className="flex items-center justify-between mb-1.5 pb-1.5 border-b border-slate-800/70">
                                <span className="px-2.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold text-xs">
                                  {isEn ? "Team" : "Ομάδα"} {group.code}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {isEn ? (isThassos ? "Thassos" : "Chania") : (isThassos ? "Θάσος" : "Χανιά")}
                                </span>
                              </div>

                              <h4 className="text-xs sm:text-sm font-semibold text-slate-200 mb-2.5">
                                {getTeamDisplayName(group.code, isThassos, group.name)}
                              </h4>

                              <div className="space-y-1.5">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                  {isEn ? "Student Researchers & Leads:" : "Σύνθεση & Υπεύθυνοι Ομάδας:"}
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {group.students.map((student, sIdx) => {
                                    const isLeader1 = student.startsWith('(1)');
                                    const isLeader2 = student.startsWith('(2)');
                                    const cleanName = student.replace(/^\([12]\)\s*/, '');

                                    return (
                                      <span 
                                        key={sIdx}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                                          isLeader1 
                                            ? 'bg-rose-950/60 border-rose-500/60 text-rose-200 font-semibold shadow-sm'
                                            : isLeader2
                                            ? 'bg-purple-950/60 border-purple-500/60 text-purple-200 font-semibold shadow-sm'
                                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                                        }`}
                                      >
                                        {isLeader1 ? (
                                          <span className="w-4 h-4 rounded-full bg-rose-500 text-white font-black flex items-center justify-center text-[10px] shadow">
                                            1
                                          </span>
                                        ) : isLeader2 ? (
                                          <span className="w-4 h-4 rounded-full bg-purple-500 text-white font-black flex items-center justify-center text-[10px] shadow">
                                            2
                                          </span>
                                        ) : (
                                          <UserCheck className="w-3 h-3 text-slate-500" />
                                        )}
                                        <span>{cleanName}</span>
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* ΠΤΕΡΥΓΑ Β */}
                    {wingBGroups.length > 0 && (
                      <div className="space-y-3 pt-2">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-400 px-1 border-b border-slate-800/80 pb-1.5">
                          <MonitorPlay className="w-4 h-4 text-blue-400" />
                          <span>{isEn ? ("Wing B — Digital Creation & Fieldwork (" + wingBGroups.length + " Teams)") : ("Πτέρυγα Β — Ψηφιακή Δημιουργία & Πεδίο (" + wingBGroups.length + " Ομάδες)")}</span>
                        </div>

                        <div className="space-y-3">
                          {wingBGroups.map((group) => (
                            <div 
                              key={group.code}
                              className="bg-slate-950/70 border border-slate-800/90 rounded-2xl p-4 hover:border-blue-500/40 transition"
                            >
                              <div className="flex items-center justify-between mb-1.5 pb-1.5 border-b border-slate-800/70">
                                <span className="px-2.5 py-0.5 rounded-md bg-blue-500/20 text-blue-300 border border-blue-500/30 font-bold text-xs">
                                  {isEn ? "Team" : "Ομάδα"} {group.code}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {isEn ? (isThassos ? "Thassos" : "Chania") : (isThassos ? "Θάσος" : "Χανιά")}
                                </span>
                              </div>

                              <h4 className="text-xs sm:text-sm font-semibold text-slate-200 mb-2.5">
                                {getTeamDisplayName(group.code, isThassos, group.name)}
                              </h4>

                              <div className="space-y-1.5">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                  {isEn ? "Student Researchers & Leads:" : "Σύνθεση & Υπεύθυνοι Ομάδας:"}
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {group.students.map((student, sIdx) => {
                                    const isLeader1 = student.startsWith('(1)');
                                    const isLeader2 = student.startsWith('(2)');
                                    const cleanName = student.replace(/^\([12]\)\s*/, '');

                                    return (
                                      <span 
                                        key={sIdx}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                                          isLeader1 
                                            ? 'bg-rose-950/60 border-rose-500/60 text-rose-200 font-semibold shadow-sm'
                                            : isLeader2
                                            ? 'bg-purple-950/60 border-purple-500/60 text-purple-200 font-semibold shadow-sm'
                                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                                        }`}
                                      >
                                        {isLeader1 ? (
                                          <span className="w-4 h-4 rounded-full bg-rose-500 text-white font-black flex items-center justify-center text-[10px] shadow">
                                            1
                                          </span>
                                        ) : isLeader2 ? (
                                          <span className="w-4 h-4 rounded-full bg-purple-500 text-white font-black flex items-center justify-center text-[10px] shadow">
                                            2
                                          </span>
                                        ) : (
                                          <UserCheck className="w-3 h-3 text-slate-500" />
                                        )}
                                        <span>{cleanName}</span>
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* ΛΟΙΠΕΣ ΟΜΑΔΕΣ */}
                    {extraGroups.length > 0 && (
                      <div className="space-y-3 pt-2">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400 px-1 border-b border-slate-800/80 pb-1.5">
                          {isThassos ? <Anchor className="w-4 h-4 text-amber-400" /> : <ChaniaLighthouseIcon className="w-4 h-4 text-emerald-400" />}
                          <span>{isEn ? ("Research Teams (" + extraGroups.length + " Teams)") : ("Ερευνητικές Ομάδες (" + extraGroups.length + " Ομάδες)")}</span>
                        </div>

                        <div className="space-y-3">
                          {extraGroups.map((group) => (
                            <div 
                              key={group.code}
                              className="bg-slate-950/70 border border-slate-800/90 rounded-2xl p-4 hover:border-emerald-500/40 transition"
                            >
                              <div className="flex items-center justify-between mb-1.5 pb-1.5 border-b border-slate-800/70">
                                <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold text-xs">
                                  {isEn ? "Team" : "Ομάδα"} {group.code}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {isEn ? (isThassos ? "Thassos" : "Chania") : (isThassos ? "Θάσος" : "Χανιά")}
                                </span>
                              </div>

                              <h4 className="text-xs sm:text-sm font-semibold text-slate-200 mb-2.5">
                                {getTeamDisplayName(group.code, isThassos, group.name)}
                              </h4>

                              <div className="space-y-1.5">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                  {isEn ? "Student Researchers & Leads:" : "Σύνθεση & Υπεύθυνοι Ομάδας:"}
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {group.students.map((student, sIdx) => {
                                    const isLeader1 = student.startsWith('(1)');
                                    const isLeader2 = student.startsWith('(2)');
                                    const cleanName = student.replace(/^\([12]\)\s*/, '');

                                    return (
                                      <span 
                                        key={sIdx}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                                          isLeader1 
                                            ? 'bg-rose-950/60 border-rose-500/60 text-rose-200 font-semibold shadow-sm'
                                            : isLeader2
                                            ? 'bg-purple-950/60 border-purple-500/60 text-purple-200 font-semibold shadow-sm'
                                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                                        }`}
                                      >
                                        {isLeader1 ? (
                                          <span className="w-4 h-4 rounded-full bg-rose-500 text-white font-black flex items-center justify-center text-[10px] shadow">
                                            1
                                          </span>
                                        ) : isLeader2 ? (
                                          <span className="w-4 h-4 rounded-full bg-purple-500 text-white font-black flex items-center justify-center text-[10px] shadow">
                                            2
                                          </span>
                                        ) : (
                                          <UserCheck className="w-3 h-3 text-slate-500" />
                                        )}
                                        <span>{cleanName}</span>
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Κάρτας Σχολείου */}
                <div className="pt-4 mt-6 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                  <span>{island.teams.length} {isEn ? "Student Teams in Wings" : "Μαθητικές Ομάδες σε Πτέρυγες"}</span>
                  <button
                    onClick={() => handleOpenEdit(island.schoolId as 'school-prinos' | 'school-chania')}
                    className="text-amber-400 hover:text-amber-300 underline font-semibold flex items-center gap-1"
                  >
                    <span>{isEn ? "Edit / Add" : "Επεξεργασία / Προσθήκη"}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* MODAL ΕΠΕΞΕΡΓΑΣΙΑΣ ΟΝΟΜΑΤΩΝ ΚΑΘΗΓΗΤΩΝ & ΜΑΘΗΤΩΝ */}
      {/* ============================================================== */}
      {isEditingNames && currentEditIsland && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-5 sm:p-8 shadow-2xl border border-slate-300 max-h-[92vh] overflow-y-auto space-y-6">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-100 text-amber-900">
                  <Edit3 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl sm:text-2xl font-bold font-serif text-slate-900">
                    Διαχείριση Συμμετεχόντων: {currentEditIsland.schoolName}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Προσθέστε ή αφαιρέστε πλαίσια για εκπαιδευτικούς, ομάδες και μαθητές.
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsEditingNames(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* 1. ΕΚΠΑΙΔΕΥΤΙΚΟΙ ΣΥΝΤΟΝΙΣΤΕΣ */}
            <div className="space-y-4 p-5 bg-amber-50/50 rounded-2xl border border-amber-200/80">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/60 pb-3">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-amber-700" />
                  <h4 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                    Εκπαιδευτικοί Συντονιστές ({currentEditIsland.teachers.length})
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={handleAddTeacher}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-sm transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Προσθήκη Εκπαιδευτικού</span>
                </button>
              </div>

              <div className="space-y-3">
                {currentEditIsland.teachers.map((teacher, tIdx) => (
                  <div 
                    key={tIdx} 
                    className="p-3.5 bg-white rounded-xl border border-amber-200/60 shadow-sm flex flex-col sm:flex-row items-center gap-2.5"
                  >
                    <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-800 font-bold flex items-center justify-center text-xs shrink-0">
                      {tIdx + 1}
                    </span>

                    <div className="flex-1 w-full sm:w-auto">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                        Ονοματεπώνυμο Εκπαιδευτικού
                      </label>
                      <input
                        type="text"
                        value={teacher.name}
                        placeholder="π.χ. Μαρία Παπαδοπούλου"
                        onChange={(e) => handleTeacherChange(tIdx, 'name', e.target.value)}
                        className="w-full text-xs font-medium p-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-amber-500 bg-slate-50/50 focus:bg-white"
                      />
                    </div>

                    <div className="w-full sm:w-64">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                        Ρόλος / Ειδικότητα
                      </label>
                      <input
                        type="text"
                        value={teacher.role}
                        placeholder="π.χ. Συντονιστής Εκπαιδευτικός"
                        onChange={(e) => handleTeacherChange(tIdx, 'role', e.target.value)}
                        className="w-full text-xs font-medium p-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-amber-500 bg-slate-50/50 focus:bg-white"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveTeacher(tIdx)}
                      disabled={currentEditIsland.teachers.length <= 1}
                      title="Αφαίρεση Εκπαιδευτικού"
                      className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400 rounded-lg transition self-end sm:self-center mt-2 sm:mt-4 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 2. ΜΑΘΗΤΙΚΕΣ ΟΜΑΔΕΣ & ΜΑΘΗΤΕΣ */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-700" />
                  <h4 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                    Μαθητικές Ομάδες ({currentEditIsland.teams.length})
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={handleAddTeam}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm transition"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>Προσθήκη Νέας Ομάδας</span>
                </button>
              </div>

              <div className="space-y-4">
                {currentEditIsland.teams.map((team, tmIdx) => {
                  const isBulk = Boolean(bulkModeMap[team.code || tmIdx]);

                  return (
                    <div 
                      key={team.code || tmIdx} 
                      className="p-4 sm:p-5 bg-slate-50 rounded-2xl border border-slate-200 shadow-sm space-y-3"
                    >
                      {/* Team Header Row */}
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200">
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <input
                            type="text"
                            value={team.code}
                            title="Κωδικός Ομάδας"
                            onChange={(e) => handleTeamMetaChange(tmIdx, 'code', e.target.value)}
                            className="w-16 text-center text-xs font-bold px-2 py-1.5 rounded-lg bg-blue-100 text-blue-900 border border-blue-200 focus:ring-2 focus:ring-blue-500"
                          />
                          <input
                            type="text"
                            value={team.name}
                            placeholder="Όνομα / Θέμα Ομάδας"
                            onChange={(e) => handleTeamMetaChange(tmIdx, 'name', e.target.value)}
                            className="flex-1 sm:w-80 text-xs font-bold p-1.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 bg-white"
                          />
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-auto">
                          <button
                            type="button"
                            onClick={() => toggleBulkMode(team.code || String(tmIdx))}
                            className="text-[11px] text-slate-500 hover:text-slate-800 underline font-medium"
                          >
                            {isBulk ? 'Προβολή ανά μαθητή' : 'Μαζική επεξεργασία (κείμενο)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveTeam(tmIdx)}
                            disabled={currentEditIsland.teams.length <= 1}
                            title="Διαγραφή Ομάδας"
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 rounded-lg transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Students inside Team */}
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-slate-500" />
                            <span>Μαθητές Ομάδας ({team.students.length})</span>
                          </label>
                          {!isBulk && (
                            <button
                              type="button"
                              onClick={() => handleAddStudent(tmIdx)}
                              className="inline-flex items-center gap-1 text-[11px] bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold px-2.5 py-1 rounded-lg transition"
                            >
                              <UserPlus className="w-3 h-3" />
                              <span>Προσθήκη Μαθητή</span>
                            </button>
                          )}
                        </div>

                        {isBulk ? (
                          <textarea
                            rows={3}
                            value={team.students.join(', ')}
                            onChange={(e) => handleBulkStudentsChange(tmIdx, e.target.value)}
                            placeholder="π.χ. (1) Ιλόι Χυσμπατράμι, (2) Ρέα Μαγδαληνού, Ειρήνη Βαρέτο..."
                            className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 font-sans bg-white"
                          />
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {team.students.map((student, sIdx) => (
                              <div 
                                key={sIdx}
                                className="flex items-center gap-1.5 p-1.5 bg-white rounded-lg border border-slate-200 shadow-2xs hover:border-blue-300 transition"
                              >
                                <span className="text-[10px] font-bold text-slate-400 w-4 text-center shrink-0">
                                  {sIdx + 1}
                                </span>
                                <input
                                  type="text"
                                  value={student}
                                  placeholder="Όνομα μαθητή"
                                  onChange={(e) => handleStudentChange(tmIdx, sIdx, e.target.value)}
                                  className="flex-1 text-xs px-1.5 py-1 rounded border-0 focus:ring-1 focus:ring-blue-500 font-medium"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRemoveStudent(tmIdx, sIdx)}
                                  disabled={team.students.length <= 1}
                                  title="Αφαίρεση Μαθητή"
                                  className="p-1 text-slate-300 hover:text-red-500 hover:bg-red-50 disabled:opacity-20 rounded transition shrink-0"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

                        {/* 3. ΚΩΔΙΚΟΣ ΑΣΦΑΛΕΙΑΣ ΓΙΑ ΑΠΟΘΗΚΕΥΣΗ */}
            <div className={`p-4 rounded-2xl border-2 transition ${pinError ? 'bg-rose-50 border-rose-300' : 'bg-slate-100 border-slate-300'}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className={`p-2 rounded-xl ${pinError ? 'bg-rose-100 text-rose-700' : 'bg-amber-500 text-slate-950 font-bold'}`}>
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-slate-600" />
                      <span>Κωδικός Ασφαλείας Έργου (PIN)</span>
                    </h4>
                    <p className="text-[11px] text-slate-600">
                      Απαιτείται ο 5-ψήφιος κωδικός για την αποθήκευση οποιασδήποτε αλλαγής σε εκπαιδευτικούς, ομάδες ή μαθητές.
                    </p>
                  </div>
                </div>

                <div className="w-full sm:w-56">
                  <input
                    type="password"
                    value={securityPin}
                    onChange={(e) => {
                      setSecurityPin(e.target.value);
                      if (pinError) setPinError('');
                    }}
                    placeholder="Εισάγετε PIN..."
                    className="w-full text-center text-sm font-mono tracking-widest font-bold px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500 bg-white"
                  />
                </div>
              </div>

              {pinError && (
                <div className="mt-2.5 p-2 rounded-lg bg-rose-100 border border-rose-200 text-xs font-bold text-rose-700 flex items-center gap-2">
                  <span>⚠️</span>
                  <span>{pinError}</span>
                </div>
              )}
            </div>

            {/* Action Buttons Footer */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="text-xs text-red-600 hover:text-red-800 underline font-medium"
              >
                Επαναφορά στα αρχικά
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingNames(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  Ακύρωση
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-md transition"
                >
                  Αποθήκευση Αλλαγών
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Access to Portals */}
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-500 text-slate-950 rounded-xl font-bold">
            <Building className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900">
              Είστε μέλος μαθητικής ομάδας ή εκπαιδευτικός;
            </h4>
            <p className="text-xs text-slate-600">
              Συνδεθείτε στην «Υποβολή Ομάδων» με τον κωδικό της ομάδας σας για να καταχωρίσετε νέα τεκμήρια.
            </p>
          </div>
        </div>
        <button
          onClick={() => onNavigateToTab('teams')}
          className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow transition shrink-0"
        >
          Σύνδεση στην Υποβολή
        </button>
      </div>


    </div>
  );
};
