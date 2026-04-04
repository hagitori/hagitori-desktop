use thiserror::Error;

#[derive(Debug, Error)]
pub enum DomError {
    #[error("invalid CSS selector '{selector}': {reason}")]
    InvalidSelector { selector: String, reason: String },

    #[error("node not found")]
    NodeNotFound(NodeId),

    #[error("node is not an element")]
    NotAnElement,

    #[error("HTML too large: {size} bytes (max {max} bytes)")]
    HtmlTooLarge { size: usize, max: usize },

    #[error("too many nodes: {count} (max {max})")]
    TooManyNodes { count: usize, max: usize },
}

/// re-export ego_tree's `NodeId` as our node identifier.
pub type NodeId = ego_tree::NodeId;
