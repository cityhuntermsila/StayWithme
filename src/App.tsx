import { useCallback, useEffect, useState } from 'react';
import { AppScreen, COMPANIONS } from './types';
import { useAppStore } from './store/useAppStore';
import { HomeScreen } from './screens/HomeScreen';
import { DbtCrisisHubScreen } from './screens/DbtCrisisHubScreen';
import { CrisisPlanScreen } from './screens/CrisisPlanScreen';
import { AudioExercisesScreen } from './screens/AudioExercisesScreen';
import { PsychoeducationScreen } from './screens/PsychoeducationScreen';
import { BreatheScreen } from './screens/BreatheScreen';
import { GroundScreen } from './screens/GroundScreen';
import { CompanionScreen } from './screens/CompanionScreen';
import { JournalScreen } from './screens/JournalScreen';
import { ReportScreen } from './screens/ReportScreen';
import { SosScreen } from './screens/SosScreen';
import { BottomNav } from './components/BottomNav';
import { SettingsModal } from './components/SettingsModal';
import {
  preloadStandardSitePhrases,
  setActiveVoiceCompanion,
  setGlobalSpeechRate,
  setGlobalVoiceEnabled,
  setVoiceOfflineMode,
} from './utils/voiceAndHaptics';

export default function App() {
  const {
    profile,
    episodes,
    diaryEntries,
    customSkills,
    crisisPlan,
    completedChapters,
    currentTension,
    setCurrentTension,
    scenario,
    setScenario,
    snapshot,
    breathing,
    setBreathing,
    updateProfile,
    addEpisode,
    addDiaryEntry,
    addCustomSkill,
    toggleFavoriteSkill,
    removeCustomSkill,
    updateCrisisPlan,
    toggleChapterComplete,
    resetLocalData,
  } = useAppStore();

  const [activeScreen, setActiveScreen] = useState<AppScreen>('home');
  const [journalInitialTab, setJournalInitialTab] = useState<'episodes' | 'diary'>('episodes');
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-companion', profile.companion);
    setActiveVoiceCompanion(profile.companion);
  }, [profile.companion]);

  useEffect(() => {
    setGlobalVoiceEnabled(profile.settings.ttsEnabled);
  }, [profile.settings.ttsEnabled]);

  useEffect(() => {
    setGlobalSpeechRate(profile.settings.speechRate ?? 0.92);
  }, [profile.settings.speechRate]);

  useEffect(() => {
    setVoiceOfflineMode(profile.settings.offlineOnly);
  }, [profile.settings.offlineOnly]);

  useEffect(() => {
    if (!profile.settings.ttsEnabled) return;
    preloadStandardSitePhrases(
      profile.companion,
      profile.firstName,
      COMPANIONS[profile.companion].name
    );
  }, [profile.companion, profile.firstName, profile.settings.ttsEnabled, profile.settings.offlineOnly]);

  const handleHapticPulse = useCallback(() => {
    // Haptic vibration handled natively by BreatheScreen
  }, []);

  const handleStartPanicFlow = useCallback(() => {
    setActiveScreen('dbtHub');
  }, []);

  const handleOpenDailyMood = useCallback(() => {
    setJournalInitialTab('diary');
    setActiveScreen('journal');
  }, []);

  const handleNavigate = useCallback((screen: AppScreen) => {
    if (screen === 'journal') {
      setJournalInitialTab('episodes');
    }
    setActiveScreen(screen);
  }, []);

  const handleCompleteBreathing = useCallback(
    (startHr: number, endHr: number) => {
      addEpisode({
        startedAt: new Date().toISOString(),
        durationMinutes: 1,
        peakHeartRate: startHr,
        postToolHeartRate: endHr,
        intensity: currentTension,
        trigger: scenario === 'panic' ? 'تنبيه تلقائي من الساعة' : 'بدء جلسة تنفّس 4-2-6',
        toolUsed: 'breathe',
        source: scenario === 'panic' ? 'watch' : 'manual',
      });
      if (scenario === 'panic') {
        setScenario('calm');
      }
    },
    [addEpisode, currentTension, scenario, setScenario]
  );

  const handleCompleteGrounding = useCallback(
    (summaryItems: string[]) => {
      addEpisode({
        startedAt: new Date().toISOString(),
        durationMinutes: 4,
        peakHeartRate: Math.max(snapshot.heartRateBpm + 12, 102),
        postToolHeartRate: snapshot.heartRateBpm,
        intensity: currentTension,
        trigger:
          summaryItems.length > 0
            ? `تمرين التأريض (${summaryItems.slice(0, 3).join('، ')})`
            : 'تمرين التأريض 5-4-3-2-1',
        toolUsed: 'ground',
        source: 'manual',
      });
    },
    [addEpisode, currentTension, snapshot.heartRateBpm]
  );

  const handleLogSkillUsed = useCallback(
    (skillName: string) => {
      const today = new Date().toISOString().slice(0, 10);
      addDiaryEntry({
        date: today,
        mood: currentTension >= 7 ? 'tense' : currentTension >= 4 ? 'anxious' : 'calm',
        anticipatoryAnxiety: currentTension,
        distressLevel: currentTension,
        emotions: currentTension >= 7 ? ['قلق', 'توتّر'] : ['توتّر'],
        skillsPracticed: [skillName],
        note: `تم تطبيق ${skillName}.`,
      });
    },
    [addDiaryEntry, currentTension]
  );

  const showBottomNav =
    activeScreen !== 'breathe' && activeScreen !== 'ground' && activeScreen !== 'report';

  const navActiveTab: AppScreen =
    activeScreen === 'dbtHub' ||
    activeScreen === 'crisisPlan' ||
    activeScreen === 'audioExercises' ||
    activeScreen === 'psychoeducation'
      ? 'home'
      : activeScreen === 'report'
        ? 'journal'
        : activeScreen;

  return (
    <div
      dir="rtl"
      data-companion={profile.companion}
      className="min-h-screen bg-[var(--c-backdrop)] text-[var(--c-ink)] flex justify-center lg:py-8 lg:px-4 transition-colors duration-300"
    >
      <main
        aria-label="تطبيق مرافقي للهاتف"
        className="w-full lg:max-w-[430px] min-h-screen lg:min-h-[780px] bg-[var(--c-canvas)] lg:rounded-[34px] lg:shadow-xl lg:shadow-black/10 lg:border lg:border-[var(--c-border)] flex flex-col justify-between overflow-hidden transition-colors duration-300"
      >
        <div className="flex-1 overflow-y-auto">
          {activeScreen === 'home' && (
            <HomeScreen
              profile={profile}
              snapshot={snapshot}
              episodes={episodes}
              completedChaptersCount={completedChapters.length}
              onStartPanicFlow={handleStartPanicFlow}
              onOpenDailyMood={handleOpenDailyMood}
              onNavigate={handleNavigate}
              onOpenSettings={() => setSettingsOpen(true)}
              onToggleTts={() =>
                updateProfile((p) => ({
                  ...p,
                  settings: { ...p.settings, ttsEnabled: !p.settings.ttsEnabled },
                }))
              }
            />
          )}

          {activeScreen === 'dbtHub' && (
            <DbtCrisisHubScreen
              profile={profile}
              currentTension={currentTension}
              onChangeTension={setCurrentTension}
              customSkills={customSkills}
              crisisPlan={crisisPlan}
              onAddCustomSkill={addCustomSkill}
              onToggleFavoriteSkill={toggleFavoriteSkill}
              onRemoveCustomSkill={removeCustomSkill}
              onLogSkillUsed={handleLogSkillUsed}
              onNavigate={handleNavigate}
              onBack={() => setActiveScreen('home')}
            />
          )}

          {activeScreen === 'crisisPlan' && (
            <CrisisPlanScreen
              profile={profile}
              crisisPlan={crisisPlan}
              onUpdateCrisisPlan={updateCrisisPlan}
              onNavigate={handleNavigate}
              onBack={() => setActiveScreen('home')}
            />
          )}

          {activeScreen === 'audioExercises' && (
            <AudioExercisesScreen
              profile={profile}
              onLogAudioCompleted={(title) => handleLogSkillUsed(`تمرين صوتي: ${title}`)}
              onBack={() => setActiveScreen('home')}
            />
          )}

          {activeScreen === 'psychoeducation' && (
            <PsychoeducationScreen
              completedChapters={completedChapters}
              onToggleChapterComplete={toggleChapterComplete}
              onBack={() => setActiveScreen('home')}
            />
          )}

          {activeScreen === 'breathe' && (
            <BreatheScreen
              profile={profile}
              snapshot={snapshot}
              breathing={breathing}
              setBreathing={setBreathing}
              onHapticPulse={handleHapticPulse}
              onToggleTts={() =>
                updateProfile((p) => ({
                  ...p,
                  settings: { ...p.settings, ttsEnabled: !p.settings.ttsEnabled },
                }))
              }
              onCompleteSession={handleCompleteBreathing}
              onClose={() => setActiveScreen('home')}
              onGoToGrounding={() => setActiveScreen('ground')}
            />
          )}

          {activeScreen === 'ground' && (
            <GroundScreen
              profile={profile}
              currentHr={snapshot.heartRateBpm}
              onCompleteGrounding={handleCompleteGrounding}
              onBack={() => setActiveScreen('home')}
              onGoToBreathe={() => setActiveScreen('breathe')}
            />
          )}

          {activeScreen === 'companion' && (
            <CompanionScreen
              profile={profile}
              snapshot={snapshot}
              onToggleTts={() =>
                updateProfile((p) => ({
                  ...p,
                  settings: { ...p.settings, ttsEnabled: !p.settings.ttsEnabled },
                }))
              }
              onToggleOffline={() =>
                updateProfile((p) => ({
                  ...p,
                  settings: { ...p.settings, offlineOnly: !p.settings.offlineOnly },
                }))
              }
              onSaveChatEpisode={(data) =>
                addEpisode({
                  startedAt: new Date().toISOString(),
                  durationMinutes: 5,
                  peakHeartRate: Math.max(snapshot.heartRateBpm + 10, 100),
                  postToolHeartRate: snapshot.heartRateBpm,
                  intensity: data.intensity,
                  trigger: data.trigger,
                  automaticThought: data.automaticThought,
                  toolUsed: 'chat',
                  source: 'manual',
                })
              }
              onNavigate={handleNavigate}
              onBack={() => setActiveScreen('home')}
            />
          )}

          {activeScreen === 'journal' && (
            <JournalScreen
              key={journalInitialTab}
              episodes={episodes}
              diaryEntries={diaryEntries}
              initialTab={journalInitialTab}
              onAddEpisode={addEpisode}
              onAddDiaryEntry={addDiaryEntry}
              onOpenReport={() => setActiveScreen('report')}
              onBack={() => setActiveScreen('home')}
            />
          )}

          {activeScreen === 'report' && (
            <ReportScreen
              profile={profile}
              episodes={episodes}
              diaryEntries={diaryEntries}
              onToggleShareBiometrics={() =>
                updateProfile((p) => ({
                  ...p,
                  settings: { ...p.settings, shareBiometrics: !p.settings.shareBiometrics },
                }))
              }
              onBack={() => setActiveScreen('journal')}
            />
          )}

          {activeScreen === 'sos' && (
            <SosScreen
              profile={profile}
              onToggleShareGps={() =>
                updateProfile((p) => ({
                  ...p,
                  settings: { ...p.settings, shareGpsOnSos: !p.settings.shareGpsOnSos },
                }))
              }
              onBack={() => setActiveScreen('home')}
            />
          )}
        </div>

        {showBottomNav && (
          <BottomNav activeScreen={navActiveTab} onNavigate={handleNavigate} />
        )}
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profile={profile}
        onUpdateProfile={updateProfile}
        onResetLocalData={resetLocalData}
      />
    </div>
  );
}
