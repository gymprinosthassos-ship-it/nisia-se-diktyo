import React, { useState, useMemo } from 'react';
import { translations, type Language } from '../data/translations';
import type { HistoricalEntry } from '../types/database.types';
import { SmartVideoEmbed } from './SmartVideoEmbed';
import { formatArchivalCitation } from '../utils/citationFormatter';
import { 
  Building, 
  Users, 
  BookOpen, 
  Filter, 
  Search, 
  List, 
  AlignCenter, 
  X, 
  MessageSquare, 
  Award, 
  Printer, 
  Compass, 
  Anchor,
  RotateCcw,
  Columns2,
  GitBranch,
  Copy,
  Check
} from 'lucide-react';

interface TimelineViewProps {
  entries: HistoricalEntry[];
  language?: Language;
}

export const TimelineView: React.FC<TimelineViewProps> = ({ entries, language = 'el' }) => {
  const t = translations[language];
  const [selectedPeriod, setSelectedPeriod] = useState<string>('all');
  const [selectedSchool, setSelectedSchool] = useState<string>('all');
  const [selectedLocation, setSelectedLocation] = useState<'all' | 'thasos' | 'chania'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'timeline' | 'list' | 'compare'>('timeline');
  const [activeModalEntry, setActiveModalEntry] = useState<HistoricalEntry | null>(null);
  const [copiedCitation, setCopiedCitation] = useState(false);

  const handleCopyCitation = async (entry: HistoricalEntry) => {
    try {
      await navigator.clipboard.writeText(formatArchivalCitation(entry, language));
      setCopiedCitation(true);
      window.setTimeout(() => setCopiedCitation(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  // Εξαγωγή μοναδικών περιόδων και σχολείων για τα dropdown φίλτρα
  const periods = useMemo(() => {
    const set = new Set(entries.map(e => e.period_tag));
    return Array.from(set);
  }, [entries]);

  const schools = useMemo(() => {
    const map = new Map<string, string>();
    entries.forEach(e => {
      if (e.school) map.set(e.school.id, e.school.name);
    });
    return Array.from(map.entries());
  }, [entries]);

  // Φιλτράρισμα και ταξινόμηση
  const filteredEntries = useMemo(() => {
    return entries
      .filter(entry => {
        const matchesPeriod = selectedPeriod === 'all' || entry.period_tag === selectedPeriod;
        const matchesSchool = selectedSchool === 'all' || entry.school_id === selectedSchool;
        const matchesLocation = 
          selectedLocation === 'all' || 
          entry.location_tag === selectedLocation ||
          (selectedLocation === 'chania' && (entry.location_tag === 'crete' || entry.location_tag === 'chania'));
        const matchesSearch = 
          searchQuery === '' ||
          entry.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          entry.historical_context.toLowerCase().includes(searchQuery.toLowerCase()) ||
          entry.research_question.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesPeriod && matchesSchool && matchesLocation && matchesSearch;
      })
      .sort((a, b) => a.year_numeric - b.year_numeric);
  }, [entries, selectedPeriod, selectedSchool, selectedLocation, searchQuery]);

  const thasosCompareEntries = useMemo(
    () =>
      filteredEntries.filter(
        e => e.location_tag === 'thasos' || e.school_id === 'school-prinos'
      ),
    [filteredEntries]
  );

  const creteCompareEntries = useMemo(
    () =>
      filteredEntries.filter(
        e =>
          e.location_tag === 'chania' ||
          e.location_tag === 'crete' ||
          e.school_id === 'school-chania'
      ),
    [filteredEntries]
  );

  const handlePrint = () => {
    window.print();
  };

  const handleResetFilters = () => {
    setSelectedPeriod('all');
    setSelectedSchool('all');
    setSelectedLocation('all');
    setSearchQuery('');
  };

  const hasActiveFilters = selectedPeriod !== 'all' || selectedSchool !== 'all' || selectedLocation !== 'all' || searchQuery !== '';

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-8">
      {/* Επικεφαλίδα & Εισαγωγή */}
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-amber-50 text-amber-900 border border-amber-300 rounded-full text-xs font-bold uppercase tracking-wider mb-3 shadow-sm">
          <BookOpen className="w-3.5 h-3.5 text-amber-700" />
          <span>{t.timelineBadge}</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold text-slate-900 tracking-tight">
          Νησιά σε Δίκτυο: Θάσος & Κρήτη
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
          {language === 'en' ? (
            <>Collaborative historical research, archival evidence, and oral testimonies by the student research teams of the <strong className="text-blue-900">Junior High School of Prinos (Thassos)</strong> and the <strong className="text-amber-900">3rd Senior High School of Chania (Crete)</strong>.</>
          ) : (
            <>Συνεργατική ιστορική έρευνα, αρχειακά τεκμήρια και προφορικές μαρτυρίες από τις μαθητικές ομάδες του <strong className="text-blue-900">Γυμνασίου Πρίνου Θάσου</strong> και του <strong className="text-amber-900">3ου ΓΕΛ Χανίων</strong>.</>
          )}
        </p>

        {/* Quick Island Location Filter Pills */}
        <div className="no-print mt-6 flex flex-wrap items-center justify-center gap-2">
          <button
            onClick={() => setSelectedLocation('all')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-200 shadow-sm ${
              selectedLocation === 'all'
                ? 'bg-slate-900 text-white shadow-md'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.allRegionsPill}
          </button>
          <button
            onClick={() => setSelectedLocation('thasos')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-200 flex items-center gap-1.5 shadow-sm ${
              selectedLocation === 'thasos'
                ? 'bg-blue-600 text-white shadow-md'
                : 'bg-white text-blue-700 border border-blue-200 hover:bg-blue-50'
            }`}
          >
            <Anchor className="w-3.5 h-3.5" />
            <span>{t.thasosRegionPill}</span>
          </button>
          <button
            onClick={() => setSelectedLocation('chania')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-200 flex items-center gap-1.5 shadow-sm ${
              selectedLocation === 'chania'
                ? 'bg-amber-600 text-white shadow-md'
                : 'bg-white text-amber-700 border border-amber-200 hover:bg-amber-50'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>{t.creteRegionPill}</span>
          </button>
        </div>
      </div>

      {/* Πίνακας Φίλτρων & Αναζήτησης */}
      <div className="no-print bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 mb-10 transition-all hover:shadow-md">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          {/* Αναζήτηση */}
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder={t.searchPlaceholder}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition"
            />
          </div>

          {/* Dropdown Φίλτρα Περιόδου & Σχολείου */}
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <Filter className="w-3.5 h-3.5 text-amber-600" />
              <span>{t.filterLabel}</span>
            </div>

            <select
              value={selectedPeriod}
              onChange={e => setSelectedPeriod(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 font-medium focus:ring-2 focus:ring-amber-500 cursor-pointer"
            >
              <option value="all">{t.allPeriodsOption}</option>
              {periods.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>

            <select
              value={selectedSchool}
              onChange={e => setSelectedSchool(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 font-medium focus:ring-2 focus:ring-amber-500 cursor-pointer"
            >
              <option value="all">{t.allSchoolsOption}</option>
              {schools.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>

            {/* Quick Print Button */}
            <button
              onClick={handlePrint}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5"
              title={t.printTimelineBtn}
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.printTimelineBtn}</span>
            </button>

            {/* Εναλλαγή Προβολής (Timeline vs List vs Compare) */}
            <div className="flex border border-slate-200 rounded-xl overflow-hidden ml-auto shadow-sm">
              <button
                onClick={() => setViewMode('timeline')}
                className={`p-2 transition ${viewMode === 'timeline' ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                title={language === 'en' ? 'Timeline View' : 'Προβολή Χρονολογίου'}
              >
                <AlignCenter className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 transition ${viewMode === 'list' ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                title={language === 'en' ? 'List View' : 'Προβολή Λίστας'}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('compare')}
                className={`px-2.5 py-2 transition flex items-center gap-1 text-xs ${viewMode === 'compare' ? 'bg-[#0b1d3a] text-[#e5c17b] font-bold' : 'bg-slate-50 text-slate-700 hover:bg-slate-100 font-semibold'}`}
                title={language === 'en' ? 'Compare Thassos ⟷ Crete' : 'Σύγκριση Θάσος ⟷ Κρήτη'}
              >
                <Columns2 className="w-4 h-4" />
                <span className="hidden md:inline">
                  {language === 'en' ? 'Compare' : 'Θάσος ⟷ Κρήτη'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Ενεργά αποτελέσματα & Καθαρισμός */}
        <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>{t.foundEntriesPrefix} <strong>{filteredEntries.length}</strong> {t.foundEntriesSuffix}</span>
          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="text-amber-700 hover:text-amber-800 hover:underline font-semibold flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t.clearFiltersBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Προβολή: ΧΡΟΝΟΛΟΓΙΟ (Timeline Mode) */}
      {viewMode === 'timeline' && (
        <div className="relative border-l-2 border-blue-200/80 ml-4 md:ml-32 space-y-10">
          {filteredEntries.length === 0 ? (
            <div className="pl-6 md:pl-10 py-12 text-center text-slate-500">
              <p className="text-base font-semibold">{t.noEntriesFound}</p>
              <button 
                onClick={handleResetFilters}
                className="mt-3 px-4 py-2 bg-amber-500 text-slate-950 text-xs font-bold rounded-xl hover:bg-amber-400 transition"
              >
                {t.resetAllFiltersBtn}
              </button>
            </div>
          ) : (
            filteredEntries.map((entry, idx) => {
              const nextEntry = filteredEntries[idx + 1];
              return (
              <div key={entry.id} className="relative pl-6 md:pl-10 group">
                {/* Χρονολογική Ένδειξη στα αριστερά */}
                <div className="absolute -left-[9px] top-2 w-4 h-4 rounded-full bg-blue-600 ring-4 ring-white shadow-md group-hover:bg-amber-500 group-hover:scale-125 transition-all duration-300"></div>
                <div className="hidden md:block absolute -left-32 top-1 text-right w-24">
                  <span className="text-base font-serif font-bold text-blue-950 block">{entry.year_numeric}</span>
                  <span className="text-xs text-slate-500 font-medium">{entry.date_display}</span>
                </div>

                {/* Κάρτα Γεγονότος */}
                <div 
                  onClick={() => setActiveModalEntry(entry)}
                  className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-sm hover:shadow-xl hover:border-amber-400/70 hover:-translate-y-1 transition-all duration-300 cursor-pointer"
                >
                  <div className="md:hidden text-xs font-bold text-blue-900 mb-2 flex items-center justify-between">
                    <span>{entry.date_display}</span>
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800">{entry.year_numeric}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mb-2.5">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                      {entry.period_tag}
                    </span>

                    {/* Island Location Tag */}
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1 ${
                      entry.location_tag === 'thasos' 
                        ? 'bg-blue-100/70 text-blue-800' 
                        : 'bg-amber-100/70 text-amber-800'
                    }`}>
                      {entry.location_tag === 'thasos' ? <Anchor className="w-3 h-3" /> : <Compass className="w-3 h-3" />}
                      <span>{entry.location_tag === 'thasos' ? 'Θάσος' : 'Κρήτη'}</span>
                    </span>

                    <div className="flex items-center gap-1 text-xs text-slate-500">
                      <Building className="w-3.5 h-3.5 text-slate-400" />
                      <span>{entry.school?.name}</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-slate-500">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>{entry.team?.name}</span>
                    </div>
                  </div>

                  <h3 className="text-lg sm:text-xl font-serif font-bold text-slate-900 group-hover:text-blue-700 transition leading-snug">
                    {entry.title}
                  </h3>

                  <p className="mt-2 text-sm text-slate-600 line-clamp-3 leading-relaxed">
                    {entry.historical_context}
                  </p>

                  {/* Ερευνητικό Ερώτημα Highlight */}
                  <div className="mt-3.5 p-3 bg-amber-50/80 border-l-4 border-amber-400 rounded-r-xl text-xs text-amber-950">
                    <span className="font-bold text-amber-900">{t.researchQuestionLabel} </span>
                    {entry.research_question}
                  </div>

                  {/* Πηγές / Video Banner Preview */}
                  {entry.sources && entry.sources.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">Τεκμήρια ({entry.sources.length}):</span>
                      {entry.sources.map(s => (
                        <span key={s.id} className="bg-slate-100 px-2 py-0.5 rounded text-[11px] text-slate-600 font-medium">
                          {s.source_type === 'video_link' ? '🎥 Βίντεο' : s.source_type === 'oral_history' ? '🎙️ Μαρτυρία' : '📄 Έγγραφο'}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Σχόλιο Συνεργαζόμενου Σχολείου Badge */}
                  {entry.partner_comment && (
                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs text-indigo-700 font-semibold">
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{t.partnerSchoolContribution}</span>
                    </div>
                  )}
                </div>

                {/* Νήμα Αιτίας & Σχέσης (ClioVis Causal Link) */}
                {nextEntry && (
                  <div className="mt-4 ml-2 inline-flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-50/90 border border-amber-200/90 text-xs text-amber-950 shadow-2xs">
                    <GitBranch className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span className="font-bold">
                      {language === 'en' ? 'Causal Thread:' : 'Νήμα Αιτίας:'}
                    </span>
                    <span>
                      {entry.year_numeric} → {nextEntry.year_numeric} ({nextEntry.period_tag})
                    </span>
                  </div>
                )}
              </div>
              );
            })
          )}
        </div>
      )}

      {/* Προβολή: ΛΙΣΤΑ (Accessible List View) */}
      {viewMode === 'list' && (
        <div className="space-y-3">
          {filteredEntries.map(entry => (
            <div 
              key={entry.id}
              onClick={() => setActiveModalEntry(entry)}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow-md hover:border-amber-400 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                  <span className="font-serif font-bold text-blue-900 text-sm">{entry.year_numeric}</span>
                  <span>•</span>
                  <span>{entry.date_display}</span>
                  <span>•</span>
                  <span className="text-blue-700 font-medium">{entry.school?.name}</span>
                </div>
                <h3 className="text-base font-serif font-bold text-slate-900 hover:text-blue-700">
                  {entry.title}
                </h3>
              </div>
              <button className="px-3.5 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-xs font-semibold hover:bg-blue-100 self-start sm:self-auto shrink-0 transition">
                {t.viewDetailsBtn}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Προβολή: ΣΥΓΚΡΙΣΗ ΔΙΠΛΑ-ΔΙΠΛΑ (Θάσος ⟷ Κρήτη) */}
      {viewMode === 'compare' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#0b1d3a] text-white border border-[#d4a853]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Columns2 className="w-4 h-4 text-[#e5c17b]" />
              <span className="font-bold">
                {language === 'en'
                  ? 'Cross-Island Comparative View: Thassos ⟷ Crete'
                  : 'Συγκριτική Προβολή Δίπλα-Δίπλα: Θάσος ⟷ Κρήτη'}
              </span>
            </div>
            <span className="text-[#f8eed8]/85">
              {language === 'en'
                ? 'Parallel institutional, economic & maritime traces (19th century)'
                : 'Παράλληλα θεσμικά, οικονομικά & ναυτικά τεκμήρια (19ος αιώνας)'}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Αριστερή Στήλη: Θάσος */}
            <div className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/40 p-4">
              <div className="flex items-center justify-between border-b border-blue-200 pb-2">
                <div className="flex items-center gap-2 text-blue-950 font-serif font-bold text-lg">
                  <Anchor className="w-4 h-4 text-blue-700" />
                  <span>{language === 'en' ? 'Thassos (Prinos High School)' : 'Θάσος (Γυμνάσιο Πρίνου)'}</span>
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                  {thasosCompareEntries.length}
                </span>
              </div>
              {thasosCompareEntries.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">{t.noEntriesFound}</p>
              ) : (
                thasosCompareEntries.map(entry => (
                  <div
                    key={entry.id}
                    onClick={() => setActiveModalEntry(entry)}
                    className="bg-white rounded-xl border border-blue-200/80 p-4 shadow-sm hover:shadow-md hover:border-blue-400 transition cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-blue-900 font-bold">
                      <span>{entry.date_display}</span>
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800">{entry.period_tag}</span>
                    </div>
                    <h3 className="text-base font-serif font-bold text-slate-900">{entry.title}</h3>
                    <p className="text-xs text-slate-600 line-clamp-3">{entry.historical_context}</p>
                    {entry.partner_comment && (
                      <div className="p-2.5 rounded-lg bg-indigo-50/80 border-l-2 border-indigo-600 text-[11px] text-indigo-950 italic">
                        «{entry.partner_comment}»
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Δεξιά Στήλη: Κρήτη */}
            <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/40 p-4">
              <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                <div className="flex items-center gap-2 text-amber-950 font-serif font-bold text-lg">
                  <Compass className="w-4 h-4 text-amber-700" />
                  <span>{language === 'en' ? 'Crete / Chania (3rd Lyceum)' : 'Κρήτη / Χανιά (3ο ΓΕΛ Χανίων)'}</span>
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                  {creteCompareEntries.length}
                </span>
              </div>
              {creteCompareEntries.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">{t.noEntriesFound}</p>
              ) : (
                creteCompareEntries.map(entry => (
                  <div
                    key={entry.id}
                    onClick={() => setActiveModalEntry(entry)}
                    className="bg-white rounded-xl border border-amber-200/80 p-4 shadow-sm hover:shadow-md hover:border-amber-400 transition cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-amber-900 font-bold">
                      <span>{entry.date_display}</span>
                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-900">{entry.period_tag}</span>
                    </div>
                    <h3 className="text-base font-serif font-bold text-slate-900">{entry.title}</h3>
                    <p className="text-xs text-slate-600 line-clamp-3">{entry.historical_context}</p>
                    {entry.partner_comment && (
                      <div className="p-2.5 rounded-lg bg-indigo-50/80 border-l-2 border-indigo-600 text-[11px] text-indigo-950 italic">
                        «{entry.partner_comment}»
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL ΑΝΑΛΥΤΙΚΗΣ ΠΡΟΒΟΛΗΣ ΤΕΚΜΗΡΙΟΥ & ΠΗΓΩΝ */}
      {activeModalEntry && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="parchment-modal-bg rounded-2xl max-w-3xl w-full p-6 sm:p-8 max-h-[90vh] overflow-y-auto shadow-2xl relative animate-fadeIn">
            {/* Κουμπί κλεισίματος */}
            <button
              onClick={() => setActiveModalEntry(null)}
              className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition focus:outline-none"
              aria-label="Κλείσιμο παραθύρου"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Tags & Μεταδεδομένα */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                {activeModalEntry.period_tag}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                {activeModalEntry.date_display} ({activeModalEntry.year_numeric})
              </span>
              {language === 'en' && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900 border border-amber-200">
                  🏛️ {t.originalLanguageNotice}
                </span>
              )}
            </div>

            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900 mb-4 leading-tight">
              {activeModalEntry.title}
            </h2>

            {/* Πληροφορίες Ομάδας */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-xl mb-6 text-xs text-slate-600 border border-slate-100">
              <div className="flex items-center gap-2">
                <Building className="w-4 h-4 text-blue-600 shrink-0" />
                <span><strong>{language === "en" ? "School:" : "Σχολείο:"}</strong> {activeModalEntry.school?.name} ({activeModalEntry.school?.city})</span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600 shrink-0" />
                <span><strong>{language === "en" ? "Research Wing:" : "Ερευνητική Ομάδα:"}</strong> {activeModalEntry.team?.name}</span>
              </div>
            </div>

            {/* Ερευνητικό Ερώτημα */}
            <div className="mb-6 p-4 bg-amber-50 rounded-xl border-l-4 border-amber-500">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 mb-1">
                {t.researchQuestionLabel.replace(":", "")}
              </h4>
              <p className="text-sm font-medium text-amber-950">
                {activeModalEntry.research_question}
              </p>
            </div>

            {/* Ιστορικό Πλαίσιο */}
            <div className="mb-6">
              <h4 className="text-sm font-serif font-bold text-slate-900 mb-2">
                {t.historicalContextModalLabel}
              </h4>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {activeModalEntry.historical_context}
              </p>
            </div>

            {/* Πηγές & Τεκμήρια (Video Embeds / Εικόνες) */}
            {activeModalEntry.sources && activeModalEntry.sources.length > 0 && (
              <div className="mb-6">
                <h4 className="text-sm font-serif font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <Award className="w-4 h-4 text-blue-600" />
                  <span>{t.primarySourcesModalLabel}</span>
                </h4>
                <div className="space-y-4">
                  {activeModalEntry.sources.map(source => (
                    <div key={source.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-bold text-sm text-slate-900">{source.title}</span>
                        <span className="text-[11px] px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-medium">
                          {source.source_type}
                        </span>
                      </div>

                      {/* Video Embed αν υπάρχει */}
                      {source.source_url && (
                        <SmartVideoEmbed url={source.source_url} title={source.title} />
                      )}

                      {/* Κριτική Πηγής */}
                      <div className="mt-3 text-xs text-slate-600">
                        <span className="font-semibold text-slate-800">{t.sourceCritiqueLabel} </span>
                        {source.critique_notes}
                      </div>

                      <div className="mt-2 pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between text-[11px] text-slate-500">
                        <span><strong>{t.sourceHolderLabel}</strong> {source.origin_holder}</span>
                        <span><strong>{t.sourceLicenceLabel}</strong> {source.licence_type}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Ιστορική Ερμηνεία */}
            <div className="mb-6 p-4 bg-blue-50/70 rounded-xl border border-blue-200">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-900 mb-1">
                {t.teamInterpretationLabel}
              </h4>
              <p className="text-sm text-slate-800 leading-relaxed">
                {activeModalEntry.interpretation}
              </p>
            </div>

            {/* Συνεισφορά Συνεργαζόμενου Σχολείου */}
            {activeModalEntry.partner_comment && (
              <div className="mb-6 p-4 bg-indigo-50 rounded-xl border-l-4 border-indigo-600">
                <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-900 mb-1 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{t.partnerCounterpointLabel}</span>
                </h4>
                <p className="text-sm text-indigo-950 italic">
                  «{activeModalEntry.partner_comment}»
                </p>
              </div>
            )}

            {/* Καρτέλα Έκθεσης & Βιβλιογραφικής Αναφοράς (Europeana Standard) */}
            <div className="p-4 bg-[#f6efe2]/85 rounded-xl border border-[#d6c6ad] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-950">
                  {language === 'en'
                    ? 'EXHIBITION CARD & BIBLIOGRAPHIC CITATION (EUROPEANA)'
                    : 'ΚΑΡΤΕΛΑ ΕΚΘΕΣΗΣ & ΒΙΒΛΙΟΓΡΑΦΙΚΗ ΑΝΑΦΟΡΑ (EUROPEANA)'}
                </span>
                <div className="no-print flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyCitation(activeModalEntry)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-amber-50 border border-[#cbb89b] text-[11px] font-bold text-slate-800 transition"
                  >
                    {copiedCitation ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-amber-700" />}
                    <span>
                      {copiedCitation
                        ? (language === 'en' ? 'Copied!' : 'Αντιγράφηκε!')
                        : (language === 'en' ? 'Copy Citation' : 'Αντιγραφή Αναφοράς')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0b1d3a] hover:bg-[#14305c] text-white text-[11px] font-bold transition"
                  >
                    <Printer className="w-3 h-3 text-[#e5c17b]" />
                    <span>{language === 'en' ? 'Print Card' : 'Εκτύπωση Καρτέλας'}</span>
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed bg-white/80 p-2.5 rounded-lg border border-[#e5dac9] select-all">
                {formatArchivalCitation(activeModalEntry, language)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
