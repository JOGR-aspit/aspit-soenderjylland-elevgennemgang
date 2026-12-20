import { useCallback, useState } from 'react';

import { closeWindow, type DatabaseInfo, type Scale, type Theme } from '../api';
import { AppHeader } from '../components/AppHeader';
import { BackupBanner } from '../components/BackupBanner';
import { SaveBanner } from '../components/SaveBanner';
import { useSaver } from '../components/useSaver';
import { ActionPointsScreen } from './actionPoints/ActionPointsScreen';
import { HistoryScreen } from './history/HistoryScreen';
import styles from './MainShell.module.css';
import { OverviewScreen } from './overview/OverviewScreen';
import { forgetStudent, type ReviewMemory } from './review/reviewPlace';
import { ReviewScreen } from './review/ReviewScreen';
import { StudentsScreen } from './students/StudentsScreen';
import { UnsavedDialog, type Leaving } from './UnsavedDialog';
import { useBackupProblem } from './useBackupProblem';
import { useCloseWhenSaved } from './useCloseWhenSaved';
import { useShellPlace, type SubScreen } from './useShellPlace';

interface MainShellProps {
  database: DatabaseInfo;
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
  theme,
  onThemeChange,
  onUseAnotherFile,
}: MainShellProps) {
  const saver = useSaver();
  const { saving, retry, flush } = saver;
  const place = useShellPlace(flush);
  const [reviewMemory, setReviewMemory] = useState<ReviewMemory | null>(null);
  /** The overview's scale: kept while the window is open, never stored, so
   * every meeting starts on Trivsel (features/trivsel-and-parathed.md). */
  const [overviewScale, setOverviewScale] = useState<Scale>('wellbeing');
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

  /** Nothing typed about a deleted student stays in the window. */
  function forgetDrafts(studentId: number) {
    setReviewMemory((memory) => memory && forgetStudent(memory, studentId));
  }

  function chooseAnotherFile() {
    void openAnotherFile();
  }

  /** A student's history, the one sub-screen so far. */
  function subScreenContent(subScreen: SubScreen) {
    return (
      <HistoryScreen
        key={subScreen.studentId}
        studentId={subScreen.studentId}
        flush={flush}
        saveOnce={saver.saveOnce}
        onBack={place.closeSubScreen}
        onDeleted={() => {
          forgetDrafts(subScreen.studentId);
          place.showStudentDeleted();
        }}
        onUseAnotherFile={chooseAnotherFile}
        filePath={database.path}
      />
    );
  }

  function content() {
    if (place.subScreen !== null) return subScreenContent(place.subScreen);
    switch (place.screen) {
      case 'review':
        return (
          <ReviewScreen
            saver={saver}
            memory={reviewMemory}
            openAt={place.reviewAt}
            onLeave={setReviewMemory}
            onShowHistory={place.showHistory}
            onUseAnotherFile={chooseAnotherFile}
            filePath={database.path}
          />
        );
      case 'overview':
        return (
          <OverviewScreen
            flush={flush}
            scale={overviewScale}
            onScaleChange={setOverviewScale}
            returnTo={place.returnTo}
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
            returnTo={place.returnTo}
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
          screen={place.screen}
          onScreenChange={place.showScreen}
          saving={saving}
          notSaved={retry !== null}
          theme={theme}
          onThemeChange={onThemeChange}
          onUseAnotherFile={chooseAnotherFile}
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
