use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum TaskStatus {
    NotStarted,
    InProgress,
    Questioning,
    Completed,
}

impl Default for TaskStatus {
    fn default() -> Self {
        TaskStatus::NotStarted
    }
}

/// Markdownファイルのfrontmatter部分
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TaskFrontmatter {
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub status: TaskStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub project_path: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

/// フロントエンドに返すタスク構造体
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    pub id: String,
    pub title: String,
    pub status: TaskStatus,
    pub content: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub project_path: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub level: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub parent_id: Option<String>,
    pub children: Vec<Task>,
    pub file_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatMessage {
    pub id: String,
    pub task_id: String,
    pub role: String,
    pub content: String,
    pub created_at: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub session_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub tasks_dir: String,
    #[serde(default = "default_opencode_path")]
    pub opencode_path: String,
    #[serde(default)]
    pub auto_commit: bool,
}

fn default_opencode_path() -> String {
    "opencode".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Counter {
    pub next_id: u32,
}

impl Default for Counter {
    fn default() -> Self {
        Counter { next_id: 1 }
    }
}

// --- ユーティリティ関数 ---

/// frontmatter付きMarkdownをパースする
pub fn parse_frontmatter(raw: &str) -> Result<(TaskFrontmatter, String), String> {
    let trimmed = raw.trim_start_matches('\u{feff}').trim();
    if !trimmed.starts_with("---") {
        return Err("frontmatterが見つかりません".to_string());
    }
    let after_first = &trimmed[3..];
    let end_pos = after_first
        .find("\n---")
        .ok_or("frontmatterの終端が見つかりません")?;
    let yaml_str = &after_first[..end_pos];
    let body = after_first[end_pos + 4..].trim().to_string();
    let frontmatter: TaskFrontmatter =
        serde_yaml::from_str(yaml_str).map_err(|e| format!("YAML解析エラー: {}", e))?;
    Ok((frontmatter, body))
}

/// TaskFrontmatterとMarkdown本文をファイル内容に変換する
pub fn serialize_frontmatter(fm: &TaskFrontmatter, content: &str) -> Result<String, String> {
    let yaml = serde_yaml::to_string(fm).map_err(|e| format!("YAMLシリアライズエラー: {}", e))?;
    Ok(format!("---\n{}---\n\n{}\n", yaml, content))
}
