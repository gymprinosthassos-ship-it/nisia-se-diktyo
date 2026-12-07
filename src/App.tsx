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
  HelpCircle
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

  return (
    <div className="min-h-screen bg-[#f0f6fa] flex flex-col selection:bg-amber-500 selection:text-slate-900">
      {/* Top Navbar */}
      <header className="no-print sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-16 sm:h-20 flex items-center justify-between gap-2 xl:gap-4">
          {/* Logo & Τίτλος */}
          <div 
            onClick={() => {
              setCurrentTab('identity');
              setIsMobileMenuOpen(false);
            }}
            className="flex items-center gap-2.5 sm:gap-3 cursor-pointer group shrink-0"
          >
            <div className="relative shrink-0 w-10 h-10 sm:w-12 sm:h-12">
              <img 
                src="/logo.jpg" 
                alt="Διασχολικό Εργαστήριο Ψηφιακής Τοπικής Ιστορίας" 
                className="w-full h-full rounded-full border-2 border-amber-400 shadow-md object-cover group-hover:scale-105 group-hover:border-amber-300 transition duration-300"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-blue-500 border-2 border-slate-900 rounded-full" title="Active"></span>
            </div>
            <div className="shrink-0">
              <div className="text-sm sm:text-base font-serif font-bold text-white tracking-tight leading-tight group-hover:text-amber-300 transition whitespace-nowrap">
                {language === 'en' ? 'Local History Lab' : 'Εργαστήριο Ιστορίας'}
              </div>
              <div className="text-[11px] sm:text-xs text-amber-200/80 font-serif whitespace-nowrap">
                {language === 'en' ? 'Thassos & Crete (19th c.)' : 'Θάσος & Κρήτη (19ος αι.)'}
              </div>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentTab(item.id)}
                  className={`relative px-2.5 py-2 xl:px-3 xl:py-2 rounded-xl text-xs font-bold transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/20'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0 ${isActive ? 'text-slate-950' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute -bottom-1 left-2.5 right-2.5 h-0.5 bg-amber-300 rounded-full"></span>
                  )}
                </button>
              );
            })}

            {/* Language Switcher [ EL | EN ] */}
            <div className="ml-1 flex items-center bg-slate-800/95 border border-slate-700 rounded-xl p-0.5 text-xs font-bold shadow-inner" aria-label={t.langSwitchAria}>
              <button
                onClick={() => handleLanguageChange('el')}
                className={`px-2 py-1 rounded-lg transition-all flex items-center gap-1 ${
                  language === 'el'
                    ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Ελληνικά"
              >
                <span>🇬🇷</span>
                <span className="text-[11px]">EL</span>
              </button>
              <button
                onClick={() => handleLanguageChange('en')}
                className={`px-2 py-1 rounded-lg transition-all flex items-center gap-1 ${
                  language === 'en'
                    ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="English"
              >
                <span>🇬🇧</span>
                <span className="text-[11px]">EN</span>
              </button>
            </div>

            {/* Digital Narrator Button */}
            <button
              onClick={() => setIsNarratorOpen(true)}
              className="ml-1 px-3 py-2 rounded-xl text-xs font-bold text-amber-200 hover:text-white bg-slate-800/90 hover:bg-slate-700/80 border border-amber-500/40 hover:border-amber-400 transition flex items-center gap-2 shadow-sm"
              title={language === 'en' ? "19th Century Digital Narrator" : "Ψηφιακός Αφηγητής 19ου Αιώνα"}
            >
              <div className="w-5 h-5 rounded-full overflow-hidden border border-amber-400 shrink-0">
                <Traveler19thAvatar className="w-full h-full object-cover" showBorder={false} />
              </div>
              <span className="hidden lg:inline">{language === 'en' ? 'Narrator' : 'Αφηγητής'}</span>
            </button>

            {/* Help & Guide Button */}
            <button
              onClick={() => setIsGuideOpen(true)}
              className="ml-1 px-3 py-2 rounded-xl text-xs font-bold text-amber-300 hover:text-white bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition flex items-center gap-1.5 shadow-sm"
              title="Εγχειρίδιο Χρήσης & Βοήθεια"
            >
              <HelpCircle className="w-4 h-4 text-amber-400" />
              <span>{t.helpButton}</span>
            </button>
          </nav>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="lg:hidden p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
            aria-label="Μενού πλοήγησης"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="lg:hidden bg-slate-900 border-b border-slate-800 px-4 pt-2 pb-6 space-y-2 animate-fadeIn">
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
                  className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold flex items-center gap-3 transition ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 font-black'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <div>
                    <div>{item.label}</div>
                    <div className={`text-[11px] font-normal ${isActive ? 'text-slate-900' : 'text-slate-400'}`}>
                      {item.desc}
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Mobile Narrator Button */}
            <button
              onClick={() => {
                setIsNarratorOpen(true);
                setIsMobileMenuOpen(false);
              }}
              className="w-full text-left px-4 py-3 rounded-xl text-sm font-bold flex items-center gap-3 text-amber-200 bg-slate-800/80 border border-amber-500/30 hover:bg-amber-500/20 transition"
            >
              <div className="w-7 h-7 rounded-full overflow-hidden border border-amber-400 shrink-0">
                <Traveler19thAvatar className="w-full h-full object-cover" showBorder={false} />
              </div>
              <div>
                <div>{language === 'en' ? '19th C. Digital Narrator' : 'Ψηφιακός Αφηγητής 19ου Αιώνα'}</div>
                <div className="text-[11px] font-normal text-amber-300/80">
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
              className="w-full text-left px-4 py-3 rounded-xl text-sm font-bold flex items-center gap-3 text-amber-300 bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 transition"
            >
              <HelpCircle className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <div>Εγχειρίδιο Χρήσης & Βοήθεια</div>
                <div className="text-[11px] font-normal text-amber-200/80">Οδηγίες για μαθητές & καθηγητές</div>
              </div>
            </button>

            <div className="pt-3 mt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 px-2">
              <span>{t.prinosSchoolBadge} ⟷ 3ο ΓΕΛ Χανίων</span>
              <span className="text-amber-400 font-bold">2026-2027</span>
            </div>
          </div>
        )}
      </header>

      {/* Hero Banner with Historical Aesthetic & Artwork Background */}
      <section className="no-print relative bg-slate-950 text-white pt-12 pb-16 sm:pb-20 px-4 overflow-hidden border-b border-slate-800">
        {/* Background Artwork Layer (clearly visible, saturated historical illustration) */}
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-80 filter saturate-125 contrast-110 pointer-events-none scale-105"
          style={{ backgroundImage: `url('/logo.jpg')` }}
        />
        {/* Soft Localized Dark Overlays to ensure text is crisp and readable */}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/35 to-slate-950/45 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-slate-950/60 pointer-events-none" />

        {/* Subtle background glow */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-0 left-10 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative max-w-6xl mx-auto flex flex-col justify-center min-h-[170px] sm:min-h-[210px]">
          {/* Title with Circular Seal Medallion */}
          <div className="flex flex-col sm:flex-row items-center sm:items-center text-center sm:text-left gap-6">
            <div className="relative shrink-0 group mx-auto sm:mx-0">
              <img 
                src="/logo.jpg" 
                alt="Σφραγίδα Διασχολικού Εργαστηρίου" 
                className="w-24 h-24 sm:w-32 sm:h-32 rounded-full border-2 border-amber-400 shadow-2xl object-cover ring-4 ring-amber-500/30 group-hover:scale-105 group-hover:border-amber-300 transition duration-300"
              />
            </div>
            <div>
              <h1 className="text-xl sm:text-3xl lg:text-4xl font-serif font-bold text-white tracking-tight leading-snug drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                {t.labTitle}
              </h1>
              <div className="inline-block mt-2 px-3 py-1 bg-amber-500/20 border border-amber-400/40 rounded-full text-amber-300 font-semibold text-xs sm:text-sm tracking-wide">
                {language === 'en' ? 'Academic Year 2026 – 2027' : 'Σχολικό Έτος 2026 – 2027'}
              </div>
              <p className="text-sm sm:text-base text-slate-200 mt-2 max-w-2xl font-serif drop-shadow-[0_1px_5px_rgba(0,0,0,0.9)]">
                {language === 'en' 
                  ? '«Islands in Network: Thassos & Crete in the Ottoman Mediterranean of Muhammad Ali (19th Century)»' 
                  : '«Νησιά σε Δίκτυο: Θάσος & Κρήτη στην Οθωμανική Μεσόγειο του Μεχμέτ Αλή (19ος Αιώνας)»'}
              </p>
            </div>
          </div>
        </div>

        {/* Decorative Wave Divider Transition to Light Content */}
        <div className="absolute bottom-0 left-0 right-0 w-full overflow-hidden leading-none pointer-events-none">
          <svg 
            className="relative block w-full h-6 sm:h-9" 
            data-name="Layer 1" 
            xmlns="http://www.w3.org/2000/svg" 
            viewBox="0 0 1200 120" 
            preserveAspectRatio="none"
          >
            <path 
              d="M321.39,56.44c58-10.79,114.16-30.13,172-41.86,82.39-16.72,168.19-17.73,250.45-.39C823.78,31,906.67,72,985.66,92.83c70.05,18.48,146.53,26.09,214.34,3V120H0V95.8C59.71,118.08,130.83,121.31,192,108.79,235.8,99.78,278.43,76.54,321.39,56.44Z" 
              fill="#f0f6fa"
            ></path>
          </svg>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="flex-1">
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
          className="no-print fixed bottom-6 right-6 z-30 p-3 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-amber-300"
          title="Επιστροφή στην κορυφή"
          aria-label="Επιστροφή στην κορυφή"
        >
          <ChevronUp className="w-5 h-5 stroke-[2.5]" />
        </button>
      )}

      {/* Rich Multi-Column Footer */}
      <footer className="no-print bg-slate-900 text-slate-300 border-t border-slate-800 pt-12 pb-8 text-xs">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-slate-800">
            {/* Identity Column */}
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-3">
                <img 
                  src="/logo.jpg" 
                  alt="Logo" 
                  className="w-10 h-10 rounded-full border border-amber-400 object-cover"
                />
                <div>
                  <span className="font-serif font-bold text-white text-base block tracking-tight">
                    {t.labTitle}
                  </span>
                  <span className="text-[11px] text-amber-400">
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
              <span className="text-white font-bold text-xs uppercase tracking-wider block mb-3">
                ΠΛΟΗΓΗΣΗ
              </span>
              <ul className="space-y-2">
                <li>
                  <button
                    onClick={() => {
                      setCurrentTab('identity');
                      scrollToTop();
                    }}
                    className="hover:text-amber-400 transition flex items-center gap-2"
                  >
                    <span className="text-amber-400">•</span>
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
                      className="hover:text-amber-400 transition flex items-center gap-2"
                    >
                      <span className="text-amber-400">•</span>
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
                    className="hover:text-amber-400 transition flex items-center gap-2 text-amber-300 font-medium"
                  >
                    <span className="text-amber-400">★</span>
                    <span>Εγχειρίδιο Χρήσης (Οδηγός)</span>
                  </button>
                </li>
              </ul>
            </div>

            {/* Schools & Credits Column */}
            <div className="md:col-span-4 space-y-2.5">
              <span className="text-white font-bold text-xs uppercase tracking-wider block mb-3">
                {t.footerSchoolsTitle}
              </span>
              <div className="space-y-2 text-slate-400">
                <div className="flex items-start gap-2">
                  <Anchor className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-200 block">{t.prinosSchoolBadge}</strong>
                    <span className="text-[11px]">{t.footerPrinosDesc}</span>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <ChaniaLighthouseIcon className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-200 block">{t.chaniaSchoolBadge}</strong>
                    <span className="text-[11px]">{t.footerChaniaDesc}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-6 text-slate-400 text-xs border-t border-slate-800/80 mt-6">
            <p className="text-slate-400 text-xs sm:text-sm">
              {t.footerCopyright}
            </p>

            {/* Developer Credit: Ανάπτυξη Ιστοσελίδας & Logo (Μεγάλο & Ευανάγνωστο) */}
            <div className="flex items-center gap-4 px-4 py-2.5 rounded-2xl bg-slate-950/90 border border-slate-800 shadow-xl hover:border-amber-500/50 transition duration-300 group">
              <span className="text-slate-200 font-serif font-bold text-sm sm:text-base tracking-wide">
                Ανάπτυξη Ιστοσελίδας:
              </span>
              <img 
                src="/anaskalli-logo.png" 
                alt="ANASKALLI" 
                className="h-20 sm:h-24 w-auto object-contain rounded-lg shadow-lg group-hover:scale-105 transition duration-300 border border-amber-400/30 ring-2 ring-amber-500/10"
              />
            </div>

            <div className="flex items-center gap-3">
              <span className="px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-300 text-xs font-medium">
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
    </div>
  );
}

export default App;
