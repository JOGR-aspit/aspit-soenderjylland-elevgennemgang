import { useEffect, useState } from 'react';

import {
  appVersion,
  findUpdate,
  initialTheme,
  installUpdate,
  openRememberedDatabase,
  setTheme,
  type DatabaseInfo,
  type DatabaseStatus,
  type Theme,
} from './api';
import { FileScreen, type FileProblem } from './screens/file/FileScreen';
import { MainShell } from './screens/MainShell';
import { StartScreen } from './screens/start/StartScreen';

type View =
  | { name: 'start'; updating: boolean }
  | { name: 'file'; current: DatabaseInfo | null; problem: FileProblem | null }
  | { name: 'open'; database: DatabaseInfo };

export function App() {
  const [view, setView] = useState<View>({ name: 'start', updating: false });
  const [theme, setCurrentTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    updateApp(() => {
      if (!cancelled) setView({ name: 'start', updating: true });
    })
      .then(openRememberedDatabase)
      .then(
        (status) => {
          if (!cancelled) setView(viewAtStart(status));
        },
        () => {
          if (!cancelled) setView(unexpectedProblemAtStart);
        },
      );
    return () => {
      cancelled = true;
    };
  }, []);

  function changeTheme(next: Theme) {
    setCurrentTheme(next);
    void setTheme(next);
  }

  switch (view.name) {
    case 'start':
      return <StartScreen updating={view.updating} />;
    case 'file': {
      const { current, problem } = view;
      return (
        <FileScreen
          current={current}
          initialProblem={problem}
          onOpened={(database) => {
            setView({ name: 'open', database });
          }}
          onCancel={() => {
            if (current) setView({ name: 'open', database: current });
          }}
        />
      );
    }
    case 'open':
      return (
        <MainShell
          database={view.database}
          version={appVersion()}
          theme={theme}
          onThemeChange={changeTheme}
          onUseAnotherFile={() => {
            setView({ name: 'file', current: view.database, problem: null });
          }}
        />
      );
  }
}

/** Installs an update if there is one, before any file is opened, so an
 * update never touches an open file. Installing it closes the app; whatever
 * else happens, this resolves and the app opens in the installed version. */
async function updateApp(onFound: () => void): Promise<void> {
  try {
    if ((await findUpdate()) === null) return;
    onFound();
    await installUpdate();
  } catch {
    // The user came to open the app, not to update it. The core logs why.
  }
}

function viewAtStart(status: DatabaseStatus): View {
  switch (status.status) {
    case 'none':
      return { name: 'file', current: null, problem: null };
    case 'open':
      return { name: 'open', database: status };
    case 'failed':
      return {
        name: 'file',
        current: null,
        problem: { error: status.error, path: status.path, mode: 'open' },
      };
  }
}

const unexpectedProblemAtStart: View = {
  name: 'file',
  current: null,
  problem: { error: 'unexpected', path: null, mode: 'open' },
};
