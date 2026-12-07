import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckSquare, Clock, Home, MapPin, Settings } from 'lucide-react';
import { CourseDetailDialog } from './components/CourseDetailDialog';
import { CrousMenuDialog } from './components/CrousMenuDialog';
import { FreeRoomsDialog } from './components/FreeRoomsDialog';
import { HomeView } from './components/HomeView';
import { OnboardingModal } from './components/OnboardingModal';
import { ScheduleView } from './components/ScheduleView';
import { SettingsView } from './components/SettingsView';
import { TasksView } from './components/TasksView';
import { WidgetsPreviewDialog } from './components/WidgetsPreviewDialog';
import { fetchAndSyncAde, loadCachedEvents } from './lib/adeSync';
import { formatCountdown } from './lib/dateUtils';
import { DEFAULT_USMB_ADE_URL } from './lib/icsParser';
import { applyOtaUpdate, checkOtaUpdate, notifyOtaReady, type OtaManifest } from './lib/otaUpdater';
import { requestNotificationPermission, scheduleCourseNotifications } from './lib/notifications';
import {
  applySubjectOverrides,
  loadSubjectOverrides,
  saveSubjectOverrides,
  type SubjectOverridesMap,
} from './lib/subjectOverrides';
import type { AppSettings, CourseEvent, HomeworkTask, SubjectOverride, TabId, UserProfile } from './types';

const SETTINGS_KEY = 'usmb-app-settings-v3';
const TASKS_KEY = 'usmb-app-tasks-v1';
const PROFILE_KEY = 'usmb-user-profile-v1';

const DEFAULT_SETTINGS: AppSettings = {
  adeUrl: DEFAULT_USMB_ADE_URL,
  refreshMinutes: 5,
  selectedGroup: 'ALL',
  colorScheme: 'light',
  accent: 'emerald',
  phoneFrame: true,
  notificationsEnabled: false,
};

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadTasks(): HomeworkTask[] {
  try {
    const raw = localStorage.getItem(TASKS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as HomeworkTask[];
  } catch {
    return [];
  }
}

function loadProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { firstName: 'Étudiant', avatarEmoji: '🎓', onboarded: false };
    return JSON.parse(raw) as UserProfile;
  } catch {
    return { firstName: 'Étudiant', avatarEmoji: '🎓', onboarded: false };
  }
}

