import { useEffect, useState } from 'react';

import {
  initialTheme,
  openRememberedDatabase,
  setTheme,
  type DatabaseInfo,
  type DatabaseStatus,
  type Theme,
} from './api';
import { FileScreen, type FileProblem } from './screens/FileScreen';
import { MainShell } from './screens/MainShell';

type View =
  | { name: 'loading' }
  | { name: 'file'; current: DatabaseInfo | null; problem: FileProblem | null }
  | { name: 'open'; database: DatabaseInfo };

export function App() {
  const [view, setView] = useState<View>({ name: 'loading' });
  const [theme, setCurrentTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    openRememberedDatabase().then(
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
    case 'loading':
      return null;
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
          theme={theme}
          onThemeChange={changeTheme}
          onUseAnotherFile={() => {
            setView({ name: 'file', current: view.database, problem: null });
          }}
        />
      );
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
        problem: { error: status.error.kind, path: status.path, mode: 'open' },
      };
  }
}

const unexpectedProblemAtStart: View = {
  name: 'file',
  current: null,
  problem: { error: 'unexpected', path: null, mode: 'open' },
};
