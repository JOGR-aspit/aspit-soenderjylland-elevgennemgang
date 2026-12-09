use crate::state::AppState;
use crate::storage::config::Theme;

pub fn theme(state: &AppState) -> Theme {
    state.config().theme
}

pub fn set_theme(state: &AppState, theme: Theme) {
    state.update_config(|config| config.theme = theme);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_theme_is_light_until_changed_and_then_remembered() {
        let dir = tempfile::tempdir().unwrap();
        let state = AppState::load(dir.path());
        assert_eq!(theme(&state), Theme::Light);

        set_theme(&state, Theme::Dark);

        assert_eq!(theme(&state), Theme::Dark);
        assert_eq!(theme(&AppState::load(dir.path())), Theme::Dark);
    }
}
