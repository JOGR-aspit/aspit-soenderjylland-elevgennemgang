import { useEffect, useState } from 'react';

import {
  closeWindow,
  onWindowClose,
  type DatabaseInfo,
  type Theme,
} from '../api';
import { AppHeader } from '../components/AppHeader';
import type { ScreenName } from '../components/MainNav';
import { SaveBanner } from '../components/SaveBanner';
import { useSaver } from '../components/useSaver';
import { HistoryScreen } from './history/HistoryScreen';
import styles from './MainShell.module.css';
import { OverviewScreen } from './overview/OverviewScreen';
import type { ReviewMemory } from './review/reviewPlace';
import { ReviewScreen } from './review/ReviewScreen';
import { StudentsScreen } from './students/StudentsScreen';
import { UnsavedDialog, type Leaving } from './UnsavedDialog';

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
  const [reviewMemory, setReviewMemory] = useState<ReviewMemory | null>(null);
  const [leaving, setLeaving] = useState<Leaving | null>(null);

  useEffect(() => {
    let stopListening: (() => void) | undefined;
    let ended = false;
    onWindowClose(async () => {
      if (await flush()) return true;
      setLeaving('close');
      return false;
    }).then(
      (stop) => {
        if (ended) stop();
        else stopListening = stop;
      },
      // Without the listener the window closes as usual; nothing to show.
      () => undefined,
    );
    return () => {
      ended = true;
      stopListening?.();
    };
  }, [flush]);

  async function openAnotherFile() {
    if (await flush()) onUseAnotherFile();
    else setLeaving('otherFile');
  }

  // Every change of screen sends what is waiting first.
  function showScreen(next: ScreenName) {
    void flush();
    setHistory(null);
    setReturnTo(null);
    setScreen(next);
  }

  function showHistory(studentId: number) {
    void flush();
    setReturnTo(null);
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
