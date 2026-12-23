/// The app's own commands. Listing them here makes Tauri require an explicit
/// `allow-<command>` permission in the capabilities file for each one, so the
/// capabilities file is the single list of what the interface may call.
const COMMANDS: &[&str] = &[
    "find_update",
    "install_update",
    "open_remembered_database",
    "create_database",
    "open_database",
    "set_theme",
    "list_students",
    "add_student",
    "update_student",
    "archive_student",
    "restore_student",
    "list_staff",
    "add_staff",
    "update_staff",
    "set_staff_photo",
    "remove_staff_photo",
    "staff_deletion_warning",
    "delete_staff",
    "set_focus",
    "review_page",
    "save_entry",
    "change_entry_date",
    "overview",
    "student_history",
    "action_point_list",
    "delete_student",
    "save_pdf",
];

fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(COMMANDS)),
    )
    .expect("failed to run the Tauri build script");
}
