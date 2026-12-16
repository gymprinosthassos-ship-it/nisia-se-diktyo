import { ChaniaLighthouseIcon } from './components/ChaniaLighthouseIcon';
import { useState, useEffect } from 'react';
import { ProjectIdentityView } from './components/ProjectIdentityView';
import { TimelineView } from './components/TimelineView';
import { InteractiveMap } from './components/InteractiveMap';
import { SourcesRepositoryView } from './components/SourcesRepositoryView';
import { ProjectActionsView } from './components/ProjectActionsView';
import { TeamPortal } from './components/TeamPortal';
import { TeacherDashboard } from './components/TeacherDashboard';
import { UserGuideModal } from './components/UserGuideModal';
import { DigitalNarratorModal } from './components/DigitalNarratorModal';
import { Traveler19thAvatar } from './components/Traveler19thAvatar';
import { mockSchools, mockTeams, mockEntries } from './data/mockData';
import type { HistoricalEntry, School, Team } from './types/database.types';
import { supabase, isSupabaseConfigured } from './lib/supabaseClient';
import { translations, type Language } from './data/translations';
import { 
  Home,
  BookOpen, 
  Users, 
  ShieldCheck, 
Anchor, 
  Map as MapIcon, 
  Archive,
  CalendarDays,
  Menu,
  X,
  ChevronUp,
  HelpCircle,
  ZoomIn
} from 'lucide-react';

