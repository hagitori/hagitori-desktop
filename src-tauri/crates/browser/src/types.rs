use std::collections::HashMap;

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct InterceptedRequest {
    pub url: String,
    pub method: String,
    pub post_body: Option<String>,
    pub headers: HashMap<String, String>,
    pub resource_type: Option<String>,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct InterceptedResponse {
    pub url: String,
    pub status: u16,
    pub body: String,
    pub base64_encoded: bool,
    pub headers: HashMap<String, String>,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct InterceptedPageData {
    pub requests: Vec<InterceptedRequest>,
    pub responses: Vec<InterceptedResponse>,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(untagged)]
pub enum MouseTarget {
    Selector(String),
    Position { x: f64, y: f64 },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum MouseButtonKind {
    Left,
    Middle,
    Right,
}

impl MouseButtonKind {
    pub fn buttons_mask(self) -> i64 {
        match self {
            Self::Left => 1,
            Self::Right => 2,
            Self::Middle => 4,
        }
    }
}
