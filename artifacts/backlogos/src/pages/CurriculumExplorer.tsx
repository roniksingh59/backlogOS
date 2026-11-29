import { useState, useMemo } from 'react';
import {
  Search,
  BookOpen,
  Filter,
  ExternalLink,
  Plus,
  ArrowRight,
  Layers,
  GraduationCap,
  Sparkles,
  Settings,
} from 'lucide-react';
import {
  type GradeLevel,
  type StreamId,
  type CurriculumSubject,
  type CurriculumChapter,
} from '@/lib/curriculum/types';
import {
  getAvailableSubjectsForGrade,
  getSubjectRecommendations,
  searchCurriculum,
  getChaptersForSubject,
} from '@/lib/curriculum/registry';
import { readEducationProfile, saveEducationProfile } from '@/lib/curriculum/user-profile-storage';
import { SubjectDetailModal } from '@/components/SubjectDetailModal';
import { ChapterDetailModal } from '@/components/ChapterDetailModal';
import { SubjectManagementModal } from '@/components/SubjectManagementModal';
import { useAuth } from '@/lib/auth-context';

export function CurriculumExplorer() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(() => readEducationProfile(user?.uid));
  const [selectedGrade, setSelectedGrade] = useState<GradeLevel>((user?.grade as GradeLevel) || profile.grade || '11');
  const [selectedStream, setSelectedStream] = useState<StreamId>(profile.stream || 'pcm');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<CurriculumSubject | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<CurriculumChapter | null>(null);
  const [isManageOpen, setIsManageOpen] = useState(false);

  // Recommendations and available subjects
  const { recommended, optional } = useMemo(
    () => getSubjectRecommendations(selectedGrade, selectedStream),
    [selectedGrade, selectedStream]
  );

  // Search results if query active
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return null;
    return searchCurriculum(searchQuery, selectedGrade);
  }, [searchQuery, selectedGrade]);

  const handleUpdateActiveGrade = (grade: GradeLevel) => {
    setSelectedGrade(grade);
    const updated = { ...profile, grade };
    saveEducationProfile(updated);
    setProfile(updated);
  };

  const handleUpdateActiveStream = (stream: StreamId) => {
    setSelectedStream(stream);
    const updated = { ...profile, stream };
    saveEducationProfile(updated);
    setProfile(updated);
  };

  return (
    <div className="mx-auto max-w-6xl px-3 py-3.5 sm:px-6 sm:py-8 space-y-4 sm:space-y-6 font-sans animate-page-enter">
      {/* Page Header */}
      <div className="rounded-xl border border-border bg-card p-3.5 sm:p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 border-b border-border pb-3 sm:pb-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400 font-bold">
              <span>CBSE Academic Syllabus Portal</span>
              <span>·</span>
              <span>Session 2026–27</span>
            </div>
            <h1 className="font-display text-[clamp(1.2rem,5vw,1.875rem)] sm:text-3xl font-extrabold tracking-tight text-foreground mt-1 leading-tight">
              Official CBSE Curriculum &amp; NCERT Chapter Directory
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
              Verified NCERT syllabus chapters, board weightage guides, and curated study resources for Classes 11 &amp; 12.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsManageOpen(true)}
            className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-mono font-bold text-white transition-all duration-150 active:scale-95 flex items-center gap-1.5 self-start sm:self-auto shadow-xs cursor-pointer"
          >
            <Settings size={14} />
            <span>Manage My Subjects</span>
          </button>
        </div>

        {/* Filter Bar: Class, Stream & Search */}
        <div className="mt-3 sm:mt-4 grid gap-2 sm:gap-3 sm:grid-cols-12 items-center font-mono text-xs">
          {/* Grade selection - Class 11 and 12 only */}
          <div className="sm:col-span-4 flex items-center gap-1 border border-border/80 bg-muted/30 p-1 rounded-md">
            {(['11', '12'] as const).map((grade) => (
              <button
                key={grade}
                type="button"
                onClick={() => handleUpdateActiveGrade(grade)}
                className={`flex-1 py-1 rounded-[5px] text-center text-xs font-medium transition-all duration-150 active:scale-95 ${
                  selectedGrade === grade
                    ? 'bg-background text-foreground font-semibold shadow-2xs border border-border/70'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                }`}
              >
                Class {grade}
              </button>
            ))}
          </div>

          {/* Stream selector: PCM, PCB, PCMB */}
          <div className="sm:col-span-4">
            <select
              value={selectedStream}
              onChange={(e) => handleUpdateActiveStream(e.target.value as StreamId)}
              className="w-full rounded border border-border bg-background p-2 text-xs font-mono text-foreground focus:outline-hidden"
            >
              <option value="pcm">Science (PCM) — Physics, Chemistry, Maths</option>
              <option value="pcb">Science (PCB) — Physics, Chemistry, Biology</option>
              <option value="pcmb">Science (PCMB) — All Core Sciences</option>
            </select>
          </div>

          {/* Search box */}
          <div className={selectedGrade === '11' || selectedGrade === '12' ? 'sm:col-span-4' : 'sm:col-span-8'}>
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chapters, topics, or subjects..."
                className="w-full rounded border border-border bg-background pl-8 pr-3 py-1.5 text-xs text-foreground focus:outline-hidden font-sans"
              />
            </div>
          </div>
        </div>
      </div>

      {/* SEARCH RESULTS VIEW */}
      {searchResults ? (
        <div className="border border-border bg-card p-3.5 sm:p-5 space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-2 text-xs font-mono">
            <span className="font-bold text-foreground">
              Search Results ({searchResults.chapters.length} chapters, {searchResults.subjects.length} subjects)
            </span>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-muted-foreground hover:text-foreground"
            >
              Clear Search
            </button>
          </div>

          <div className="divide-y divide-border border border-border bg-background text-xs">
            {searchResults.chapters.map((ch) => (
              <div
                key={ch.id}
                onClick={() => setSelectedChapter(ch)}
                className="p-3 flex items-center justify-between hover:bg-muted/40 cursor-pointer transition"
              >
                <div>
                  <div className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                    <span>Class {ch.class}</span>
                    <span>·</span>
                    <span className="font-bold text-foreground">{ch.subjectName}</span>
                    <span>·</span>
                    <span>Ch {ch.chapterNumber}</span>
                  </div>
                  <p className="font-bold text-foreground font-sans text-sm mt-0.5">
                    {ch.title}
                  </p>
                  <p className="text-muted-foreground text-xs line-clamp-1 mt-0.5">
                    {ch.description}
                  </p>
                </div>
                <ArrowRight size={14} className="text-muted-foreground shrink-0 ml-3" />
              </div>
            ))}
            {searchResults.chapters.length === 0 && searchResults.subjects.length === 0 && (
              <div className="p-8 text-center text-xs font-mono text-muted-foreground">
                No matching CBSE chapters found for "{searchQuery}".
              </div>
            )}
          </div>
        </div>
      ) : (
        /* STANDARD CURRICULUM CATALOGUE VIEW */
        <div className="space-y-6">
          {/* Recommended Core Subjects */}
          <div className="space-y-3">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="font-bold uppercase tracking-wider text-foreground">
                Recommended Core Subjects for Class {selectedGrade}
                {(selectedGrade === '11' || selectedGrade === '12') && ` · ${selectedStream.toUpperCase()}`}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {recommended.length} subjects
              </span>
            </div>

            <div className="grid gap-2.5 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recommended.map((sub) => {
                const chapters = getChaptersForSubject(sub.id);
                const sName = sub.name.toLowerCase();
                const accent = sName.includes('phys')
                  ? 'border-sky-500/25 hover:border-sky-500/50 text-sky-600 dark:text-sky-400'
                  : sName.includes('chem')
                  ? 'border-emerald-500/25 hover:border-emerald-500/50 text-emerald-600 dark:text-emerald-400'
                  : sName.includes('math')
                  ? 'border-indigo-500/25 hover:border-indigo-500/50 text-indigo-600 dark:text-indigo-400'
                  : sName.includes('bio')
                  ? 'border-teal-500/25 hover:border-teal-500/50 text-teal-600 dark:text-teal-400'
                  : 'border-amber-500/25 hover:border-amber-500/50 text-amber-600 dark:text-amber-400';
                return (
                  <div
                    key={sub.id}
                    onClick={() => setSelectedSubject(sub)}
                    className={`group rounded-xl border bg-card p-3.5 sm:p-5 hover:shadow-sm transition-all duration-200 cursor-pointer flex flex-col justify-between ${accent.split(' ').slice(0, 2).join(' ')}`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                        <span>Code {sub.code}</span>
                        <span className="capitalize font-semibold">{sub.category}</span>
                      </div>
                      <h3 className={`font-display text-lg font-bold mt-1.5 ${accent.split(' ').slice(2).join(' ')}`}>
                        {sub.name}
                      </h3>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
                        {sub.description}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs font-mono">
                      <span className="font-bold text-foreground tabular-nums">
                        {chapters.length} NCERT Chapters
                      </span>
                      <span className="text-indigo-600 dark:text-indigo-400 font-bold group-hover:underline flex items-center gap-1">
                        <span>Open Syllabus</span>
                        <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform duration-200" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Optional / Elective Subjects */}
          {optional.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="font-bold uppercase tracking-wider text-muted-foreground">
                  Optional / Elective &amp; Skill Subjects for Class {selectedGrade}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {optional.length} subjects
                </span>
              </div>

              <div className="grid gap-2.5 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {optional.map((sub) => {
                  const chapters = getChaptersForSubject(sub.id);
                  return (
                    <div
                      key={sub.id}
                      onClick={() => setSelectedSubject(sub)}
                      className="group rounded-xl border border-border bg-card p-3.5 sm:p-5 hover:border-indigo-500/40 hover:shadow-sm transition-all duration-200 cursor-pointer flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                          <span>Code {sub.code}</span>
                          <span className="capitalize font-semibold">{sub.category}</span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-foreground mt-1.5">
                          {sub.name}
                        </h3>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
                          {sub.description}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs font-mono">
                        <span className="font-bold text-foreground tabular-nums">
                          {chapters.length} Chapters
                        </span>
                        <span className="text-indigo-600 dark:text-indigo-400 font-bold group-hover:underline flex items-center gap-1">
                          <span>Open Syllabus</span>
                          <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform duration-200" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {selectedSubject && (
        <SubjectDetailModal
          subject={selectedSubject}
          onClose={() => setSelectedSubject(null)}
        />
      )}

      {selectedChapter && (
        <ChapterDetailModal
          chapter={selectedChapter}
          onClose={() => setSelectedChapter(null)}
        />
      )}

      {isManageOpen && (
        <SubjectManagementModal
          onClose={() => setIsManageOpen(false)}
          onProfileUpdated={() => setProfile(readEducationProfile(user?.uid))}
        />
      )}
    </div>
  );
}
