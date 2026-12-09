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
import styles from './MainShell.module.css';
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
 * the current screen. Every change is saved before the user leaves a
 * screen, opens another file or closes the window. */
export function MainShell({
  database,
  theme,
  onThemeChange,
  onUseAnotherFile,
}: MainShellProps) {
  const saver = useSaver();
  const { saving, retry, flush } = saver;
  const [screen, setScreen] = useState<ScreenName>('review');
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

  return (
    <div className={styles.shell}>
      <div className={styles.top}>
        <AppHeader
          database={database}
          screen={screen}
          onScreenChange={(next) => {
            void flush();
            setScreen(next);
          }}
          saving={saving}
          notSaved={retry !== null}
          theme={theme}
          onThemeChange={onThemeChange}
          onUseAnotherFile={() => {
            void openAnotherFile();
          }}
        />
        {retry && <SaveBanner onRetry={retry} />}
      </div>
      <main className={styles.content}>
        {screen === 'review' ? (
          <ReviewScreen
            saver={saver}
            memory={reviewMemory}
            onLeave={setReviewMemory}
            onUseAnotherFile={() => {
              void openAnotherFile();
            }}
          />
        ) : (
          <StudentsScreen
            save={saver.save}
            onUseAnotherFile={() => {
              void openAnotherFile();
            }}
          />
        )}
      </main>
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
