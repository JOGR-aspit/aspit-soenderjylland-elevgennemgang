import { useCallback, useState } from 'react';

import { closeWindow, type DatabaseInfo, type Theme } from '../api';
import { AppHeader } from '../components/AppHeader';
import { BackupBanner } from '../components/BackupBanner';
import { SaveBanner } from '../components/SaveBanner';
import { useSaver } from '../components/useSaver';
import { ActionPointsScreen } from './actionPoints/ActionPointsScreen';
import { HistoryScreen } from './history/HistoryScreen';
import styles from './MainShell.module.css';
import { OverviewScreen } from './overview/OverviewScreen';
import { ReviewScreen } from './review/ReviewScreen';
import { StaffScreen } from './staff/StaffScreen';
import { StudentsScreen } from './students/StudentsScreen';
import { UnsavedDialog, type Leaving } from './UnsavedDialog';
import { useBackupProblem } from './useBackupProblem';
import { useCloseWhenSaved } from './useCloseWhenSaved';
import { useScreenMemory } from './useScreenMemory';
import { useShellPlace, type SubScreen } from './useShellPlace';

interface MainShellProps {
  database: DatabaseInfo;
  /** The version of the running app. */
  version: string;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onUseAnotherFile: () => void;
}

/** The main window once a file is open: the header, the save banner and
 * the current screen, or a sub-screen in its place. Every change is saved
 * before the user leaves a screen, opens another file or closes the
 * window. */
export function MainShell({
  database,
  version,
  theme,
  onThemeChange,
  onUseAnotherFile,
}: MainShellProps) {
  const saver = useSaver();
  const { saving, retry, flush } = saver;
  const place = useShellPlace(flush);
  const memory = useScreenMemory();
  const [leaving, setLeaving] = useState<Leaving | null>(null);

  const backup = useBackupProblem(database.backupProblem);

  const askBeforeClosing = useCallback(() => {
    setLeaving('close');
  }, []);
  useCloseWhenSaved(flush, askBeforeClosing);

  async function openAnotherFile() {
    if (await flush()) onUseAnotherFile();
    else setLeaving('otherFile');
  }

  function chooseAnotherFile() {
    void openAnotherFile();
  }

  function subScreenContent(subScreen: SubScreen) {
    switch (subScreen.name) {
      case 'history':
        return (
          <HistoryScreen
            key={subScreen.studentId}
            studentId={subScreen.studentId}
            flush={flush}
            saveOnce={saver.saveOnce}
            onBack={place.closeSubScreen}
            onDeleted={() => {
              memory.forgetDeletedStudent(subScreen.studentId);
              place.showStudentDeleted();
            }}
            onUseAnotherFile={chooseAnotherFile}
            filePath={database.path}
          />
        );
      case 'staff':
        return (
          <StaffScreen
            save={saver.save}
            saveOnce={saver.saveOnce}
            onStaffDeleted={memory.forgetDeletedStaff}
            onBack={place.closeSubScreen}
            onUseAnotherFile={chooseAnotherFile}
            filePath={database.path}
          />
        );
    }
  }

  function content() {
    if (place.subScreen !== null) return subScreenContent(place.subScreen);
    switch (place.screen) {
      case 'review':
        return (
          <ReviewScreen
            saver={saver}
            memory={memory.review}
            openAt={place.reviewAt}
            takesFocus={!place.backToSettings}
            onLeave={memory.setReview}
            onShowHistory={place.showHistory}
            onUseAnotherFile={chooseAnotherFile}
            filePath={database.path}
          />
        );
      case 'overview':
        return (
          <OverviewScreen
            flush={flush}
            scale={memory.overviewScale}
            onScaleChange={memory.setOverviewScale}
            returnTo={place.returnToStudent}
            onShowHistory={place.showHistory}
            onShowStudents={() => {
              place.showScreen('students');
            }}
            onUseAnotherFile={chooseAnotherFile}
            filePath={database.path}
          />
        );
      case 'actionPoints':
        return (
          <ActionPointsScreen
            flush={flush}
            by={memory.actionPointsBy}
            onByChange={memory.setActionPointsBy}
            onOpenStudent={place.showReviewAt}
            onUseAnotherFile={chooseAnotherFile}
            filePath={database.path}
          />
        );
      case 'students':
        return (
          <StudentsScreen
            save={saver.save}
            studentDeleted={place.studentDeleted}
            returnTo={place.returnToStudent}
            onShowHistory={place.showHistory}
            onUseAnotherFile={chooseAnotherFile}
            filePath={database.path}
          />
        );
    }
  }

  return (
    <div className={styles.shell}>
      <div className={styles.top}>
        <AppHeader
          database={database}
          version={version}
          screen={place.screen}
          onScreenChange={place.showScreen}
          saving={saving}
          notSaved={retry !== null}
          theme={theme}
          onThemeChange={onThemeChange}
          onUseAnotherFile={chooseAnotherFile}
          onShowStaff={place.showStaff}
          settingsRef={place.settingsRef}
        />
        {retry && <SaveBanner path={database.path} onRetry={retry} />}
        {backup.problem && (
          <BackupBanner problem={backup.problem} onHide={backup.hide} />
        )}
      </div>
      <main className={styles.content}>{content()}</main>
      {leaving && (
        <UnsavedDialog
          leaving={leaving}
          onRetry={() => {
            retry?.();
            return flush();
          }}
          onLeave={() => {
            if (leaving === 'close') void closeWindow();
            else onUseAnotherFile();
          }}
          onClose={() => {
            setLeaving(null);
          }}
        />
      )}
    </div>
  );
}
