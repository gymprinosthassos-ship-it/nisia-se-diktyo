import React, { useState, useEffect, useMemo } from 'react';
import {
  Archive,
  FileText,
  Image as ImageIcon,
  Landmark,
  Mic,
  Video,
  Plus,
  Search,
  Calendar,
  MapPin,
  Users,
  Building,
  X,
  Upload,
  Link as LinkIcon,
  ExternalLink,
  Trash2,
  Lock,
  CheckCircle2,
  ArrowUpDown,
  FolderOpen,
  Anchor,
  Edit3,
  Paperclip,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { ChaniaLighthouseIcon } from './ChaniaLighthouseIcon';
import { SmartVideoEmbed } from './SmartVideoEmbed';
import { compressHistoricalImage } from '../utils/imageCompressor';
import {
  type MediaAttachmentItem,
  MAX_DOCUMENT_SIZE_BYTES,
  isImageDataOrUrl,
  isDocDataUrl,
  getDocDownloadName,
  parseMediaItems,
  serializeMediaItems,
  readFileAsDataUrl,
} from '../utils/mediaAttachments';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import type { RepositorySource, RepositorySourceType } from '../types/database.types';
import type { Language } from '../data/translations';

interface SourcesRepositoryViewProps {
  language?: Language;
}

const STORAGE_KEY = 'nisia_sources_repository_v1';
const SECURITY_PIN = '64010';

const SOURCE_TYPES: {
  id: RepositorySourceType;
  labelEl: string;
  labelEn: string;
  icon: React.FC<{ className?: string }>;
  badgeClass: string;
}[] = [
  {
    id: 'document',
    labelEl: 'Έγγραφο / Κείμενο',
    labelEn: 'Document / Text',
    icon: FileText,
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300'
  },
  {
    id: 'photograph',
    labelEl: 'Φωτογραφία',
    labelEn: 'Photograph',
    icon: ImageIcon,
    badgeClass: 'bg-blue-100 text-blue-900 border-blue-300'
  },
  {
    id: 'monument',
    labelEl: 'Μνημείο / Κτίσμα',
    labelEn: 'Monument / Site',
    icon: Landmark,
    badgeClass: 'bg-stone-200 text-stone-900 border-stone-300'
  },
  {
    id: 'oral_history',
    labelEl: 'Προφορική Μαρτυρία',
    labelEn: 'Oral Testimony',
    icon: Mic,
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-300'
  },
  {
    id: 'video',
    labelEl: 'Βίντεο',
    labelEn: 'Video',
    icon: Video,
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300'
  }
];

function extractYearFromDate(dateStr: string): number {
  const match = dateStr.match(/\b(1[5-9]\d{2}|20\d{2})\b/);
  if (match) return parseInt(match[1], 10);
  return 1850; // default 19th c. fallback for sorting
}

export const SourcesRepositoryView: React.FC<SourcesRepositoryViewProps> = ({ language = 'el' }) => {
  const isEn = language === 'en';

  // Καθαρό ξεκίνημα — χωρίς ψεύτικα δείγματα
  const [sources, setSources] = useState<RepositorySource[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  // Filters & Sorting
  const [selectedType, setSelectedType] = useState<'all' | RepositorySourceType>('all');
  const [selectedIsland, setSelectedIsland] = useState<'all' | 'thasos' | 'chania' | 'both'>('all');
  const [sortBy, setSortBy] = useState<'oldest' | 'newest' | 'recent'>('oldest');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals & UI State
  const [activeSource, setActiveSource] = useState<RepositorySource | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string>('');

  // Form State
  const [title, setTitle] = useState('');
  const [sourceType, setSourceType] = useState<RepositorySourceType>('document');
  const [dateDisplay, setDateDisplay] = useState('');
  const [island, setIsland] = useState<'thasos' | 'chania' | 'both'>('thasos');
  const [teamName, setTeamName] = useState('');
  const [originHolder, setOriginHolder] = useState('');
  const [description, setDescription] = useState('');
  const [mediaMode, setMediaMode] = useState<'upload' | 'link'>('upload');
  const [uploadedFiles, setUploadedFiles] = useState<MediaAttachmentItem[]>([]);
  const [mediaLink, setMediaLink] = useState('');
  const [driveLink, setDriveLink] = useState('');
  const [isCompressing, setIsCompressing] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [editingSource, setEditingSource] = useState<RepositorySource | null>(null);
  const [formError, setFormError] = useState('');

  // Φόρτωση ζωντανών δεδομένων από Supabase (αν έχει δημιουργηθεί ο πίνακας)
  useEffect(() => {
    async function fetchLiveSources() {
      if (!isSupabaseConfigured()) return;
      try {
        const { data, error } = await supabase
          .from('repository_sources')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && data) {
          setSources(data as RepositorySource[]);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
          } catch {
            // ignore
          }
        }
      } catch {
        // Fallback silently to localStorage if table not created yet
      }
    }
    fetchLiveSources();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4000);
  };

  const resetForm = () => {
    setTitle('');
    setSourceType('document');
    setDateDisplay('');
    setIsland('thasos');
    setTeamName('');
    setOriginHolder('');
    setDescription('');
    setMediaMode('upload');
    setUploadedFiles([]);
    setMediaLink('');
    setDriveLink('');
    setPinInput('');
    setFormError('');
    setEditingSource(null);
  };

  const handleStartEditSource = (src: RepositorySource) => {
    setEditingSource(src);
    setTitle(src.title);
    setSourceType(src.source_type);
    setDateDisplay(src.date_display);
    setIsland(src.island);
    setTeamName(src.team_name);
    setOriginHolder(src.origin_holder);
    setDescription(src.description);
    const parsed = parseMediaItems(src.media_url);
    const files = parsed.filter(m => m.url.startsWith('data:') || isImageDataOrUrl(m.url));
    const extLink = parsed.find(m => !m.url.startsWith('data:') && !isImageDataOrUrl(m.url))?.url || '';
    setUploadedFiles(files);
    setMediaLink(extLink);
    setDriveLink(src.drive_link || '');
    setMediaMode(files.length === 0 && extLink ? 'link' : 'upload');
    setPinInput('');
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setFormError('');
    setIsCompressing(true);
    try {
      const newItems: MediaAttachmentItem[] = [];
      const oversizedNames: string[] = [];

      for (const file of files) {
        if (file.type.startsWith('image/')) {
          const compressed = await compressHistoricalImage(file);
          const dataUrl = await readFileAsDataUrl(compressed);
          newItems.push({ url: dataUrl, name: file.name });
        } else {
          if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
            oversizedNames.push(file.name);
            continue;
          }
          const dataUrl = await readFileAsDataUrl(file);
          newItems.push({ url: dataUrl, name: file.name });
        }
      }

      if (newItems.length > 0) {
        setUploadedFiles(prev => [...prev, ...newItems]);
      }
      if (oversizedNames.length > 0) {
        setFormError(
          isEn
            ? `File(s) too large (> 2.5 MB): ${oversizedNames.join(', ')}. Please upload large documents to Google Drive and paste the link.`
            : `Πολύ μεγάλο αρχείο (> 2,5 MB): ${oversizedNames.join(', ')}. Για μεγάλα έγγραφα προτιμήστε ανέβασμα στο Google Drive και επικόλληση του συνδέσμου.`
        );
      }
    } catch {
      setFormError(isEn ? 'Could not process one or more files.' : 'Αδυναμία επεξεργασίας ενός ή περισσότερων αρχείων.');
    } finally {
      setIsCompressing(false);
      e.target.value = '';
    }
  };

  const handleSaveSource = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!title.trim() || !dateDisplay.trim() || !description.trim()) {
      setFormError(
        isEn
          ? 'Please fill in the Title, Date, and Description.'
          : 'Παρακαλώ συμπλήρωσε Τίτλο, Χρονολογία και Περιγραφή.'
      );
      return;
    }

    if (pinInput.trim() !== SECURITY_PIN) {
      setFormError(
        isEn
          ? 'Invalid security PIN! Please enter the valid educator/team code.'
          : 'Λάθος κωδικός ασφαλείας! Παρακαλώ εισάγετε τον έγκυρο κωδικό.'
      );
      return;
    }

    const combinedMedia: MediaAttachmentItem[] = [
      ...uploadedFiles,
      ...(mediaLink.trim() ? [{ url: mediaLink.trim() }] : []),
    ];
    const serializedMedia = serializeMediaItems(combinedMedia);

    if (editingSource) {
      const updatedSource: RepositorySource = {
        ...editingSource,
        title: title.trim(),
        source_type: sourceType,
        date_display: dateDisplay.trim(),
        year_sort: extractYearFromDate(dateDisplay.trim()),
        island,
        team_name: teamName.trim() || (isEn ? 'Research Team' : 'Ερευνητική Ομάδα'),
        origin_holder: originHolder.trim() || (isEn ? 'School Archive' : 'Σχολικό Αρχείο'),
        description: description.trim(),
        media_url: serializedMedia,
        drive_link: driveLink.trim() || null,
      };

      const updated = sources.map(s => s.id === editingSource.id ? updatedSource : s);
      setSources(updated);
      if (activeSource?.id === editingSource.id) {
        setActiveSource(updatedSource);
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore quota
      }

      let syncedCloud = false;
      const cloudEnabled = isSupabaseConfigured();
      if (cloudEnabled) {
        try {
          const { id: _id, created_at: _createdAt, ...updatePayload } = updatedSource;
          const { data, error } = await supabase
            .from('repository_sources')
            .update(updatePayload)
            .eq('id', editingSource.id)
            .select();
          if (!error && data && data.length > 0) syncedCloud = true;
        } catch {
          // ignore
        }
      }

      setIsAddModalOpen(false);
      resetForm();
      showToast(
        syncedCloud
          ? isEn
            ? 'Source updated & synced live!'
            : 'Η πηγή ενημερώθηκε ζωντανά στη βάση!'
          : cloudEnabled
          ? isEn
            ? 'Saved locally only (check Supabase UPDATE permissions).'
            : 'Αποθηκεύτηκε μόνο τοπικά (ελέγξτε τα δικαιώματα UPDATE στη βάση).'
          : isEn
          ? 'Source updated successfully!'
          : 'Η πηγή ενημερώθηκε με επιτυχία!'
      );
      return;
    }

    const newSource: RepositorySource = {
      id: `src-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      source_type: sourceType,
      date_display: dateDisplay.trim(),
      year_sort: extractYearFromDate(dateDisplay.trim()),
      island,
      team_name: teamName.trim() || (isEn ? 'Research Team' : 'Ερευνητική Ομάδα'),
      origin_holder: originHolder.trim() || (isEn ? 'School Archive' : 'Σχολικό Αρχείο'),
      description: description.trim(),
      media_url: serializedMedia,
      drive_link: driveLink.trim() || null,
      created_at: new Date().toISOString()
    };

    const updated = [newSource, ...sources];
    setSources(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore quota
    }

    let syncedCloud = false;
    if (isSupabaseConfigured()) {
      try {
        const { error } = await supabase.from('repository_sources').insert([newSource]);
        if (!error) syncedCloud = true;
      } catch {
        // fallback local
      }
    }

    setIsAddModalOpen(false);
    resetForm();
    showToast(
      syncedCloud
        ? isEn
          ? 'Source saved & synced live!'
          : 'Η πηγή αποθηκεύτηκε ζωντανά στη βάση!'
        : isEn
        ? 'Source saved locally!'
        : 'Η πηγή αποθηκεύτηκε στο αποθετήριο!'
    );
  };

  const handleDeleteSource = async (sourceToDelete: RepositorySource) => {
    const pin = window.prompt(
      isEn
        ? 'Enter the Security PIN to permanently delete this source:'
        : 'Εισάγετε τον Κωδικό Ασφαλείας για οριστική διαγραφή αυτής της πηγής:'
    );
    if (pin !== SECURITY_PIN) {
      if (pin !== null) {
        alert(isEn ? 'Incorrect security PIN.' : 'Λάθος κωδικός ασφαλείας.');
      }
      return;
    }

    const updated = sources.filter(s => s.id !== sourceToDelete.id);
    setSources(updated);
    setActiveSource(null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }

    if (isSupabaseConfigured()) {
      try {
        await supabase.from('repository_sources').delete().eq('id', sourceToDelete.id);
      } catch {
        // ignore
      }
    }

    showToast(isEn ? 'Source deleted.' : 'Η πηγή διαγράφηκε.');
  };

  // Filtered and Sorted list
  const filteredSources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = sources.filter(item => {
      if (selectedType !== 'all' && item.source_type !== selectedType) return false;
      if (selectedIsland !== 'all' && item.island !== selectedIsland) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.origin_holder} ${item.team_name} ${item.date_display}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') return a.year_sort - b.year_sort;
      if (sortBy === 'newest') return b.year_sort - a.year_sort;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [sources, selectedType, selectedIsland, searchQuery, sortBy]);

  const getTypeInfo = (type: RepositorySourceType) => {
    return SOURCE_TYPES.find(t => t.id === type) || SOURCE_TYPES[0];
  };

  const getIslandLabel = (isl: 'thasos' | 'chania' | 'both') => {
    if (isl === 'thasos') return isEn ? 'Thassos' : 'Θάσος';
    if (isl === 'chania') return isEn ? 'Chania, Crete' : 'Χανιά, Κρήτη';
    return isEn ? 'Shared (Thassos & Crete)' : 'Κοινό (Θάσος & Κρήτη)';
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-8 space-y-8">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-bold animate-bounce">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#e5dac7] pb-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-[#f8eed8] text-[#855c1f] border border-[#e5c17b]/70 rounded-full text-xs font-bold uppercase tracking-wider shadow-sm">
            <Archive className="w-3.5 h-3.5 text-[#a9792b]" />
            <span>{isEn ? 'DIGITAL ARCHIVAL REPOSITORY' : 'ΨΗΦΙΑΚΟ ΑΠΟΘΕΤΗΡΙΟ ΤΕΚΜΗΡΙΩΝ'}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#0b1d3a] tracking-tight">
            {isEn ? 'Our Sources' : 'Οι Πηγές μας'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl font-serif">
            {isEn
              ? 'Primary archival documents, historical photographs, monuments, oral testimonies, and videos collected and documented by the student research teams of Thassos and Chania.'
              : 'Πρωτογενή αρχειακά έγγραφα, ιστορικές φωτογραφίες, μνημεία, προφορικές μαρτυρίες και βίντεο που συγκεντρώνουν και τεκμηριώνουν οι μαθητικές ομάδες της Θάσου και των Χανίων.'}
          </p>
        </div>

        <button
          onClick={() => {
            resetForm();
            setIsAddModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0b1d3a] hover:bg-[#102a4c] text-[#e5c17b] border border-[#d4a853]/50 font-bold text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 transition shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>{isEn ? 'Add New Source' : 'Προσθήκη Νέας Πηγής'}</span>
        </button>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="museum-card rounded-3xl p-4 sm:p-5 space-y-4">
        {/* Top Row: Search + Sort + Island */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search */}
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={
                isEn
                  ? 'Search by title, archive, date, team...'
                  : 'Αναζήτηση σε τίτλο, αρχείο (π.χ. ΓΑΚ), χρονολογία, ομάδα...'
              }
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-400 focus:ring-2 focus:ring-amber-200 outline-none text-xs sm:text-sm transition"
            />
          </div>

          {/* Island Filter */}
          <div className="md:col-span-4 flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            {(
              [
                { id: 'all', label: isEn ? 'All' : 'Όλα' },
                { id: 'thasos', label: isEn ? 'Thassos' : 'Θάσος' },
                { id: 'chania', label: isEn ? 'Chania' : 'Χανιά' },
                { id: 'both', label: isEn ? 'Shared' : 'Κοινά' }
              ] as const
            ).map(opt => (
              <button
                key={opt.id}
                onClick={() => setSelectedIsland(opt.id)}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition ${
                  selectedIsland === opt.id
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Sort Select */}
          <div className="md:col-span-3 relative">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as 'oldest' | 'newest' | 'recent')}
              className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 outline-none focus:border-amber-400 cursor-pointer"
            >
              <option value="oldest">{isEn ? 'Date: Oldest First' : 'Ημερομηνία: Παλαιότερα πρώτα'}</option>
              <option value="newest">{isEn ? 'Date: Newest First' : 'Ημερομηνία: Νεότερα πρώτα'}</option>
              <option value="recent">{isEn ? 'Recently Uploaded' : 'Πρόσφατες Καταχωρίσεις'}</option>
            </select>
          </div>
        </div>

        {/* Bottom Row: Type Pills */}
        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-slate-100">
          <button
            onClick={() => setSelectedType('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
              selectedType === 'all'
                ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                : 'bg-white text-slate-600 border-slate-200 hover:border-amber-300'
            }`}
          >
            {isEn ? `All Types (${sources.length})` : `Όλοι οι Τύποι (${sources.length})`}
          </button>

          {SOURCE_TYPES.map(typeObj => {
            const Icon = typeObj.icon;
            const count = sources.filter(s => s.source_type === typeObj.id).length;
            const isActive = selectedType === typeObj.id;
            return (
              <button
                key={typeObj.id}
                onClick={() => setSelectedType(typeObj.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-slate-900 text-amber-300 border-slate-900 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{isEn ? typeObj.labelEn : typeObj.labelEl}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isActive ? 'bg-amber-500/20 text-amber-200' : 'bg-slate-100 text-slate-500'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content: Empty State or Cards Grid */}
      {filteredSources.length === 0 ? (
        <div className="bg-gradient-to-br from-amber-50/70 via-white to-slate-50 rounded-3xl border-2 border-dashed border-amber-300/80 p-10 sm:p-14 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-800 border border-amber-300 flex items-center justify-center mx-auto shadow-sm">
            <FolderOpen className="w-8 h-8" />
          </div>
          <div className="space-y-2 max-w-lg mx-auto">
            <h3 className="text-xl sm:text-2xl font-serif font-bold text-slate-900">
              {sources.length === 0
                ? isEn
                  ? 'The Archival Repository is Ready'
                  : 'Το Αποθετήριο Πηγών είναι έτοιμο!'
                : isEn
                ? 'No sources match your filters'
                : 'Δεν βρέθηκαν πηγές με αυτά τα φίλτρα'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {sources.length === 0
                ? isEn
                  ? 'No historical evidence has been uploaded yet. The research teams of the Junior High School of Prinos, Thassos, and the 3rd Senior High School of Chania can add their first primary document, photograph, or video here.'
                  : 'Δεν έχουν καταχωρηθεί ακόμη ιστορικά τεκμήρια. Οι ερευνητικές ομάδες του Γυμνασίου Πρίνου Θάσου και του 3ου ΓΕΛ Χανίων μπορούν να ανεβάσουν εδώ το πρώτο έγγραφο, φωτογραφία, μαρτυρία ή βίντεο.'
                : isEn
                ? 'Try clearing your search or selecting a different type or island.'
                : 'Δοκιμάστε να καθαρίσετε την αναζήτηση ή να επιλέξετε διαφορετικό τύπο πηγής.'}
            </p>
          </div>
          {sources.length === 0 && (
            <button
              onClick={() => {
                resetForm();
                setIsAddModalOpen(true);
              }}
              className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-xs sm:text-sm shadow-md transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Upload First Source' : 'Καταχώριση Πρώτης Πηγής'}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSources.map(item => {
            const typeInfo = getTypeInfo(item.source_type);
            const TypeIcon = typeInfo.icon;
            const mediaItems = parseMediaItems(item.media_url);
            const firstPhoto = mediaItems.find(m => isImageDataOrUrl(m.url));

            return (
              <div
                key={item.id}
                onClick={() => {
                  setLightboxIndex(null);
                  setActiveSource(item);
                }}
                className="group bg-white rounded-3xl border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-amber-400 transition-all duration-300 overflow-hidden flex flex-col cursor-pointer"
              >
                {/* Preview Media Banner */}
                <div className="relative h-44 bg-slate-900 overflow-hidden flex items-center justify-center">
                  {firstPhoto ? (
                    <img
                      src={firstPhoto.url}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                      <div className="w-12 h-12 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-amber-400">
                        <TypeIcon className="w-6 h-6" />
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                        {isEn ? typeInfo.labelEn : typeInfo.labelEl}
                      </span>
                    </div>
                  )}

                  {mediaItems.length > 0 && (
                    <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-slate-950/80 text-amber-300 text-[10px] font-bold border border-amber-400/40 backdrop-blur-sm flex items-center gap-1">
                      <Paperclip className="w-3 h-3" />
                      <span>
                        {mediaItems.length === 1
                          ? (isEn ? '1 file' : '1 αρχείο')
                          : `${mediaItems.length} ${isEn ? 'files' : 'αρχεία'}`}
                      </span>
                    </div>
                  )}

                  {/* Date Pill Top Left */}
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-950/85 backdrop-blur-sm text-amber-300 border border-amber-500/40 text-xs font-bold flex items-center gap-1 shadow">
                    <Calendar className="w-3 h-3" />
                    <span>{item.date_display}</span>
                  </div>

                  {/* Island Pill Top Right */}
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white/95 text-slate-900 text-[11px] font-bold flex items-center gap-1 shadow">
                    {item.island === 'thasos' ? (
                      <Anchor className="w-3 h-3 text-blue-600" />
                    ) : item.island === 'chania' ? (
                      <ChaniaLighthouseIcon className="w-3 h-3 text-amber-600" />
                    ) : (
                      <MapPin className="w-3 h-3 text-emerald-600" />
                    )}
                    <span>{getIslandLabel(item.island)}</span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${typeInfo.badgeClass}`}>
                      <TypeIcon className="w-3 h-3" />
                      <span>{isEn ? typeInfo.labelEn : typeInfo.labelEl}</span>
                    </span>

                    <h3 className="text-lg font-serif font-bold text-slate-900 leading-snug group-hover:text-amber-700 transition line-clamp-2">
                      {item.title}
                    </h3>

                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                      {item.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <div className="space-y-1.5 truncate">
                      <div className="flex items-center gap-1.5 truncate">
                        <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate font-medium text-slate-700">{item.origin_holder}</span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{item.team_name}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartEditSource(item);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs flex items-center gap-1 transition shrink-0"
                      title={isEn ? 'Edit Source' : 'Επεξεργασία'}
                    >
                      <Edit3 className="w-3.5 h-3.5 text-amber-700" />
                      <span>{isEn ? 'Edit' : 'Επεξεργασία'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================== */}
      {/* DETAIL MODAL (ΠΛΗΡΗΣ ΠΡΟΒΟΛΗ ΤΕΚΜΗΡΙΟΥ)                        */}
      {/* ============================================================== */}
      {activeSource && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setActiveSource(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="sticky top-0 z-10 bg-slate-900 text-white px-6 py-4 flex items-center justify-between gap-4 border-b border-slate-800">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-xs">
                  {activeSource.date_display}
                </span>
                <span className="text-xs text-amber-200 font-bold">
                  {getIslandLabel(activeSource.island)}
                </span>
              </div>
              <button
                onClick={() => setActiveSource(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900 leading-tight">
                  {activeSource.title}
                </h2>
              </div>

              {/* Media Preview (Multiple Photos, Documents & Videos) */}
              {(() => {
                const mediaItems = parseMediaItems(activeSource.media_url);
                if (mediaItems.length === 0) return null;
                const imageItems = mediaItems.filter(m => isImageDataOrUrl(m.url));
                const docItems = mediaItems.filter(m => !isImageDataOrUrl(m.url) && isDocDataUrl(m.url));
                const embedItems = mediaItems.filter(m => !isImageDataOrUrl(m.url) && !isDocDataUrl(m.url));

                return (
                  <div className="space-y-4">
                    {imageItems.length === 1 && (
                      <div
                        className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-inner cursor-zoom-in group"
                        onClick={() => setLightboxIndex(0)}
                      >
                        <img
                          src={imageItems[0].url}
                          alt={imageItems[0].name || activeSource.title}
                          className="w-full max-h-[460px] object-contain mx-auto group-hover:scale-[1.01] transition"
                        />
                      </div>
                    )}

                    {imageItems.length > 1 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                          <span>
                            {isEn ? `Photo Gallery (${imageItems.length})` : `Συλλογή Φωτογραφιών (${imageItems.length})`}
                          </span>
                          <span className="text-[11px] font-normal text-slate-400">
                            {isEn ? 'Click any photo to enlarge' : 'Κλικ σε οποιαδήποτε φωτογραφία για μεγέθυνση'}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {imageItems.map((img, idx) => (
                            <div
                              key={idx}
                              onClick={() => setLightboxIndex(idx)}
                              className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm cursor-zoom-in group relative h-52"
                            >
                              <img
                                src={img.url}
                                alt={img.name || `${activeSource.title} #${idx + 1}`}
                                className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                              />
                              <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-bold">
                                {idx + 1} / {imageItems.length}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {docItems.length > 0 && (
                      <div className="space-y-2">
                        {docItems.length > 1 && (
                          <p className="text-xs font-bold text-slate-600">
                            {isEn ? `Attached Documents (${docItems.length})` : `Επισυναπτόμενα Έγγραφα / Αρχεία (${docItems.length})`}
                          </p>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {docItems.map((doc, idx) => {
                            const downloadName = getDocDownloadName(activeSource.title, doc.url, doc.name, 'source_document');
                            return (
                              <div
                                key={idx}
                                className="rounded-2xl p-4 bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="p-2.5 rounded-xl bg-amber-100 text-amber-700 shrink-0">
                                    <FileText className="w-5 h-5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-800 truncate" title={downloadName}>
                                      {downloadName}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      {isEn ? 'Attached file' : 'Επισυναπτόμενο αρχείο'}
                                    </p>
                                  </div>
                                </div>
                                <a
                                  href={doc.url}
                                  download={downloadName}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow-sm shrink-0"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>{isEn ? 'Download' : 'Λήψη'}</span>
                                </a>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {embedItems.map((emb, idx) => (
                      <SmartVideoEmbed key={idx} url={emb.url} title={activeSource.title} />
                    ))}
                  </div>
                );
              })()}

              {/* Optional Google Drive Full File Button */}
              {activeSource.drive_link && (
                <a
                  href={activeSource.drive_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 font-bold text-xs transition"
                >
                  <ExternalLink className="w-4 h-4 text-blue-600" />
                  <span>
                    {isEn ? 'Open Full File / Folder in Google Drive' : 'Άνοιγμα πλήρους αρχείου / φακέλου στο Google Drive'}
                  </span>
                </a>
              )}

              {/* Historical Description */}
              <div className="bg-amber-50/60 border border-amber-200/80 rounded-2xl p-5 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900">
                  {isEn ? 'Historical Description & Archival Notes' : 'Ιστορική Τεκμηρίωση & Περιγραφή'}
                </h4>
                <p className="text-sm sm:text-base text-slate-800 font-serif leading-relaxed whitespace-pre-line">
                  {activeSource.description}
                </p>
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-400 font-bold uppercase text-[10px] block mb-0.5">
                    {isEn ? 'Archive / Origin Holder' : 'Φορέας / Αρχείο Προέλευσης'}
                  </span>
                  <strong className="text-slate-800">{activeSource.origin_holder}</strong>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-400 font-bold uppercase text-[10px] block mb-0.5">
                    {isEn ? 'Documented by Team' : 'Τεκμηρίωση από Ομάδα'}
                  </span>
                  <strong className="text-slate-800">{activeSource.team_name}</strong>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const toEdit = activeSource;
                      setActiveSource(null);
                      handleStartEditSource(toEdit);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow-sm"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>{isEn ? 'Edit Source' : 'Επεξεργασία Πηγής'}</span>
                  </button>
                  <button
                    onClick={() => handleDeleteSource(activeSource)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold transition"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{isEn ? 'Delete Source' : 'Διαγραφή Πηγής'}</span>
                  </button>
                </div>
                <button
                  onClick={() => setActiveSource(null)}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                >
                  {isEn ? 'Close' : 'Κλείσιμο'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox for Enlarged Source Photos */}
      {activeSource && lightboxIndex !== null && (() => {
        const imageItems = parseMediaItems(activeSource.media_url).filter(m => isImageDataOrUrl(m.url));
        const currentImg = imageItems[lightboxIndex];
        if (!currentImg) return null;
        return (
          <div
            className="fixed inset-0 z-[60] bg-black/95 flex items-center justify-center p-4"
            onClick={() => setLightboxIndex(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
            >
              <X className="w-6 h-6" />
            </button>
            {imageItems.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    setLightboxIndex((lightboxIndex - 1 + imageItems.length) % imageItems.length);
                  }}
                  className="absolute left-4 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    setLightboxIndex((lightboxIndex + 1) % imageItems.length);
                  }}
                  className="absolute right-4 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}
            <div className="max-w-5xl max-h-[88vh] flex flex-col items-center gap-2" onClick={e => e.stopPropagation()}>
              <img
                src={currentImg.url}
                alt={currentImg.name || activeSource.title}
                className="max-w-full max-h-[82vh] object-contain rounded-xl"
              />
              <span className="text-xs text-slate-300 font-medium">
                {lightboxIndex + 1} / {imageItems.length}{currentImg.name ? ` — ${currentImg.name}` : ''}
              </span>
            </div>
          </div>
        );
      })()}

      {/* ============================================================== */}
      {/* ADD NEW SOURCE MODAL (ΦΟΡΜΑ ΚΑΤΑΧΩΡΙΣΗΣ ΝΕΑΣ ΠΗΓΗΣ)            */}
      {/* ============================================================== */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="sticky top-0 z-10 bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500 text-slate-950">
                  <Plus className="w-4 h-4 stroke-[3]" />
                </div>
                <div>
                  <h3 className="text-lg font-serif font-bold">
                    {editingSource 
                      ? (isEn ? 'Edit Primary Source' : 'Επεξεργασία Πηγής')
                      : (isEn ? 'Add New Primary Source' : 'Προσθήκη Νέας Πηγής')}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {editingSource
                      ? (isEn ? 'Modify source details, replace file or text' : 'Επεξεργαστείτε τα στοιχεία, αντικαταστήστε το αρχείο ή διορθώστε το κείμενο')
                      : (isEn ? 'Upload a document, photo, oral testimony, or video link' : 'Καταχωρίστε έγγραφο, φωτογραφία, μαρτυρία ή σύνδεσμο βίντεο')}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsAddModalOpen(false);
                  resetForm();
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSource} className="p-6 space-y-5">
              {formError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                  {formError}
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {isEn ? 'Title of Source *' : 'Τίτλος Τεκμηρίου / Πηγής *'}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder={isEn ? 'e.g. Ottoman Firman of 1813...' : 'π.χ. Οθωμανικό Φιρμάνιο παραχώρησης της Θάσου (1813)'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none"
                />
              </div>

              {/* Type & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isEn ? 'Source Type *' : 'Είδος Πηγής *'}
                  </label>
                  <select
                    value={sourceType}
                    onChange={e => setSourceType(e.target.value as RepositorySourceType)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-amber-500 outline-none"
                  >
                    {SOURCE_TYPES.map(t => (
                      <option key={t.id} value={t.id}>
                        {isEn ? t.labelEn : t.labelEl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isEn ? 'Date / Era *' : 'Χρονολογία / Περίοδος *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={dateDisplay}
                    onChange={e => setDateDisplay(e.target.value)}
                    placeholder={isEn ? 'e.g. 1813 or 1830–1840' : 'π.χ. 1813 ή 1830–1840'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none"
                  />
                </div>
              </div>

              {/* Island & Team */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isEn ? 'Island / Origin *' : 'Νησί / Περιοχή *'}
                  </label>
                  <select
                    value={island}
                    onChange={e => setIsland(e.target.value as 'thasos' | 'chania' | 'both')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-amber-500 outline-none"
                  >
                    <option value="thasos">{isEn ? 'Thassos (Prinos)' : 'Θάσος (Πρίνος)'}</option>
                    <option value="chania">{isEn ? 'Crete (Chania)' : 'Κρήτη (Χανιά)'}</option>
                    <option value="both">{isEn ? 'Shared / Mediterranean' : 'Κοινό / Μεσόγειος'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isEn ? 'Research Team' : 'Ερευνητική Ομάδα'}
                  </label>
                  <input
                    type="text"
                    value={teamName}
                    onChange={e => setTeamName(e.target.value)}
                    placeholder={isEn ? 'e.g. Team A1 - Chania' : 'π.χ. Ομάδα Α2 — Θάσος'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-amber-500 outline-none"
                  />
                </div>
              </div>

              {/* Origin Holder */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {isEn ? 'Archive / Source Holder' : 'Φορέας / Αρχείο Προέλευσης'}
                </label>
                <input
                  type="text"
                  value={originHolder}
                  onChange={e => setOriginHolder(e.target.value)}
                  placeholder={isEn ? 'e.g. General State Archives of Chania (GAK), Private Collection...' : 'π.χ. ΓΑΚ Χανίων, Τοπικό Αρχείο Θάσου, Οικογενειακή Συλλογή...'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-amber-500 outline-none"
                />
              </div>

              {/* Media Upload / Link Toggle */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    {isEn ? 'Attach Photo, File, Video, or Google Drive Link' : 'Επισύναψη Φωτογραφίας, Αρχείου, Βίντεο ή Drive'}
                  </span>
                  <div className="flex items-center bg-white border border-slate-200 rounded-xl p-0.5 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setMediaMode('upload')}
                      className={`px-3 py-1 rounded-lg transition flex items-center gap-1 ${
                        mediaMode === 'upload' ? 'bg-slate-900 text-amber-300' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {isEn ? 'Upload Files' : 'Ανέβασμα Αρχείων'}
                        {uploadedFiles.length > 0 ? ` (${uploadedFiles.length})` : ''}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMediaMode('link')}
                      className={`px-3 py-1 rounded-lg transition flex items-center gap-1 ${
                        mediaMode === 'link' ? 'bg-slate-900 text-amber-300' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <LinkIcon className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Drive / Video Link' : 'Σύνδεσμος Drive / Βίντεο'}</span>
                    </button>
                  </div>
                </div>

                {mediaMode === 'upload' ? (
                  <div className="space-y-3">
                    <input
                      type="file"
                      multiple
                      accept="image/*,.pdf,.doc,.docx,.txt,.odt,.ppt,.pptx,.xls,.xlsx,.csv"
                      onChange={handleFileUpload}
                      className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-amber-100 file:text-amber-900 hover:file:bg-amber-200 cursor-pointer"
                    />
                    <p className="text-[11px] text-slate-500">
                      {isEn
                        ? 'You can select multiple files at once (photos, PDF, Word, text) or add more. For documents > 2.5 MB, use Google Drive link.'
                        : 'Μπορείτε να επιλέξετε πολλά αρχεία ταυτόχρονα (φωτογραφίες, PDF, Word, κείμενα). Για έγγραφα άνω των 2,5 MB, προτιμήστε σύνδεσμο Google Drive.'}
                    </p>
                    {isCompressing && (
                      <p className="text-xs text-amber-700 font-bold animate-pulse">
                        {isEn ? 'Processing files...' : 'Γίνεται επεξεργασία των αρχείων...'}
                      </p>
                    )}
                    {uploadedFiles.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                        {uploadedFiles.map((fileItem, idx) => (
                          <div key={idx} className="relative group">
                            {isImageDataOrUrl(fileItem.url) ? (
                              <div className="rounded-xl border border-slate-300 bg-white overflow-hidden">
                                <img
                                  src={fileItem.url}
                                  alt={fileItem.name || `Preview ${idx + 1}`}
                                  className="h-24 w-full object-cover"
                                />
                                {fileItem.name && (
                                  <p className="px-2 py-1 text-[10px] text-slate-600 truncate bg-slate-50 border-t border-slate-200">
                                    {fileItem.name}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div className="h-24 p-2.5 rounded-xl border border-amber-200 bg-amber-50 flex flex-col items-center justify-center text-center gap-1.5">
                                <FileText className="w-6 h-6 text-amber-700 shrink-0" />
                                <span className="text-[11px] text-amber-950 font-bold line-clamp-2 break-all">
                                  {fileItem.name || (isEn ? 'Attached file' : 'Επισυναπτόμενο αρχείο')}
                                </span>
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => setUploadedFiles(prev => prev.filter((_, i) => i !== idx))}
                              className="absolute -top-2 -right-2 p-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow"
                              title={isEn ? 'Remove file' : 'Αφαίρεση αρχείου'}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <input
                      type="url"
                      value={mediaLink}
                      onChange={e => setMediaLink(e.target.value)}
                      placeholder="https://drive.google.com/file/d/... ή https://youtu.be/... ή https://video.sch.gr/..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs focus:border-amber-500 outline-none"
                    />
                    {uploadedFiles.length > 0 && (
                      <p className="text-[11px] text-amber-800 font-medium">
                        {isEn
                          ? `Note: ${uploadedFiles.length} uploaded file(s) are also attached and will be saved together.`
                          : `Σημείωση: Έχετε επισυνάψει και ${uploadedFiles.length} αρχείο/α, τα οποία θα αποθηκευτούν μαζί με τον σύνδεσμο.`}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500">
                      {isEn
                        ? 'Tip: For Google Drive files, make sure sharing is set to "Anyone with the link can view".'
                        : 'Συμβουλή: Για αρχεία Google Drive, βεβαιώσου ότι η κοινή χρήση είναι «Οποιοσδήποτε με τον σύνδεσμο μπορεί να δει».'}
                    </p>
                  </div>
                )}

                {/* Optional Extra Google Drive Link */}
                <div className="pt-2 border-t border-slate-200/80">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    {isEn ? 'Optional: Extra Google Drive Folder / PDF Link' : 'Προαιρετικά: Επιπλέον σύνδεσμος φακέλου / PDF στο Google Drive'}
                  </label>
                  <input
                    type="url"
                    value={driveLink}
                    onChange={e => setDriveLink(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:border-amber-500 outline-none"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {isEn ? 'Historical Description & Commentary *' : 'Ιστορική Περιγραφή & Σχολιασμός *'}
                </label>
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Describe what this source shows, its historical significance, and any archival observations...'
                      : 'Περιγράψτε τι δείχνει αυτό το τεκμήριο, τη σημασία του για τη Θάσο ή την Κρήτη και τα συμπεράσματα της ομάδας...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none resize-y"
                />
              </div>

              {/* Security PIN */}
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-amber-950">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                  <span className="text-xs font-bold">
                    {editingSource
                      ? (isEn ? 'Security PIN (to save changes):' : 'Κωδικός Ασφαλείας (για αποθήκευση αλλαγών):')
                      : (isEn ? 'Security PIN (for Educator / Team Approval):' : 'Κωδικός Ασφαλείας (για καταχώριση):')}
                  </span>
                </div>
                <input
                  type="password"
                  required
                  value={pinInput}
                  onChange={e => setPinInput(e.target.value)}
                  placeholder="•••••"
                  className="w-full sm:w-36 px-3 py-2 rounded-xl border border-amber-400 bg-white text-center font-mono text-sm font-bold tracking-widest focus:ring-2 focus:ring-amber-300 outline-none"
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    resetForm();
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  {isEn ? 'Cancel' : 'Ακύρωση'}
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm shadow-md transition cursor-pointer"
                >
                  {editingSource
                    ? (isEn ? 'Save Changes' : 'Αποθήκευση Αλλαγών')
                    : (isEn ? 'Save Source' : 'Αποθήκευση Πηγής')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
