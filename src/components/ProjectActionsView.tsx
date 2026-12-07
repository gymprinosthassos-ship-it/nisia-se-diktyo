import React, { useState, useEffect, useMemo } from 'react';
import {
  CalendarDays,
  Compass,
  Mic,
  Video,
  BookOpen,
  Sparkles,
  Plus,
  Search,
  Users,
  X,
  Upload,
  Link as LinkIcon,
  ExternalLink,
  Trash2,
  Lock,
  CheckCircle2,
  ArrowUpDown,
  Anchor,
  Handshake,
  Edit3,
  FileText,
  Paperclip,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { ChaniaLighthouseIcon } from './ChaniaLighthouseIcon';
import { SmartVideoEmbed } from './SmartVideoEmbed';
import { compressHistoricalImage } from '../utils/imageCompressor';
import { MAX_DOCUMENT_SIZE_BYTES } from '../utils/mediaAttachments';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import type { ProjectAction, ActionCategory } from '../types/database.types';
import type { Language } from '../data/translations';

interface ProjectActionsViewProps {
  language?: Language;
}

const STORAGE_KEY = 'nisia_project_actions_v1';
const SECURITY_PIN = '64010';

const ACTION_CATEGORIES: {
  id: ActionCategory;
  labelEl: string;
  labelEn: string;
  icon: React.FC<{ className?: string }>;
  badgeClass: string;
}[] = [
  {
    id: 'field_visit',
    labelEl: 'Εκπαιδευτική Επίσκεψη / Αυτοψία',
    labelEn: 'Field Visit / Excursion',
    icon: Compass,
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300'
  },
  {
    id: 'interview',
    labelEl: 'Συνέντευξη / Πεδίο',
    labelEn: 'Interview / Fieldwork',
    icon: Mic,
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-300'
  },
  {
    id: 'teleconference',
    labelEl: 'Διασχολική Τηλεδιάσκεψη',
    labelEn: 'Inter-School Teleconference',
    icon: Video,
    badgeClass: 'bg-blue-100 text-blue-900 border-blue-300'
  },
  {
    id: 'workshop',
    labelEl: 'Εργαστήριο / Αρχειακή Εργασία',
    labelEn: 'Workshop / Archival Study',
    icon: BookOpen,
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300'
  },
  {
    id: 'event',
    labelEl: 'Παρουσίαση / Εκδήλωση',
    labelEn: 'Presentation / Event',
    icon: Sparkles,
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300'
  }
];

const MONTHS_EL = ['ΙΑΝ', 'ΦΕΒ', 'ΜΑΡ', 'ΑΠΡ', 'ΜΑΪ', 'ΙΟΥΝ', 'ΙΟΥΛ', 'ΑΥΓ', 'ΣΕΠ', 'ΟΚΤ', 'ΝΟΕ', 'ΔΕΚ'];
const MONTHS_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function parseDateParts(isoDate: string, isEn: boolean) {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return { day: '—', month: '', year: isoDate };
  const year = parts[0];
  const monthIdx = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
  const day = String(parseInt(parts[2], 10));
  return {
    day,
    month: isEn ? MONTHS_EN[monthIdx] : MONTHS_EL[monthIdx],
    year
  };
}

function formatFullDate(isoDate: string, isEn: boolean): string {
  try {
    const d = new Date(isoDate + 'T00:00:00');
    return d.toLocaleDateString(isEn ? 'en-GB' : 'el-GR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  } catch {
    return isoDate;
  }
}

function isEmbeddableVideoOrDrive(url?: string | null): boolean {
  if (!url) return false;
  return (
    url.includes('youtube.com') ||
    url.includes('youtu.be') ||
    url.includes('video.sch.gr') ||
    url.includes('drive.google.com')
  );
}

function isImageDataOrUrl(url?: string | null): boolean {
  if (!url) return false;
  if (url.startsWith('data:image/')) return true;
  if (isEmbeddableVideoOrDrive(url)) return false;
  return /\.(jpg|jpeg|png|webp|gif|svg)(\?.*)?$/i.test(url) || url.includes('unsplash.com');
}

function isDocDataUrl(url?: string | null): boolean {
  if (!url) return false;
  return url.startsWith('data:application/') || url.startsWith('data:text/');
}

function getDocDownloadName(title: string, dataUrl: string, customName?: string): string {
  if (customName && customName.trim()) return customName.trim();
  const safeBase = title.trim().replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 50) || 'action_document';
  if (dataUrl.startsWith('data:application/pdf')) return `${safeBase}.pdf`;
  if (dataUrl.startsWith('data:text/plain')) return `${safeBase}.txt`;
  if (dataUrl.includes('wordprocessingml')) return `${safeBase}.docx`;
  if (dataUrl.startsWith('data:application/msword')) return `${safeBase}.doc`;
  if (dataUrl.includes('opendocument.text')) return `${safeBase}.odt`;
  return safeBase;
}

interface ActionMediaItem {
  url: string;
  name?: string;
}

function parseActionMedia(mediaUrl?: string | null): ActionMediaItem[] {
  if (!mediaUrl || !mediaUrl.trim()) return [];
  const trimmed = mediaUrl.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .map((item): ActionMediaItem | null => {
            if (typeof item === 'string' && item.trim()) {
              return { url: item.trim() };
            }
            if (item && typeof item === 'object' && typeof item.url === 'string' && item.url.trim()) {
              return {
                url: item.url.trim(),
                name: typeof item.name === 'string' ? item.name : undefined,
              };
            }
            return null;
          })
          .filter((item): item is ActionMediaItem => item !== null);
      }
    } catch {
      // Fallback to single string if JSON parse fails
    }
  }
  return [{ url: trimmed }];
}

