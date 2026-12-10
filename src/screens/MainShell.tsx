import { useCallback, useState } from 'react';

import { closeWindow, type DatabaseInfo, type Theme } from '../api';
import { AppHeader } from '../components/AppHeader';
import { BackupBanner } from '../components/BackupBanner';
import type { ScreenName } from '../components/MainNav';
import { SaveBanner } from '../components/SaveBanner';
import { useSaver } from '../components/useSaver';
import { ActionPointsScreen } from './actionPoints/ActionPointsScreen';
import { HistoryScreen } from './history/HistoryScreen';
import styles from './MainShell.module.css';
import { OverviewScreen } from './overview/OverviewScreen';
import type { ReviewMemory, StudentInReview } from './review/reviewPlace';
import { ReviewScreen } from './review/ReviewScreen';
import { StudentsScreen } from './students/StudentsScreen';
import { UnsavedDialog, type Leaving } from './UnsavedDialog';
import { useBackupProblem } from './useBackupProblem';
import { useCloseWhenSaved } from './useCloseWhenSaved';

interface MainShellProps {
  database: DatabaseInfo;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onUseAnotherFile: () => void;
}

/** The main window once a file is open: the header, the save banner and
 * the current screen, or a student's history in its place. Every change is
 * saved before the user leaves a screen, opens another file or closes the
 * window. */
export function MainShell({
  database,
  theme,
  onThemeChange,
  onUseAnotherFile,
}: MainShellProps) {
  const saver = useSaver();
  const { saving, retry, flush } = saver;
  const [screen, setScreen] = useState<ScreenName>('review');
  /** The student whose history is open in place of `screen`. */
  const [history, setHistory] = useState<number | null>(null);
  /** The student whose history was just closed, so `screen` can put focus
   * back where the user left it. */
  const [returnTo, setReturnTo] = useState<number | null>(null);
  /** The student chosen on Handlinger, whom the review screen opens at. */
  const [reviewAt, setReviewAt] = useState<StudentInReview | null>(null);
  const [reviewMemory, setReviewMemory] = useState<ReviewMemory | null>(null);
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

  // Every change of screen sends what is waiting first.
  function showScreen(next: ScreenName) {
    void flush();
    setHistory(null);
    setReturnTo(null);
    setReviewAt(null);
    setScreen(next);
  }

  function showReviewAt(reviewId: number, studentId: number) {
    showScreen('review');
    setReviewAt({ reviewId, studentId });
  }

  function showHistory(studentId: number) {
    void flush();
    setReturnTo(null);
    // Back from the history, the review opens where the user left it.
    setReviewAt(null);
    setHistory(studentId);
  }

  function closeHistory() {
    setReturnTo(history);
    setHistory(null);
  }

  function chooseAnotherFile() {
    void openAnotherFile();
  }

  function content() {
    if (history !== null) {
      return (
        <HistoryScreen
          key={history}
          studentId={history}
          flush={flush}
          onBack={closeHistory}
          onUseAnotherFile={chooseAnotherFile}
        />
      );
    }
    switch (screen) {
      case 'review':
        return (
          <ReviewScreen
            saver={saver}
            memory={reviewMemory}
            openAt={reviewAt}
            onLeave={setReviewMemory}
            onShowHistory={showHistory}
            onUseAnotherFile={chooseAnotherFile}
          />
        );
      case 'overview':
        return (
          <OverviewScreen
            flush={flush}
            returnTo={returnTo}
            onShowHistory={showHistory}
            onShowStudents={() => {
              showScreen('students');
            }}
            onUseAnotherFile={chooseAnotherFile}
          />
        );
      case 'actionPoints':
        return (
          <ActionPointsScreen
            flush={flush}
            onOpenStudent={showReviewAt}
            onUseAnotherFile={chooseAnotherFile}
          />
        );
      case 'students':
        return (
          <StudentsScreen
            save={saver.save}
            returnTo={returnTo}
            onShowHistory={showHistory}
            onUseAnotherFile={chooseAnotherFile}
          />
        );
    }
  }

  return (
    <div className={styles.shell}>
      <div className={styles.top}>
        <AppHeader
          database={database}
          screen={screen}
          onScreenChange={showScreen}
          saving={saving}
          notSaved={retry !== null}
          theme={theme}
          onThemeChange={onThemeChange}
          onUseAnotherFile={chooseAnotherFile}
        />
        {retry && <SaveBanner onRetry={retry} />}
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