export function App() {
  const [language, setLanguage] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('nisia_lang_v1');
      if (saved === 'el' || saved === 'en') return saved;
    } catch {
      // fallback
    }
    return 'el';
  });

  const handleLanguageChange = (newLang: Language) => {
    setLanguage(newLang);
    try {
      localStorage.setItem('nisia_lang_v1', newLang);
    } catch {
      // ignore
    }
  };

  const t = translations[language];

  const [currentTab, setCurrentTab] = useState<'identity' | 'timeline' | 'map' | 'sources' | 'actions' | 'teams' | 'teachers'>('identity');
  const [entries, setEntries] = useState<HistoricalEntry[]>(mockEntries);
  const [schools, setSchools] = useState<School[]>(mockSchools);
  const [teams, setTeams] = useState<Team[]>(mockTeams);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [showScrollTop, setShowScrollTop] = useState<boolean>(false);
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [isNarratorOpen, setIsNarratorOpen] = useState<boolean>(false);
  const [enlargedImage, setEnlargedImage] = useState<{ src: string; alt: string; caption?: string } | null>(null);

  // Κλείσιμο lightbox μεγέθυνσης με το πλήκτρο Escape
  useEffect(() => {
    if (!enlargedImage) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEnlargedImage(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enlargedImage]);

  // Παρακολούθηση scroll για το Scroll-to-Top κουμπί
  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentTab]);

  // Βοηθητική συνάρτηση διόρθωσης ονομασίας (3ο αντί για 4ο Λύκειο Χανίων)
  const sanitizeSchoolText = (text: string) =>
    text
      .replace(/4[οo]\s*Γενικό\s*Λύκειο/gi, '3ο Γενικό Λύκειο')
      .replace(/4[οo]\s*ΓΕΛ/gi, '3ο ΓΕΛ')
      .replace(/4[οo]\s*Λύκειο/gi, '3ο Λύκειο');

  // Φόρτωση ζωντανών δεδομένων από Supabase
  useEffect(() => {
    async function loadData() {
      if (!isSupabaseConfigured()) {
        console.log('Using local fallback data (Supabase not configured)');
        return;
      }

      try {
        // 1. Φόρτωση Σχολείων
        const { data: rawSchoolsData } = await supabase.from('schools').select('*');
        let normalizedSchools: School[] = mockSchools;
        if (rawSchoolsData && rawSchoolsData.length > 0) {
          normalizedSchools = (rawSchoolsData as School[])
            .map(s => ({
              ...s,
              name: sanitizeSchoolText(s.name)
            }))
            .sort((a, b) => (a.id === 'school-prinos' ? -1 : (b.id === 'school-prinos' ? 1 : 0)));
          setSchools(normalizedSchools);
        }

        // 2. Φόρτωση Ομάδων
        const { data: teamsData } = await supabase.from('teams').select('*');
        if (teamsData && teamsData.length > 0) {
          setTeams(teamsData as Team[]);
        }

        // 3. Φόρτωση Καταχωρίσεων με Sources
        const { data: entriesData, error } = await supabase
          .from('entries')
          .select(`
            *,
            sources (*)
          `)
          .order('year_numeric', { ascending: true });

        if (!error && entriesData && entriesData.length > 0) {
          // Σύνδεση σχολείων και ομάδων
          const enrichedEntries = entriesData.map(e => ({
            ...e,
            school: (normalizedSchools || mockSchools).find(s => s.id === e.school_id),
            team: (teamsData || mockTeams).find(t => t.id === e.team_id),
            partner_comment: e.partner_comment ? sanitizeSchoolText(e.partner_comment) : null
          })) as HistoricalEntry[];

          // Συγχώνευση με τα mock entries ώστε να υπάρχουν πάντα τεκμήρια και για τα δύο σχολεία (Θάσος & Χανιά)
          const existingTitles = new Set(enrichedEntries.map(e => e.title.trim().toLowerCase()));
          const extraMocks = mockEntries.filter(m => !existingTitles.has(m.title.trim().toLowerCase()));
          setEntries([...enrichedEntries, ...extraMocks]);
        }
      } catch (err) {
        console.warn('Error fetching Supabase data, keeping mock data:', err);
      }
    }

    loadData();
  }, []);

  // Προσθήκη νέας καταχώρισης από μαθητική ομάδα (Ζωντανή εγγραφή στο Supabase)
  const handleNewEntry = async (partialEntry: Partial<HistoricalEntry>) => {
    const school = schools.find(s => s.id === partialEntry.school_id);
    const team = teams.find(t => t.id === partialEntry.team_id);

    const tempId = `entry-${Date.now()}`;
    const fullEntry: HistoricalEntry = {
      id: tempId,
      school_id: partialEntry.school_id || schools[0].id,
      team_id: partialEntry.team_id || teams[0].id,
      title: partialEntry.title || '',
      date_display: partialEntry.date_display || '',
      year_numeric: partialEntry.year_numeric || 1830,
      period_tag: partialEntry.period_tag || 'Οθωμανική Διοίκηση & Μεχμέτ Αλή',
      location_tag: partialEntry.location_tag || 'thasos',
      historical_context: partialEntry.historical_context || '',
      research_question: partialEntry.research_question || '',
      interpretation: partialEntry.interpretation || '',
      partner_comment: null,
      status: partialEntry.status || 'draft',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      school,
      team,
      sources: partialEntry.sources || []
    };

    // Ενημέρωση τοπικού state
    setEntries(prev => [fullEntry, ...prev]);

    // Αν είναι συνδεδεμένο το Supabase, αποθηκεύουμε στη βάση
    if (isSupabaseConfigured()) {
      try {
        const { data: insertedEntry, error: entryErr } = await supabase
          .from('entries')
          .insert({
            school_id: fullEntry.school_id,
            team_id: fullEntry.team_id,
            title: fullEntry.title,
            date_display: fullEntry.date_display,
            year_numeric: fullEntry.year_numeric,
            period_tag: fullEntry.period_tag,
            location_tag: fullEntry.location_tag,
            historical_context: fullEntry.historical_context,
            research_question: fullEntry.research_question,
            interpretation: fullEntry.interpretation,
            status: fullEntry.status
          })
          .select()
          .single();

        if (!entryErr && insertedEntry && partialEntry.sources && partialEntry.sources.length > 0) {
          const sourcesToInsert = partialEntry.sources.map(s => ({
            entry_id: insertedEntry.id,
            title: s.title,
            source_type: s.source_type,
            origin_holder: s.origin_holder,
            source_url: s.source_url,
            licence_type: s.licence_type,
            critique_notes: s.critique_notes
          }));

          await supabase.from('sources').insert(sourcesToInsert);
        }
      } catch (e) {
        console.error('Failed to sync entry to Supabase:', e);
      }
    }
  };

  // Έγκριση καταχώρισης από εκπαιδευτικό
  const handleApproveEntry = async (id: string) => {
    setEntries(prev =>
      prev.map(e => (e.id === id ? { ...e, status: 'approved', approved_at: new Date().toISOString() } : e))
    );

    if (isSupabaseConfigured()) {
      await supabase
        .from('entries')
        .update({ status: 'approved', approved_at: new Date().toISOString() })
        .eq('id', id);
    }
  };

  // Επιστροφή για διορθώσεις
  const handleReturnEntry = async (id: string, feedback: string) => {
    setEntries(prev =>
      prev.map(e => (e.id === id ? { ...e, status: 'returned', teacher_feedback: feedback } : e))
    );

    if (isSupabaseConfigured()) {
      await supabase
        .from('entries')
        .update({ status: 'returned', teacher_feedback: feedback })
        .eq('id', id);
    }
  };

  // Προσθήκη σχολίου άλλου σχολείου
  const handleAddPartnerComment = async (id: string, comment: string) => {
    setEntries(prev =>
      prev.map(e => (e.id === id ? { ...e, partner_comment: comment } : e))
    );

    if (isSupabaseConfigured()) {
      await supabase
        .from('entries')
        .update({ partner_comment: comment })
        .eq('id', id);
    }
  };

  const navItems = [
    { id: 'identity' as const, label: t.navIdentity, icon: Home, desc: t.navIdentityDesc },
    { id: 'timeline' as const, label: t.navTimeline, icon: BookOpen, desc: t.navTimelineDesc },
    { id: 'map' as const, label: t.navMap, icon: MapIcon, desc: t.navMapDesc },
    { id: 'sources' as const, label: t.navSources, icon: Archive, desc: t.navSourcesDesc },
    { id: 'actions' as const, label: t.navActions, icon: CalendarDays, desc: t.navActionsDesc },
    { id: 'teams' as const, label: t.navTeams, icon: Users, desc: t.navTeamsDesc },
    { id: 'teachers' as const, label: t.navTeachers, icon: ShieldCheck, desc: t.navTeachersDesc },
  ];

  const activeNavItem = navItems.find(i => i.id === currentTab) || navItems[0];

  return (
    <div className="min-h-screen bg-[#faf7f2] flex flex-col selection:bg-[#d4a853] selection:text-[#08162c]">
      {/* Top Navbar — Glassmorphic Aegean Navy & Brass */}
      <header className="no-print sticky top-0 z-40 bg-[#0b1d3a]/95 backdrop-blur-md border-b border-[#c8963e]/25 text-white shadow-[0_8px_30px_rgba(8,22,44,0.28)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 h-16 sm:h-[72px] flex items-center justify-between gap-2 xl:gap-4">
          {/* Logo & Τίτλος */}
          <div 
            onClick={() => {
              setCurrentTab('identity');
              setIsMobileMenuOpen(false);
            }}
            className="flex items-center gap-2.5 sm:gap-3 cursor-pointer group shrink-0"
          >
            <div className="relative shrink-0 w-10 h-10 sm:w-11 sm:h-11">
              <img 
                src="/logo.jpg" 
                alt="Διασχολικό Εργαστήριο Ψηφιακής Τοπικής Ιστορίας" 
                className="w-full h-full rounded-full border-2 border-[#d4a853] shadow-md object-cover group-hover:scale-105 group-hover:border-[#e5c17b] transition duration-300"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 border-2 border-[#0b1d3a] rounded-full" title="Active"></span>
            </div>
            <div className="shrink-0">
              <div className="text-base sm:text-lg font-serif font-bold text-white tracking-tight leading-none group-hover:text-[#e5c17b] transition whitespace-nowrap">
                {language === 'en' ? 'Islands in Network' : 'Νησιά σε Δίκτυο'}
              </div>
              <div className="text-[11px] text-[#e5c17b]/85 font-sans font-medium tracking-wide mt-0.5 whitespace-nowrap">
                {language === 'en' ? 'Thassos ⟷ Crete • 19th c.' : 'Θάσος ⟷ Κρήτη • 19ος αι.'}
              </div>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentTab(item.id)}
                  className={`relative px-2.5 py-2 xl:px-3 rounded-xl text-xs font-semibold tracking-tight transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap ${
                    isActive
                      ? 'bg-[#d4a853] text-[#08162c] font-bold shadow-md shadow-[#c8963e]/25'
                      : 'text-slate-200/90 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#08162c]' : 'text-[#e5c17b]/80'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}

            {/* Subtle Divider before Utility Controls */}
            <div className="w-px h-5 bg-white/15 mx-1.5" aria-hidden="true" />

            {/* Language Switcher [ EL | EN ] */}
            <div className="flex items-center bg-[#08162c]/90 border border-white/15 rounded-xl p-0.5 text-[11px] font-bold shadow-inner" aria-label={t.langSwitchAria}>
              <button
                onClick={() => handleLanguageChange('el')}
                className={`px-2 py-1 rounded-lg transition-all flex items-center gap-1 ${
                  language === 'el'
                    ? 'bg-[#d4a853] text-[#08162c] font-extrabold shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
                title="Ελληνικά"
              >
                <span>EL</span>
              </button>
              <button
                onClick={() => handleLanguageChange('en')}
                className={`px-2 py-1 rounded-lg transition-all flex items-center gap-1 ${
                  language === 'en'
                    ? 'bg-[#d4a853] text-[#08162c] font-extrabold shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
                title="English"
              >
                <span>EN</span>
              </button>
            </div>

            {/* Digital Narrator Button */}
            <button
              onClick={() => setIsNarratorOpen(true)}
              className="ml-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#f8eed8] hover:text-white bg-white/10 hover:bg-white/15 border border-[#d4a853]/45 hover:border-[#e5c17b] transition flex items-center gap-2 shadow-sm"
              title={language === 'en' ? "19th Century Digital Narrator" : "Ψηφιακός Αφηγητής 19ου Αιώνα"}
            >
              <div className="w-5 h-5 rounded-full overflow-hidden border border-[#d4a853] shrink-0">
                <Traveler19thAvatar className="w-full h-full object-cover" showBorder={false} />
              </div>
              <span className="hidden xl:inline">{language === 'en' ? 'Narrator' : 'Αφηγητής'}</span>
            </button>

            {/* Help & Guide Button */}
            <button
              onClick={() => setIsGuideOpen(true)}
              className="ml-0.5 p-2 xl:px-2.5 xl:py-1.5 rounded-xl text-xs font-semibold text-[#e5c17b] hover:text-white bg-[#c8963e]/15 hover:bg-[#c8963e]/25 border border-[#c8963e]/35 transition flex items-center gap-1.5 shadow-sm"
              title="Εγχειρίδιο Χρήσης & Βοήθεια"
            >
              <HelpCircle className="w-4 h-4 text-[#e5c17b]" />
              <span className="hidden xl:inline">{t.helpButton}</span>
            </button>
          </nav>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="lg:hidden p-2 rounded-xl text-slate-200 hover:text-white hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-[#d4a853]"
            aria-label="Μενού πλοήγησης"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="lg:hidden bg-[#08162c] border-b border-[#c8963e]/25 px-4 pt-2 pb-6 space-y-2 animate-fadeIn">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setCurrentTab(item.id);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-3 transition ${
                    isActive
                      ? 'bg-[#d4a853] text-[#08162c] font-bold'
                      : 'text-slate-200 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <div>
                    <div>{item.label}</div>
                    <div className={`text-[11px] font-normal ${isActive ? 'text-[#08162c]/80' : 'text-slate-400'}`}>
                      {item.desc}
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Mobile Language Switcher */}
            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => handleLanguageChange('el')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border transition ${
                  language === 'el'
                    ? 'bg-[#d4a853] text-[#08162c] border-[#d4a853]'
                    : 'bg-white/5 text-slate-300 border-white/10'
                }`}
              >
                Ελληνικά (EL)
              </button>
              <button
                onClick={() => handleLanguageChange('en')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border transition ${
                  language === 'en'
                    ? 'bg-[#d4a853] text-[#08162c] border-[#d4a853]'
                    : 'bg-white/5 text-slate-300 border-white/10'
                }`}
              >
                English (EN)
              </button>
            </div>

            {/* Mobile Narrator Button */}
            <button
              onClick={() => {
                setIsNarratorOpen(true);
                setIsMobileMenuOpen(false);
              }}
              className="w-full text-left px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-3 text-[#f8eed8] bg-white/10 border border-[#d4a853]/35 hover:bg-[#c8963e]/20 transition"
            >
              <div className="w-7 h-7 rounded-full overflow-hidden border border-[#d4a853] shrink-0">
                <Traveler19thAvatar className="w-full h-full object-cover" showBorder={false} />
              </div>
              <div>
                <div>{language === 'en' ? '19th C. Digital Narrator' : 'Ψηφιακός Αφηγητής 19ου Αιώνα'}</div>
                <div className="text-[11px] font-normal text-[#e5c17b]/85">
                  {language === 'en' ? 'Interactive audio inquiry & historical guide' : 'Διαδραστική ακουστική περιήγηση & ιστορικός οδηγός'}
                </div>
              </div>
            </button>

            {/* Mobile Help Button */}
            <button
              onClick={() => {
                setIsGuideOpen(true);
                setIsMobileMenuOpen(false);
              }}
              className="w-full text-left px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-3 text-[#e5c17b] bg-[#c8963e]/15 border border-[#c8963e]/30 hover:bg-[#c8963e]/25 transition"
            >
              <HelpCircle className="w-5 h-5 text-[#e5c17b] shrink-0" />
              <div>
                <div>Εγχειρίδιο Χρήσης & Βοήθεια</div>
                <div className="text-[11px] font-normal text-[#f8eed8]/75">Οδηγίες για μαθητές & καθηγητές</div>
              </div>
            </button>

            <div className="pt-3 mt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400 px-2">
              <span>{t.prinosSchoolBadge} ⟷ 3ο ΓΕΛ Χανίων</span>
              <span className="text-[#e5c17b] font-bold">2026–2027</span>
            </div>
          </div>
        )}
      </header>

      {/* Hero Showcase (Full Cinematic Banner on Home / Compact Ribbon on Sub-pages) */}
      {currentTab === 'identity' ? (
        <section className="no-print relative bg-[#08162c] text-white pt-12 pb-20 sm:pt-16 sm:pb-24 px-4 overflow-hidden">
          {/* Background Artwork Layer */}
          <div 
            className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-55 filter saturate-110 contrast-110 pointer-events-none scale-105"
            style={{ backgroundImage: `url('/logo.jpg')` }}
          />
          {/* Rich Aegean Navy Gradient Overlays */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#08162c]/90 via-[#0b1d3a]/70 to-[#102a4c]/62 pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08162c]/95 via-transparent to-[#08162c]/45 pointer-events-none" />

          {/* Subtle Decorative Compass Rose SVG in Background */}
          <svg
            aria-hidden="true"
            viewBox="0 0 200 200"
            className="hidden md:block absolute -right-10 top-1/2 -translate-y-1/2 w-[340px] h-[340px] text-[#d4a853]/[0.09] pointer-events-none select-none"
          >
            <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
            <circle cx="100" cy="100" r="64" fill="none" stroke="currentColor" strokeWidth="0.8" />
            <polygon points="100,12 110,90 188,100 110,110 100,188 90,110 12,100 90,90" fill="currentColor" />
            <polygon points="100,36 106,94 164,100 106,106 100,164 94,106 36,100 94,94" fill="none" stroke="currentColor" strokeWidth="1" />
          </svg>

          {/* Warm Brass & Aegean Ambient Glows */}
          <div className="absolute top-0 right-1/4 w-96 h-96 bg-[#1c4678]/25 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute bottom-6 left-10 w-80 h-80 bg-[#c8963e]/15 rounded-full blur-3xl pointer-events-none"></div>

          <div className="relative max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row items-center md:items-center text-center md:text-left gap-7 sm:gap-9">
              {/* Circular Seal Medallion */}
              <div className="relative shrink-0 group mx-auto md:mx-0">
                <div className="absolute -inset-2 rounded-full bg-gradient-to-tr from-[#c8963e]/40 via-[#e5c17b]/20 to-transparent blur-md opacity-75 group-hover:opacity-100 transition duration-500" />
                <img 
                  src="/logo.jpg" 
                  alt="Σφραγίδα Διασχολικού Εργαστηρίου" 
                  className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-full border-2 border-[#e5c17b] shadow-2xl object-cover ring-4 ring-[#c8963e]/25 group-hover:scale-105 transition duration-300"
                />
              </div>

              {/* Hero Title & Subtitle */}
              <div className="flex-1 space-y-3">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-white tracking-tight leading-[1.15] drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
                  {t.labTitle}
                </h1>

                <p className="text-lg sm:text-xl text-[#f8eed8]/95 max-w-3xl font-serif italic leading-relaxed drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
                  {language === 'en' 
                    ? '«Islands in Network: Thassos & Crete in the Ottoman Mediterranean of Muhammad Ali (19th Century)»' 
                    : '«Νησιά σε Δίκτυο: Θάσος & Κρήτη στην Οθωμανική Μεσόγειο του Μεχμέτ Αλή (19ος Αιώνας)»'}
                </p>
              </div>
            </div>
          </div>

          {/* Decorative Wave Divider Transition to Warm Parchment Content */}
          <div className="absolute bottom-0 left-0 right-0 w-full overflow-hidden leading-none pointer-events-none">
            <svg 
              className="relative block w-full h-7 sm:h-10" 
              data-name="Layer 1" 
              xmlns="http://www.w3.org/2000/svg" 
              viewBox="0 0 1200 120" 
              preserveAspectRatio="none"
            >
              <path 
                d="M321.39,56.44c58-10.79,114.16-30.13,172-41.86,82.39-16.72,168.19-17.73,250.45-.39C823.78,31,906.67,72,985.66,92.83c70.05,18.48,146.53,26.09,214.34,3V120H0V95.8C59.71,118.08,130.83,121.31,192,108.79,235.8,99.78,278.43,76.54,321.39,56.44Z" 
                fill="#faf7f2"
              ></path>
            </svg>
          </div>
        </section>
      ) : (
        <section className="no-print bg-gradient-to-r from-[#0b1d3a] via-[#102a4c] to-[#0b1d3a] text-white border-b border-[#c8963e]/30 px-4 py-3.5 shadow-sm">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#d4a853]/20 border border-[#d4a853]/40 text-[#f8eed8] font-bold">
                <activeNavItem.icon className="w-3.5 h-3.5 text-[#e5c17b]" />
                <span>{activeNavItem.label}</span>
              </span>
              <span className="text-slate-300 hidden sm:inline">{activeNavItem.desc}</span>
            </div>
            <div className="flex items-center gap-2 text-[#e5c17b]/90 font-medium">
              <Anchor className="w-3.5 h-3.5" />
              <span>{language === 'en' ? 'Thassos ⟷ Chania • 19th c.' : 'Θάσος ⟷ Χανιά • 19ος αι.'}</span>
              <ChaniaLighthouseIcon className="w-3.5 h-3.5" />
            </div>
          </div>
        </section>
      )}

      {/* Main Content Area */}
      <main key={currentTab} className="flex-1 animate-fadeIn">
        {currentTab === 'identity' && (
          <ProjectIdentityView 
            teams={teams}
            language={language}
            onNavigateToTab={(tab) => {
              setCurrentTab(tab);
              scrollToTop();
            }}
          />
        )}
        {currentTab === 'timeline' && <TimelineView language={language} entries={entries.filter(e => e.status === 'approved')} />}
        {currentTab === 'map' && <InteractiveMap language={language} entries={entries.filter(e => e.status === 'approved')} />}
        {currentTab === 'sources' && <SourcesRepositoryView language={language} />}
        {currentTab === 'actions' && <ProjectActionsView language={language} />}
        {currentTab === 'teams' && (
          <TeamPortal 
            schools={schools} 
            teams={teams} 
            onSubmitEntry={handleNewEntry} 
          />
        )}
        {currentTab === 'teachers' && (
          <TeacherDashboard
            entries={entries}
            onApproveEntry={handleApproveEntry}
            onReturnEntry={handleReturnEntry}
            onAddPartnerComment={handleAddPartnerComment}
          />
        )}
      </main>

      {/* Floating Scroll to Top Button */}
      {showScrollTop && (
        <button
          onClick={scrollToTop}
          className="no-print fixed bottom-6 right-6 z-30 p-3 rounded-full bg-[#d4a853] hover:bg-[#e5c17b] text-[#08162c] shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-[#d4a853]/40"
          title="Επιστροφή στην κορυφή"
          aria-label="Επιστροφή στην κορυφή"
        >
          <ChevronUp className="w-5 h-5 stroke-[2.5]" />
        </button>
      )}

      {/* Rich Multi-Column Footer — Aegean Navy & Brass */}
      <footer className="no-print bg-[#08162c] text-slate-300 border-t-2 border-[#c8963e]/40 pt-12 pb-8 text-xs">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-white/10">
            {/* Identity Column */}
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-3">
                <img 
                  src="/logo.jpg" 
                  alt="Logo" 
                  className="w-11 h-11 rounded-full border-2 border-[#d4a853] object-cover shadow-md"
                />
                <div>
                  <span className="font-serif font-bold text-white text-lg block tracking-tight leading-tight">
                    {t.labTitle}
                  </span>
                  <span className="text-[11px] text-[#e5c17b] font-medium">
                    Θάσος & Κρήτη στην Οθωμανική Μεσόγειο ({t.centuryBadge})
                  </span>
                </div>
              </div>
              <p className="text-slate-400 leading-relaxed text-xs max-w-sm">
                Εκπαιδευτικό πρόγραμμα ιστορικής έρευνας, μελέτης αρχειακών τεκμηρίων και ψηφιακής διασύνδεσης μαθητών από το Βόρειο και Νότιο Αιγαίο.
              </p>
            </div>

            {/* Quick Navigation Column */}
            <div className="md:col-span-3 space-y-2.5">
              <span className="text-[#e5c17b] font-bold text-[11px] uppercase tracking-widest block mb-3">
                ΠΛΟΗΓΗΣΗ
              </span>
              <ul className="space-y-2">
                <li>
                  <button
                    onClick={() => {
                      setCurrentTab('identity');
                      scrollToTop();
                    }}
                    className="hover:text-[#e5c17b] transition flex items-center gap-2"
                  >
                    <span className="text-[#d4a853]">•</span>
                    <span>Ταυτότητα Έργου</span>
                  </button>
                </li>
                {navItems.filter(i => i.id !== 'identity').map((item) => (
                  <li key={item.id}>
                    <button
                      onClick={() => {
                        setCurrentTab(item.id);
                        scrollToTop();
                      }}
                      className="hover:text-[#e5c17b] transition flex items-center gap-2"
                    >
                      <span className="text-[#d4a853]">•</span>
                      <span>{item.label}</span>
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    onClick={() => {
                      setIsGuideOpen(true);
                      scrollToTop();
                    }}
                    className="hover:text-white transition flex items-center gap-2 text-[#e5c17b] font-semibold"
                  >
                    <span className="text-[#d4a853]">★</span>
                    <span>Εγχειρίδιο Χρήσης (Οδηγός)</span>
                  </button>
                </li>
              </ul>
            </div>

            {/* Schools & Credits Column */}
            <div className="md:col-span-4 space-y-2.5">
              <span className="text-[#e5c17b] font-bold text-[11px] uppercase tracking-widest block mb-3">
                {t.footerSchoolsTitle}
              </span>
              <div className="space-y-3 text-slate-400">
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                  <Anchor className="w-4 h-4 text-[#e5c17b] shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-100 block">{t.prinosSchoolBadge}</strong>
                    <span className="text-[11px]">{t.footerPrinosDesc}</span>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                  <ChaniaLighthouseIcon className="w-4 h-4 text-[#e5c17b] shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-100 block">{t.chaniaSchoolBadge}</strong>
                    <span className="text-[11px]">{t.footerChaniaDesc}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="pt-7 flex flex-col sm:flex-row items-center justify-between gap-6 text-slate-400 text-xs mt-2">
            <p className="text-slate-400 text-xs">
              {t.footerCopyright}
            </p>

            {/* Developer Credit (Clickable for Zoom Lightbox) */}
            <button
              type="button"
              onClick={() =>
                setEnlargedImage({
                  src: '/anaskalli-logo.png?v=3',
                  alt: 'ANASKALLI Logo',
                  caption: language === 'en' ? 'Website Development: ANASKALLI' : 'Ανάπτυξη Ιστοσελίδας: ANASKALLI',
                })
              }
              title={language === 'en' ? 'Click to enlarge logo' : 'Κλικ για μεγέθυνση του λογότυπου'}
              className="flex items-center gap-3.5 px-4 py-2 rounded-2xl bg-[#0b1d3a] border border-[#c8963e]/30 shadow-lg hover:border-[#e5c17b]/70 transition duration-300 group cursor-pointer"
            >
              <span className="text-[#f8eed8] font-serif font-bold text-sm tracking-wide">
                Ανάπτυξη Ιστοσελίδας:
              </span>
              <div className="relative">
                <img 
                  src="/anaskalli-logo.png?v=3" 
                  alt="ANASKALLI" 
                  className="h-14 sm:h-16 w-auto object-contain rounded-lg shadow-md group-hover:scale-105 transition duration-300 border border-[#d4a853]/30"
                />
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#d4a853] text-[#08162c] flex items-center justify-center shadow opacity-85 group-hover:opacity-100 group-hover:scale-110 transition">
                  <ZoomIn className="w-3 h-3" />
                </span>
              </div>
            </button>

            <div className="flex items-center gap-3">
              <span className="px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/10 text-slate-300 text-xs font-medium">
                {t.footerSafeBadge}
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* Ψηφιακός Αφηγητής Modal */}
      <DigitalNarratorModal
        isOpen={isNarratorOpen}
        language={language}
        onClose={() => setIsNarratorOpen(false)}
        onNavigateToTab={(tab) => {
          setCurrentTab(tab);
          scrollToTop();
        }}
      />

      {/* Interactive User Guide Modal */}
      <UserGuideModal 
        isOpen={isGuideOpen} 
        language={language}
        onClose={() => setIsGuideOpen(false)} 
      />

      {/* Image Zoom Lightbox Modal */}
      {enlargedImage && (
        <div
          onClick={() => setEnlargedImage(null)}
          className="fixed inset-0 z-50 bg-[#08162c]/90 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn cursor-zoom-out"
          role="dialog"
          aria-modal="true"
          aria-label={enlargedImage.alt}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-lg w-full flex flex-col items-center gap-3 cursor-default"
          >
            <button
              type="button"
              onClick={() => setEnlargedImage(null)}
              className="self-end p-2 rounded-full bg-white/10 hover:bg-[#d4a853] text-white hover:text-[#08162c] border border-white/20 transition shadow-lg cursor-pointer"
              aria-label={language === 'en' ? 'Close' : 'Κλείσιμο'}
            >
              <X className="w-5 h-5" />
            </button>
            <div className="p-2 sm:p-3 rounded-2xl bg-[#0b1d3a] border-2 border-[#d4a853]/60 shadow-2xl">
              <img
                src={enlargedImage.src}
                alt={enlargedImage.alt}
                className="max-h-[75vh] w-auto max-w-full object-contain rounded-xl"
              />
            </div>
            {enlargedImage.caption && (
              <p className="text-[#f8eed8] font-serif font-bold text-base tracking-wide text-center">
                {enlargedImage.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
