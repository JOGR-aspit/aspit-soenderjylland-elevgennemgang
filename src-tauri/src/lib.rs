mod commands;
mod domain;
mod error;
mod services;
mod state;
mod storage;
#[cfg(test)]
mod test_log;
mod updater;
mod window;

use tauri::{Emitter, Manager};
use tauri_plugin_log::{Target, TargetKind};

use crate::state::AppState;
use crate::updater::GithubReleases;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Registered first, so a second start hands over to the running app
        // before anything else happens. Two running apps could write to the
        // same file at once.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            window::bring_to_front(app);
        }))
        .plugin(
            tauri_plugin_log::Builder::new()
                .clear_targets()
                .target(Target::new(TargetKind::LogDir { file_name: None }))
                .level(log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(updater::plugin())
        .setup(|app| {
            let handle = app.handle().clone();
            let state = AppState::load(&app.path().app_config_dir()?).reporting_backup_problems_to(
                move |problem| {
                    if handle.emit(commands::BACKUP_FAILED_EVENT, problem).is_err() {
                        log::warn!("could not tell the interface that a backup failed");
                    }
                },
            );
            services::backup::delete_unfinished(&state);
            let theme = services::settings::theme(&state);
            app.manage(state);
            app.manage(GithubReleases::new(app.handle()));
            window::create_main_window(app.handle(), theme)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::find_update,
            commands::install_update,
            commands::open_remembered_database,
            commands::create_database,
            commands::open_database,
            commands::set_theme,
            commands::list_students,
            commands::add_student,
            commands::update_student,
            commands::archive_student,
            commands::restore_student,
            commands::list_staff,
            commands::add_staff,
            commands::update_staff,
            commands::set_staff_photo,
            commands::remove_staff_photo,
            commands::staff_deletion_warning,
            commands::delete_staff,
            commands::set_focus,
            commands::review_page,
            commands::save_entry,
            commands::change_entry_date,
            commands::overview,
            commands::student_history,
            commands::action_point_list,
            commands::delete_student,
            commands::save_pdf,
        ])
        .run(tauri::generate_context!())
        .expect("error while running the app");
}