function serializeActionMedia(items: ActionMediaItem[]): string | null {
  const valid = items
    .map(item => ({
      url: item.url.trim(),
      ...(item.name ? { name: item.name } : {}),
    }))
    .filter(item => item.url.length > 0);

  if (valid.length === 0) return null;
  if (valid.length === 1 && !valid[0].name) {
    return valid[0].url;
  }
  return JSON.stringify(valid);
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export const ProjectActionsView: React.FC<ProjectActionsViewProps> = ({ language = 'el' }) => {
  const isEn = language === 'en';

  // Καθαρό ξεκίνημα — χωρίς ψεύτικα δείγματα
  const [actions, setActions] = useState<ProjectAction[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  // Filters & Sorting
  const [selectedCategory, setSelectedCategory] = useState<'all' | ActionCategory>('all');
  const [selectedIsland, setSelectedIsland] = useState<'all' | 'thasos' | 'chania' | 'both'>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals & Notifications
  const [activeAction, setActiveAction] = useState<ProjectAction | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string>('');

  // Form State
  const todayISO = new Date().toISOString().split('T')[0];
  const [title, setTitle] = useState('');
  const [actionDate, setActionDate] = useState(todayISO);
  const [category, setCategory] = useState<ActionCategory>('field_visit');
  const [island, setIsland] = useState<'thasos' | 'chania' | 'both'>('thasos');
  const [teamName, setTeamName] = useState('');
  const [description, setDescription] = useState('');
  const [mediaMode, setMediaMode] = useState<'upload' | 'link'>('upload');
  const [uploadedFiles, setUploadedFiles] = useState<ActionMediaItem[]>([]);
  const [mediaLink, setMediaLink] = useState('');
  const [albumLink, setAlbumLink] = useState('');
  const [isCompressing, setIsCompressing] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [editingAction, setEditingAction] = useState<ProjectAction | null>(null);
  const [formError, setFormError] = useState('');

  // Φόρτωση ζωντανών δεδομένων από Supabase (αν έχει δημιουργηθεί ο πίνακας)
  useEffect(() => {
    async function fetchLiveActions() {
      if (!isSupabaseConfigured()) return;
      try {
        const { data, error } = await supabase
          .from('project_actions')
          .select('*')
          .order('action_date', { ascending: false });

        if (!error && data) {
          setActions(data as ProjectAction[]);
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
    fetchLiveActions();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4000);
  };

  const resetForm = () => {
    setTitle('');
    setActionDate(new Date().toISOString().split('T')[0]);
    setCategory('field_visit');
    setIsland('thasos');
    setTeamName('');
    setDescription('');
    setMediaMode('upload');
    setUploadedFiles([]);
    setMediaLink('');
    setAlbumLink('');
    setPinInput('');
    setFormError('');
    setEditingAction(null);
  };

  const handleStartEditAction = (act: ProjectAction) => {
    setEditingAction(act);
    setTitle(act.title);
    setActionDate(act.action_date);
    setCategory(act.category);
    setIsland(act.island);
    setTeamName(act.team_name);
    setDescription(act.description);
    const parsed = parseActionMedia(act.media_url);
    const files = parsed.filter(m => m.url.startsWith('data:') || isImageDataOrUrl(m.url));
    const extLink = parsed.find(m => !m.url.startsWith('data:') && !isImageDataOrUrl(m.url))?.url || '';
    setUploadedFiles(files);
    setMediaLink(extLink);
    setAlbumLink(act.album_link || '');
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
      const newItems: ActionMediaItem[] = [];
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

  const handleSaveAction = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!title.trim() || !actionDate.trim() || !description.trim()) {
      setFormError(
        isEn
          ? 'Please fill in the Title, Date, and Description.'
          : 'Παρακαλώ συμπλήρωσε Τίτλο, Ημερομηνία και Περιγραφή.'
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

    const combinedMedia: ActionMediaItem[] = [
      ...uploadedFiles,
      ...(mediaLink.trim() ? [{ url: mediaLink.trim() }] : []),
    ];
    const serializedMedia = serializeActionMedia(combinedMedia);

    if (editingAction) {
      const updatedAction: ProjectAction = {
        ...editingAction,
        title: title.trim(),
        action_date: actionDate.trim(),
        category,
        island,
        team_name: teamName.trim() || (isEn ? 'All Research Teams' : 'Όλες οι Ομάδες'),
        description: description.trim(),
        media_url: serializedMedia,
        album_link: albumLink.trim() || null,
      };

      const updated = actions.map(a => a.id === editingAction.id ? updatedAction : a);
      setActions(updated);
      if (activeAction?.id === editingAction.id) {
        setActiveAction(updatedAction);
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
          const { id: _id, created_at: _createdAt, ...updatePayload } = updatedAction;
          const { data, error } = await supabase
            .from('project_actions')
            .update(updatePayload)
            .eq('id', editingAction.id)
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
            ? 'Action updated & synced live!'
            : 'Η δράση ενημερώθηκε ζωντανά στη βάση!'
          : cloudEnabled
          ? isEn
            ? 'Saved locally only (check Supabase UPDATE permissions).'
            : 'Αποθηκεύτηκε μόνο τοπικά (ελέγξτε τα δικαιώματα UPDATE στη βάση).'
          : isEn
          ? 'Action updated successfully!'
          : 'Η δράση ενημερώθηκε με επιτυχία!'
      );
      return;
    }

    const newAction: ProjectAction = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      action_date: actionDate.trim(),
      category,
      island,
      team_name: teamName.trim() || (isEn ? 'All Research Teams' : 'Όλες οι Ομάδες'),
      description: description.trim(),
      media_url: serializedMedia,
      album_link: albumLink.trim() || null,
      created_at: new Date().toISOString()
    };

    const updated = [newAction, ...actions];
    setActions(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }

    let syncedCloud = false;
    if (isSupabaseConfigured()) {
      try {
        const { error } = await supabase.from('project_actions').insert([newAction]);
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
          ? 'Action saved & synced live!'
          : 'Η δράση αποθηκεύτηκε ζωντανά στη βάση!'
        : isEn
        ? 'Action saved locally!'
        : 'Η δράση καταχωρήθηκε στο χρονικό!'
    );
  };

  const handleDeleteAction = async (actionToDelete: ProjectAction) => {
    const pin = window.prompt(
      isEn
        ? 'Enter the Security PIN to permanently delete this action:'
        : 'Εισάγετε τον Κωδικό Ασφαλείας για οριστική διαγραφή αυτής της δράσης:'
    );
    if (pin !== SECURITY_PIN) {
      if (pin !== null) {
        alert(isEn ? 'Incorrect security PIN.' : 'Λάθος κωδικός ασφαλείας.');
      }
      return;
    }

    const updated = actions.filter(a => a.id !== actionToDelete.id);
    setActions(updated);
    setActiveAction(null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }

    if (isSupabaseConfigured()) {
      try {
        await supabase.from('project_actions').delete().eq('id', actionToDelete.id);
      } catch {
        // ignore
      }
    }

    showToast(isEn ? 'Action deleted.' : 'Η δράση διαγράφηκε.');
  };

  const filteredActions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = actions.filter(item => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (selectedIsland !== 'all' && item.island !== selectedIsland) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.team_name} ${item.action_date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const cmp = a.action_date.localeCompare(b.action_date);
      return sortOrder === 'newest' ? -cmp : cmp;
    });
  }, [actions, selectedCategory, selectedIsland, searchQuery, sortOrder]);

  const getCategoryInfo = (cat: ActionCategory) => {
    return ACTION_CATEGORIES.find(c => c.id === cat) || ACTION_CATEGORIES[0];
  };

  const getIslandLabel = (isl: 'thasos' | 'chania' | 'both') => {
    if (isl === 'thasos') return isEn ? 'Thassos (Prinos)' : 'Θάσος (Πρίνος)';
    if (isl === 'chania') return isEn ? 'Crete (Chania)' : 'Κρήτη (Χανιά)';
    return isEn ? 'Joint Inter-School Action' : 'Κοινή Διασχολική Δράση';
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-blue-100/80 text-blue-950 border border-blue-300 rounded-full text-xs font-bold uppercase tracking-wider shadow-sm">
            <CalendarDays className="w-3.5 h-3.5 text-blue-700" />
            <span>{isEn ? 'FIELDWORK & ACTIVITIES CHRONICLE (2026–2027)' : 'ΗΜΕΡΟΛΟΓΙΟ ΠΕΔΙΟΥ & ΣΧΟΛΙΚΩΝ ΔΡΑΣΕΩΝ (2026–2027)'}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-slate-900 tracking-tight">
            {isEn ? 'Our Actions' : 'Οι Δράσεις μας'}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl font-serif">
            {isEn
              ? 'Chronicle of educational visits, interviews, inter-school teleconferences, archival workshops, and events carried out by our student teams.'
              : 'Το ζωντανό χρονικό των εκπαιδευτικών επισκέψεων, συνεντεύξεων, διασχολικών τηλεδιασκέψεων, εργαστηρίων και εκδηλώσεων των μαθητικών μας ομάδων.'}
          </p>
        </div>

        <button
          onClick={() => {
            resetForm();
            setIsAddModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-sm shadow-md hover:shadow-lg transition shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>{isEn ? 'Add New Action' : 'Προσθήκη Νέας Δράσης'}</span>
        </button>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-sm space-y-4">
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
                  ? 'Search actions by title, team, description...'
                  : 'Αναζήτηση σε τίτλο δράσης, ομάδα, περιγραφή...'
              }
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none text-xs sm:text-sm transition"
            />
          </div>

          {/* Island / School Filter */}
          <div className="md:col-span-4 flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            {(
              [
                { id: 'all', label: isEn ? 'All' : 'Όλες' },
                { id: 'thasos', label: isEn ? 'Thassos' : 'Θάσος' },
                { id: 'chania', label: isEn ? 'Chania' : 'Χανιά' },
                { id: 'both', label: isEn ? 'Joint' : 'Κοινές' }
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
              value={sortOrder}
              onChange={e => setSortOrder(e.target.value as 'newest' | 'oldest')}
              className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 outline-none focus:border-blue-400 cursor-pointer"
            >
              <option value="newest">{isEn ? 'Date: Most Recent First' : 'Ημερομηνία: Πιο πρόσφατες πρώτα'}</option>
              <option value="oldest">{isEn ? 'Date: Chronological (Start ➔ End)' : 'Ημερομηνία: Από την αρχή της χρονιάς'}</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-slate-100">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
              selectedCategory === 'all'
                ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                : 'bg-white text-slate-600 border-slate-200 hover:border-amber-300'
            }`}
          >
            {isEn ? `All Actions (${actions.length})` : `Όλες οι Δράσεις (${actions.length})`}
          </button>

          {ACTION_CATEGORIES.map(catObj => {
            const Icon = catObj.icon;
            const count = actions.filter(a => a.category === catObj.id).length;
            const isActive = selectedCategory === catObj.id;
            return (
              <button
                key={catObj.id}
                onClick={() => setSelectedCategory(catObj.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-slate-900 text-amber-300 border-slate-900 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{isEn ? catObj.labelEn : catObj.labelEl}</span>
                <span className={`text-[10px] px-1.5 rounded-full ${isActive ? 'bg-amber-500/20 text-amber-200' : 'bg-slate-100 text-slate-500'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content: Empty State or Vertical Chronicle Timeline */}
      {filteredActions.length === 0 ? (
        <div className="bg-gradient-to-br from-blue-50/70 via-white to-slate-50 rounded-3xl border-2 border-dashed border-blue-300/80 p-10 sm:p-14 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-blue-100 text-blue-800 border border-blue-300 flex items-center justify-center mx-auto shadow-sm">
            <CalendarDays className="w-8 h-8" />
          </div>
          <div className="space-y-2 max-w-lg mx-auto">
            <h3 className="text-xl sm:text-2xl font-serif font-bold text-slate-900">
              {actions.length === 0
                ? isEn
                  ? 'The Actions Chronicle is Ready'
                  : 'Το Χρονικό Δράσεων είναι έτοιμο!'
                : isEn
                ? 'No actions match your filters'
                : 'Δεν βρέθηκαν δράσεις με αυτά τα φίλτρα'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {actions.length === 0
                ? isEn
                  ? 'No team activities have been recorded yet. Document your educational visits, student interviews, workshops, and joint teleconferences between Thassos and Chania here.'
                  : 'Δεν έχουν καταχωρηθεί ακόμη σχολικές δράσεις. Καταγράψτε εδώ τις εκπαιδευτικές επισκέψεις, τις συνεντεύξεις, τα εργαστήρια και τις κοινές τηλεδιασκέψεις Θάσου και Χανίων.'
                : isEn
                ? 'Try clearing your search or selecting a different category or school.'
                : 'Δοκιμάστε να καθαρίσετε την αναζήτηση ή να επιλέξετε διαφορετικό είδος δράσης.'}
            </p>
          </div>
          {actions.length === 0 && (
            <button
              onClick={() => {
                resetForm();
                setIsAddModalOpen(true);
              }}
              className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-xs sm:text-sm shadow-md transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Record First Action' : 'Καταχώριση Πρώτης Δράσης'}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="relative space-y-6">
          {/* Vertical Spine on Desktop */}
          <div className="hidden md:block absolute left-14 top-6 bottom-6 w-0.5 bg-gradient-to-b from-amber-400 via-blue-300 to-slate-200 pointer-events-none"></div>

          {filteredActions.map(item => {
            const catInfo = getCategoryInfo(item.category);
            const CatIcon = catInfo.icon;
            const dateParts = parseDateParts(item.action_date, isEn);
            const mediaItems = parseActionMedia(item.media_url);
            const firstPhoto = mediaItems.find(m => isImageDataOrUrl(m.url));

            return (
              <div
                key={item.id}
                onClick={() => {
                  setLightboxIndex(null);
                  setActiveAction(item);
                }}
                className="relative flex flex-col md:flex-row items-stretch gap-4 md:gap-6 group cursor-pointer"
              >
                {/* Left Calendar Badge */}
                <div className="md:w-28 shrink-0 flex md:flex-col items-center md:justify-start gap-2 md:gap-0 z-10">
                  <div className="w-full md:w-24 bg-slate-900 text-white rounded-2xl border-2 border-amber-400/80 shadow-md overflow-hidden text-center group-hover:scale-105 transition">
                    <div className="bg-amber-500 text-slate-950 text-[10px] font-black uppercase tracking-widest py-1">
                      {dateParts.month} {dateParts.year}
                    </div>
                    <div className="py-2 text-2xl sm:text-3xl font-serif font-bold leading-none">
                      {dateParts.day}
                    </div>
                  </div>
                </div>

                {/* Right Action Card */}
                <div className="flex-1 bg-white rounded-3xl border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-amber-400 transition-all duration-300 overflow-hidden flex flex-col sm:flex-row">
                  {/* Optional Thumbnail */}
                  {firstPhoto && (
                    <div className="sm:w-52 h-44 sm:h-auto shrink-0 bg-slate-900 overflow-hidden relative">
                      <img
                        src={firstPhoto.url}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      />
                      {mediaItems.length > 1 && (
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/80 text-amber-300 text-[10px] font-bold border border-amber-400/40 backdrop-blur-sm">
                          +{mediaItems.length - 1} {isEn ? 'more' : 'ακόμη'}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Card Details */}
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${catInfo.badgeClass}`}>
                          <CatIcon className="w-3 h-3" />
                          <span>{isEn ? catInfo.labelEn : catInfo.labelEl}</span>
                        </span>

                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-bold">
                          {item.island === 'thasos' ? (
                            <Anchor className="w-3 h-3 text-blue-600" />
                          ) : item.island === 'chania' ? (
                            <ChaniaLighthouseIcon className="w-3 h-3 text-amber-600" />
                          ) : (
                            <Handshake className="w-3 h-3 text-emerald-600" />
                          )}
                          <span>{getIslandLabel(item.island)}</span>
                        </span>

                        {mediaItems.length > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                            <Paperclip className="w-3 h-3" />
                            <span>
                              {mediaItems.length === 1
                                ? (isEn ? '1 file' : '1 αρχείο')
                                : `${mediaItems.length} ${isEn ? 'files' : 'αρχεία'}`}
                            </span>
                          </span>
                        )}
                      </div>

                      <h3 className="text-lg sm:text-xl font-serif font-bold text-slate-900 group-hover:text-amber-700 transition leading-snug">
                        {item.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-3">
                        {item.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500 flex-wrap">
                      <div className="flex items-center gap-1.5 font-medium text-slate-700">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        <span>{item.team_name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartEditAction(item);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs flex items-center gap-1 transition shrink-0"
                          title={isEn ? 'Edit Action' : 'Επεξεργασία'}
                        >
                          <Edit3 className="w-3.5 h-3.5 text-amber-700" />
                          <span>{isEn ? 'Edit' : 'Επεξεργασία'}</span>
                        </button>
                        <span className="text-[11px] font-bold text-amber-700 group-hover:underline">
                          {isEn ? 'Read full report →' : 'Προβολή δράσης →'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================== */}
      {/* DETAIL MODAL (ΠΛΗΡΗΣ ΠΡΟΒΟΛΗ ΔΡΑΣΗΣ)                           */}
      {/* ============================================================== */}
      {activeAction && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setActiveAction(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200"
            onClick={e => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-slate-900 text-white px-6 py-4 flex items-center justify-between gap-4 border-b border-slate-800">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-xs">
                  {formatFullDate(activeAction.action_date, isEn)}
                </span>
                <span className="text-xs text-amber-200 font-bold">
                  {getIslandLabel(activeAction.island)}
                </span>
              </div>
              <button
                onClick={() => setActiveAction(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                {(() => {
                  const ci = getCategoryInfo(activeAction.category);
                  const Icon = ci.icon;
                  return (
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${ci.badgeClass}`}>
                      <Icon className="w-3.5 h-3.5" />
                      <span>{isEn ? ci.labelEn : ci.labelEl}</span>
                    </span>
                  );
                })()}
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900 leading-tight">
                  {activeAction.title}
                </h2>
              </div>

              {/* Media Preview (Multiple Photos, Documents & Videos) */}
              {(() => {
                const mediaItems = parseActionMedia(activeAction.media_url);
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
                          alt={imageItems[0].name || activeAction.title}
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
                                alt={img.name || `${activeAction.title} #${idx + 1}`}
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
                            const downloadName = getDocDownloadName(activeAction.title, doc.url, doc.name);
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
                      <SmartVideoEmbed key={idx} url={emb.url} title={activeAction.title} />
                    ))}
                  </div>
                );
              })()}

              {/* Optional Google Drive Album Link */}
              {activeAction.album_link && (
                <a
                  href={activeAction.album_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 font-bold text-xs transition"
                >
                  <ExternalLink className="w-4 h-4 text-blue-600" />
                  <span>
                    {isEn ? 'Open Photo Album / Material in Google Drive' : 'Άνοιγμα άλμπουμ φωτογραφιών / υλικού στο Google Drive'}
                  </span>
                </a>
              )}

              {/* Description */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {isEn ? 'Activity Report & Reflections' : 'Περιγραφή Δράσης & Αποτελέσματα'}
                </h4>
                <p className="text-sm sm:text-base text-slate-800 font-serif leading-relaxed whitespace-pre-line">
                  {activeAction.description}
                </p>
              </div>

              {/* Team Metadata */}
              <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/80 flex items-center gap-2 text-xs">
                <Users className="w-4 h-4 text-amber-700 shrink-0" />
                <span className="text-slate-600">{isEn ? 'Participating Team:' : 'Υλοποίηση από:'}</span>
                <strong className="text-slate-900">{activeAction.team_name}</strong>
              </div>

              {/* Footer */}
              <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const toEdit = activeAction;
                      setActiveAction(null);
                      handleStartEditAction(toEdit);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow-sm"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>{isEn ? 'Edit Action' : 'Επεξεργασία Δράσης'}</span>
                  </button>
                  <button
                    onClick={() => handleDeleteAction(activeAction)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold transition"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{isEn ? 'Delete Action' : 'Διαγραφή Δράσης'}</span>
                  </button>
                </div>
                <button
                  onClick={() => setActiveAction(null)}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                >
                  {isEn ? 'Close' : 'Κλείσιμο'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox for Enlarged Photos */}
      {activeAction && lightboxIndex !== null && (() => {
        const imageItems = parseActionMedia(activeAction.media_url).filter(m => isImageDataOrUrl(m.url));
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
                alt={currentImg.name || activeAction.title}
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
      {/* ADD NEW ACTION MODAL (ΦΟΡΜΑ ΚΑΤΑΧΩΡΙΣΗΣ ΝΕΑΣ ΔΡΑΣΗΣ)           */}
      {/* ============================================================== */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="sticky top-0 z-10 bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500 text-slate-950">
                  <CalendarDays className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-lg font-serif font-bold">
                    {editingAction
                      ? (isEn ? 'Edit Project Action' : 'Επεξεργασία Δράσης')
                      : (isEn ? 'Record New Team Action' : 'Προσθήκη Νέας Δράσης')}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {editingAction
                      ? (isEn ? 'Modify action details, replace file or text' : 'Επεξεργαστείτε τα στοιχεία της δράσης, διορθώστε το κείμενο ή αλλάξτε αρχείο')
                      : (isEn ? 'Add a visit, interview, workshop, teleconference, or event' : 'Καταχωρίστε επίσκεψη, συνέντευξη, εργαστήριο, τηλεδιάσκεψη ή εκδήλωση')}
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

            <form onSubmit={handleSaveAction} className="p-6 space-y-5">
              {formError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                  {formError}
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {isEn ? 'Action Title *' : 'Τίτλος Δράσης *'}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder={isEn ? 'e.g. 1st Inter-School Teleconference Thassos – Chania' : 'π.χ. 1η Διασχολική Τηλεδιάσκεψη Πρίνου – Χανίων'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none"
                />
              </div>

              {/* Date & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isEn ? 'Date of Action *' : 'Ημερομηνία Δράσης *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={actionDate}
                    onChange={e => setActionDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-amber-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isEn ? 'Action Category *' : 'Είδος Δράσης *'}
                  </label>
                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value as ActionCategory)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-amber-500 outline-none"
                  >
                    {ACTION_CATEGORIES.map(c => (
                      <option key={c.id} value={c.id}>
                        {isEn ? c.labelEn : c.labelEl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* School/Island & Team */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isEn ? 'School / Island *' : 'Σχολείο / Νησί *'}
                  </label>
                  <select
                    value={island}
                    onChange={e => setIsland(e.target.value as 'thasos' | 'chania' | 'both')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-amber-500 outline-none"
                  >
                    <option value="thasos">{isEn ? 'Thassos (Junior High School of Prinos)' : 'Θάσος (Γυμνάσιο Πρίνου)'}</option>
                    <option value="chania">{isEn ? 'Crete (3rd Senior High School of Chania)' : 'Κρήτη (3ο ΓΕΛ Χανίων)'}</option>
                    <option value="both">{isEn ? 'Joint Action (Both Schools)' : 'Κοινή Δράση (Και τα δύο σχολεία)'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isEn ? 'Participating Team(s)' : 'Μαθητική Ομάδα / Ομάδες'}
                  </label>
                  <input
                    type="text"
                    value={teamName}
                    onChange={e => setTeamName(e.target.value)}
                    placeholder={isEn ? 'e.g. Team B3 or All Teams' : 'π.χ. Ομάδα Β3 ή Όλες οι Ομάδες'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-amber-500 outline-none"
                  />
                </div>
              </div>

              {/* Media Upload / Link Toggle */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    {isEn ? 'Attach Photos, Files, or Video from the Action' : 'Επισύναψη Φωτογραφιών, Αρχείων ή Βίντεο Δράσης'}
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
                        ? 'You can select multiple files at once (photos, PDF, Word, text, presentations). For documents > 2.5 MB, use Google Drive link.'
                        : 'Μπορείτε να επιλέξετε πολλά αρχεία ταυτόχρονα (φωτογραφίες, PDF, Word, κείμενα, παρουσιάσεις). Για έγγραφα άνω των 2,5 MB, προτιμήστε σύνδεσμο Google Drive.'}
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
                  </div>
                )}

                {/* Optional Google Drive Album Link */}
                <div className="pt-2 border-t border-slate-200/80">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    {isEn ? 'Optional: Google Drive Photo Album Link' : 'Προαιρετικά: Σύνδεσμος άλμπουμ φωτογραφιών στο Google Drive'}
                  </label>
                  <input
                    type="url"
                    value={albumLink}
                    onChange={e => setAlbumLink(e.target.value)}
                    placeholder="https://drive.google.com/drive/folders/..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:border-amber-500 outline-none"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {isEn ? 'Description & Outcomes *' : 'Περιγραφή Δράσης & Εντυπώσεις *'}
                </label>
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Describe what the students did, who they met, what they discovered...'
                      : 'Περιγράψτε τι έκαναν οι μαθητές, ποιους συνάντησαν, τι υλικό συνέλεξαν και τις εντυπώσεις της ομάδας...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none resize-y"
                />
              </div>

              {/* Security PIN */}
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-amber-950">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                  <span className="text-xs font-bold">
                    {editingAction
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
                  className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs sm:text-sm shadow-md transition cursor-pointer"
                >
                  {editingAction
                    ? (isEn ? 'Save Changes' : 'Αποθήκευση Αλλαγών')
                    : (isEn ? 'Save Action' : 'Αποθήκευση Δράσης')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
