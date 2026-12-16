import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, CheckSquare, Clock, Home, MapPin, Settings } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { CourseDetailDialog } from './components/CourseDetailDialog';
import { FreeRoomsDialog } from './components/FreeRoomsDialog';
import { HomeView } from './components/HomeView';
import { OnboardingModal } from './components/OnboardingModal';
import { ScheduleView } from './components/ScheduleView';
import { SettingsView } from './components/SettingsView';
import { ShareCompareDialog } from './components/ShareCompareDialog';
import { SibraBusDialog } from './components/SibraBusDialog';
import { TasksView } from './components/TasksView';
import { WidgetsPreviewDialog } from './components/WidgetsPreviewDialog';
import { fetchAndSyncAde, loadCachedEvents } from './lib/adeSync';
import { formatCountdown } from './lib/dateUtils';
import { DEFAULT_USMB_ADE_URL, isAlternantEvent, matchesUsmbGroup } from './lib/icsParser';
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
  refreshMinutes: 30,
  selectedGroup: 'ALL',
  excludeAlternants: true,
  colorScheme: 'light',
  accent: 'emerald',
  phoneFrame: true,
  notificationsEnabled: false,
  endOfDayBusEnabled: true,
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
  const [syncError, setSyncError] = useState<string | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<CourseEvent | null>(null);
  const [showWidgetsPreview, setShowWidgetsPreview] = useState(false);
  const [showFreeRooms, setShowFreeRooms] = useState(false);
  const [showSibraBus, setShowSibraBus] = useState(false);
  const [showShareCompare, setShowShareCompare] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(loadProfile);
  const [showOnboarding, setShowOnboarding] = useState(() => !loadProfile().onboarded);
  const [subjectOverrides, setSubjectOverrides] = useState<SubjectOverridesMap>(loadSubjectOverrides);
  const tabDirectionRef = useRef(1);

  const TAB_ORDER: TabId[] = ['home', 'schedule', 'tasks', 'settings'];

  const switchTab = (tab: TabId) => {
    if (tab === activeTab) return;
    const prevIdx = TAB_ORDER.indexOf(activeTab);
    const nextIdx = TAB_ORDER.indexOf(tab);
    tabDirectionRef.current = nextIdx >= prevIdx ? 1 : -1;
    setActiveTab(tab);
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
    async (customUrl?: string, force = false) => {
      const targetUrl = customUrl ?? settings.adeUrl;
      if (!targetUrl) return;
      setIsSyncing(true);
      const result = await fetchAndSyncAde(targetUrl, events, { force: force || Boolean(customUrl) });
      setEvents(result.events);
      setLastSyncAt(result.syncedAt);
      setSyncError(result.error ?? null);
      setIsSyncing(false);
      if (settings.notificationsEnabled && !result.fromCache) {
        void scheduleCourseNotifications(result.events, true);
      }
    },
    [settings.adeUrl, settings.notificationsEnabled, events],
  );

  // Initial sync & OTA check on mount + dismiss HTML splash screen smoothly
  useEffect(() => {
    const splash = document.getElementById('app-splash');
    if (splash) {
      const timer = window.setTimeout(() => {
        splash.classList.add('hide');
        window.setTimeout(() => splash.remove(), 280);
      }, 280);
      return () => window.clearTimeout(timer);
    }
  }, []);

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
    return overridden.filter((ev) => {
      if (settings.excludeAlternants && isAlternantEvent(ev)) return false;
      return matchesUsmbGroup(ev.groups, settings.selectedGroup);
    });
  }, [events, settings.selectedGroup, settings.excludeAlternants, subjectOverrides]);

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

  const tabVariants = {
    enter: (dir: number) => ({ opacity: 0, x: dir * 24 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => ({ opacity: 0, x: dir * -24 }),
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className={`app-viewport ${settings.phoneFrame ? 'phone-frame' : ''}`}>
        <div className="app-shell">
          <main style={{ flex: 1, position: 'relative' }}>
            <AnimatePresence mode="popLayout" initial={false} custom={tabDirectionRef.current}>
              <motion.div
                key={activeTab}
                custom={tabDirectionRef.current}
                variants={tabVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ type: 'spring', bounce: 0, duration: 0.26 }}
              >
                {activeTab === 'home' && (
                  <HomeView
                    profile={profile}
                    events={filteredEvents}
                    tasks={tasks}
                    endOfDayBusEnabled={settings.endOfDayBusEnabled}
                    isSyncing={isSyncing}
                    syncError={syncError}
                    onSync={() => void runSync(undefined, true)}
                    onSelectCourse={setSelectedCourse}
                    onToggleTask={handleToggleTask}
                    onNavigateTab={(tab) => switchTab(tab)}
                    onOpenWidgetsPreview={() => setShowWidgetsPreview(true)}
                    onOpenProfile={() => setShowOnboarding(true)}
                    onOpenFreeRooms={() => setShowFreeRooms(true)}
                    onOpenSibraBus={() => setShowSibraBus(true)}
                    onOpenShareCompare={() => setShowShareCompare(true)}
                  />
                )}

                {activeTab === 'schedule' && (
                  <ScheduleView
                    events={filteredEvents}
                    allEvents={events}
                    availableGroups={availableGroups}
                    onSelectCourse={setSelectedCourse}
                    onOpenSettings={() => switchTab('settings')}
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
                    eventsCount={filteredEvents.length}
                    isSyncing={isSyncing}
                    lastSyncAt={lastSyncAt}
                    syncError={syncError}
                    otaUpdate={otaUpdate}
                    isCheckingOta={isCheckingOta}
                    isApplyingOta={isApplyingOta}
                    otaStatusMsg={otaStatusMsg}
                    onUpdateSettings={updateSettings}
                    onForceSync={(url) => void runSync(url, true)}
                    onOpenWidgetsPreview={() => setShowWidgetsPreview(true)}
                    onCheckOta={() => void handleCheckOta()}
                    onApplyOta={() => void handleApplyOta()}
                  />
                )}
              </motion.div>
            </AnimatePresence>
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
              <div className="floating-tabbar">
                {(
                  [
                    { id: 'home', label: 'Accueil', Icon: Home },
                    { id: 'schedule', label: 'Cours', Icon: Calendar },
                    { id: 'tasks', label: 'Tâches', Icon: CheckSquare },
                    { id: 'settings', label: 'Réglages', Icon: Settings },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const isActive = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`tab-btn ${isActive ? 'active' : ''}`}
                      onClick={() => switchTab(id)}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="liquid-tab-pill"
                          className="tab-glass-pill"
                          transition={{ type: 'spring', stiffness: 460, damping: 32, mass: 0.85 }}
                        />
                      )}
                      <Icon size={19} style={{ position: 'relative', zIndex: 1 }} />
                      <span style={{ position: 'relative', zIndex: 1 }}>{label}</span>
                    </button>
                  );
                })}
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

      <FreeRoomsDialog
        open={showFreeRooms}
        events={events}
        onClose={() => setShowFreeRooms(false)}
      />

      <SibraBusDialog open={showSibraBus} onClose={() => setShowSibraBus(false)} />

      <ShareCompareDialog
        open={showShareCompare}
        adeUrl={settings.adeUrl}
        myEvents={filteredEvents}
        onClose={() => setShowShareCompare(false)}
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
    </MotionConfig>
  );
}

export default App;