export function App() {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [events, setEvents] = useState<CourseEvent[]>(() => loadCachedEvents().events);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(() => loadCachedEvents().syncedAt);
  const [isSyncing, setIsSyncing] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<CourseEvent | null>(null);
  const [showWidgetsPreview, setShowWidgetsPreview] = useState(false);
  const [showCrousMenu, setShowCrousMenu] = useState(false);
  const [showFreeRooms, setShowFreeRooms] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(loadProfile);
  const [showOnboarding, setShowOnboarding] = useState(() => !loadProfile().onboarded);
  const [subjectOverrides, setSubjectOverrides] = useState<SubjectOverridesMap>(loadSubjectOverrides);
  const [isTabMorphing, setIsTabMorphing] = useState(false);

  const switchTab = (tab: TabId) => {
    if (tab === activeTab) return;
    setIsTabMorphing(true);
    setActiveTab(tab);
    window.setTimeout(() => setIsTabMorphing(false), 340);
  };

  const [otaUpdate, setOtaUpdate] = useState<OtaManifest | null>(null);
  const [isCheckingOta, setIsCheckingOta] = useState(false);
  const [isApplyingOta, setIsApplyingOta] = useState(false);
  const [otaStatusMsg, setOtaStatusMsg] = useState<string | null>(null);

  const [tasks, setTasks] = useState<HomeworkTask[]>(loadTasks);
  const [prefillSubject, setPrefillSubject] = useState<{
    code: string;
    title: string;
    colorHex: string;
  } | null>(null);

  useEffect(() => {
    document.documentElement.dataset.accent = settings.accent;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (meta) {
      meta.content = settings.colorScheme;
    }
    try {
      if (settings.colorScheme === 'light dark') {
        localStorage.removeItem('usmb-color-scheme');
      } else {
        localStorage.setItem('usmb-color-scheme', settings.colorScheme);
      }
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    } catch {
      // ignore
    }
  }, [tasks]);

  const runSync = useCallback(
    async (customUrl?: string) => {
      const targetUrl = customUrl ?? settings.adeUrl;
      if (!targetUrl) return;
      setIsSyncing(true);
      const result = await fetchAndSyncAde(targetUrl, events);
      setEvents(result.events);
      setLastSyncAt(result.syncedAt);
      setIsSyncing(false);
      if (settings.notificationsEnabled) {
        void scheduleCourseNotifications(result.events, true);
      }
    },
    [settings.adeUrl, events],
  );

  useEffect(() => {
    void runSync();
    void notifyOtaReady();
    void checkOtaUpdate().then((m) => {
      if (m) setOtaUpdate(m);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCheckOta = async () => {
    setIsCheckingOta(true);
    setOtaStatusMsg(null);
    const found = await checkOtaUpdate();
    setOtaUpdate(found);
    setOtaStatusMsg(found ? `Mise à jour ${found.version} prête !` : 'Tu es déjà à jour.');
    setIsCheckingOta(false);
  };

  const handleApplyOta = async () => {
    if (!otaUpdate) return;
    setIsApplyingOta(true);
    setOtaStatusMsg('Téléchargement en cours...');
    try {
      await applyOtaUpdate(otaUpdate);
    } catch (err) {
      const detail = err instanceof Error ? err.message : JSON.stringify(err);
      setOtaStatusMsg(`Erreur OTA : ${detail}`);
      setIsApplyingOta(false);
    }
  };

  useEffect(() => {
    if (settings.refreshMinutes <= 0) return;
    const ms = settings.refreshMinutes * 60 * 1000;
    const id = window.setInterval(() => {
      void runSync();
    }, ms);
    return () => window.clearInterval(id);
  }, [settings.refreshMinutes, runSync]);

  const availableGroups = useMemo(() => {
    const set = new Set<string>();
    for (const ev of events) {
      for (const g of ev.groups) set.add(g);
    }
    return Array.from(set).sort();
  }, [events]);

  const filteredEvents = useMemo(() => {
    const overridden = applySubjectOverrides(events, subjectOverrides);
    if (settings.selectedGroup === 'ALL') return overridden;
    return overridden.filter(
      (ev) => ev.groups.length === 0 || ev.groups.includes(settings.selectedGroup),
    );
  }, [events, settings.selectedGroup, subjectOverrides]);

  const handleSaveSubjectOverride = (subjectCode: string, override: SubjectOverride | null) => {
    setSubjectOverrides((prev) => {
      const next = { ...prev };
      if (!override) {
        delete next[subjectCode];
      } else {
        next[subjectCode] = override;
      }
      saveSubjectOverrides(next);
      return next;
    });
  };

  const now = new Date();
  const nextOrCurrent = useMemo(
    () =>
      filteredEvents.find((e) => e.start <= now && e.end > now) ??
      filteredEvents.find((e) => e.start > now) ??
      null,
    [filteredEvents, now],
  );

  const updateSettings = (patch: Partial<AppSettings>) => {
    if (patch.notificationsEnabled) {
      void requestNotificationPermission().then((granted) => {
        if (granted) {
          void scheduleCourseNotifications(filteredEvents, true);
        }
      });
    } else if (patch.notificationsEnabled === false) {
      void scheduleCourseNotifications(filteredEvents, false);
    }
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleAddTask = (task: Omit<HomeworkTask, 'id' | 'createdAt' | 'completed'>) => {
    const newTask: HomeworkTask = {
      ...task,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      completed: false,
      createdAt: Date.now(),
    };
    setTasks((prev) => [newTask, ...prev]);
  };

  const handleToggleTask = (id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)));
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <>
      <div className={`app-viewport ${settings.phoneFrame ? 'phone-frame' : ''}`}>
        <div className="app-shell">
          <main style={{ flex: 1 }}>
            {activeTab === 'home' && (
              <HomeView
                profile={profile}
                events={filteredEvents}
                tasks={tasks}
                isSyncing={isSyncing}
                onSync={() => void runSync()}
                onSelectCourse={setSelectedCourse}
                onToggleTask={handleToggleTask}
                onNavigateTab={(tab) => switchTab(tab)}
                onOpenWidgetsPreview={() => setShowWidgetsPreview(true)}
                onOpenProfile={() => setShowOnboarding(true)}
                onOpenCrousMenu={() => setShowCrousMenu(true)}
                onOpenFreeRooms={() => setShowFreeRooms(true)}
              />
            )}

            {activeTab === 'schedule' && (
              <ScheduleView
                events={filteredEvents}
                onSelectCourse={setSelectedCourse}
                onOpenSettings={() => setActiveTab('settings')}
              />
            )}

            {activeTab === 'tasks' && (
              <TasksView
                tasks={tasks}
                events={filteredEvents}
                prefillSubject={prefillSubject}
                onClearPrefill={() => setPrefillSubject(null)}
                onAddTask={handleAddTask}
                onToggleTask={handleToggleTask}
                onDeleteTask={handleDeleteTask}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                availableGroups={availableGroups}
                isSyncing={isSyncing}
                lastSyncAt={lastSyncAt}
                otaUpdate={otaUpdate}
                isCheckingOta={isCheckingOta}
                isApplyingOta={isApplyingOta}
                otaStatusMsg={otaStatusMsg}
                onUpdateSettings={updateSettings}
                onForceSync={(url) => void runSync(url)}
                onOpenWidgetsPreview={() => setShowWidgetsPreview(true)}
                onCheckOta={() => void handleCheckOta()}
                onApplyOta={() => void handleApplyOta()}
              />
            )}
          </main>

          {/* Bottom Floating Dock: Next Course Mini-Pill + Liquid Glass Tab Bar (matching Images 1, 3, 4) */}
          <div className="bottom-dock">
            {nextOrCurrent && activeTab !== 'settings' && (
              <button
                type="button"
                className="next-course-pill pressable"
                onClick={() => setSelectedCourse(nextOrCurrent)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <span
                    style={{
                      width: '3.5px',
                      height: '24px',
                      borderRadius: '999px',
                      background: nextOrCurrent.palette.accent,
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontSize: '18px', flexShrink: 0 }}>{nextOrCurrent.emoji}</span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {nextOrCurrent.subjectTitle}
                    </div>
                    <div
                      style={{
                        fontSize: '11.5px',
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <MapPin size={11} />
                      {nextOrCurrent.rooms[0]?.name ?? 'ADE'}
                      {nextOrCurrent.teachers[0] ? ` · ${nextOrCurrent.teachers[0]}` : ''}
                    </div>
                  </div>
                </div>

                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: nextOrCurrent.palette.accent,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    flexShrink: 0,
                  }}
                >
                  <Clock size={12} />
                  {nextOrCurrent.start <= now
                    ? 'En cours'
                    : formatCountdown(nextOrCurrent.start.getTime() - now.getTime())}
                </span>
              </button>
            )}

            <nav aria-label="Navigation principale">
              <div
                className={`floating-tabbar ${isTabMorphing ? 'morphing' : ''}`}
                style={
                  {
                    '--active-idx': ['home', 'schedule', 'tasks', 'settings'].indexOf(activeTab),
                  } as React.CSSProperties
                }
              >
                <div className="tab-glass-indicator" aria-hidden="true" />
                <button
                  type="button"
                  className={`tab-btn ${activeTab === 'home' ? 'active' : ''}`}
                  onClick={() => switchTab('home')}
                >
                  <Home size={19} />
                  Accueil
                </button>
                <button
                  type="button"
                  className={`tab-btn ${activeTab === 'schedule' ? 'active' : ''}`}
                  onClick={() => switchTab('schedule')}
                >
                  <Calendar size={19} />
                  Cours
                </button>
                <button
                  type="button"
                  className={`tab-btn ${activeTab === 'tasks' ? 'active' : ''}`}
                  onClick={() => switchTab('tasks')}
                >
                  <CheckSquare size={19} />
                  Tâches
                </button>
                <button
                  type="button"
                  className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
                  onClick={() => switchTab('settings')}
                >
                  <Settings size={19} />
                  Réglages
                </button>
              </div>
            </nav>
          </div>
        </div>
      </div>

      <CourseDetailDialog
        course={selectedCourse}
        currentOverride={selectedCourse ? subjectOverrides[selectedCourse.subjectCode] : undefined}
        onClose={() => setSelectedCourse(null)}
        onAddTaskForCourse={(c) => {
          setPrefillSubject({ code: c.subjectCode, title: c.subjectTitle, colorHex: c.colorHex });
          switchTab('tasks');
        }}
        onSaveSubjectOverride={handleSaveSubjectOverride}
      />

      <WidgetsPreviewDialog
        open={showWidgetsPreview}
        events={filteredEvents}
        onClose={() => setShowWidgetsPreview(false)}
      />

      <CrousMenuDialog open={showCrousMenu} onClose={() => setShowCrousMenu(false)} />

      <FreeRoomsDialog
        open={showFreeRooms}
        events={events}
        onClose={() => setShowFreeRooms(false)}
      />

      <OnboardingModal
        open={showOnboarding}
        profile={profile}
        settings={settings}
        availableGroups={availableGroups}
        onSave={(newProfile, settingsPatch) => {
          setProfile(newProfile);
          try {
            localStorage.setItem(PROFILE_KEY, JSON.stringify(newProfile));
          } catch {
            // ignore
          }
          updateSettings(settingsPatch);
        }}
        onClose={() => setShowOnboarding(false)}
      />
    </>
  );
}

export default App;
