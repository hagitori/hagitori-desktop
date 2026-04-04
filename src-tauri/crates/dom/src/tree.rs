use ego_tree::NodeRef;
use html5ever::{LocalName, QualName, ns};
use scraper::{Html, Node, Selector};

use crate::error::{DomError, NodeId};

/// Maximum HTML size for parsing (5 MB).
const MAX_HTML_SIZE: usize = 5 * 1024 * 1024;

/// Maximum number of nodes allowed in a tree.
const MAX_NODES: usize = 100_000;

/// A mutable DOM tree backed by `scraper::Html` + `ego_tree`.
pub struct DomTree {
    html: Html,
}

// ─── Construction ────────────────────────────────────────────────────────────

impl DomTree {
    /// Parse an HTML string as a full document.
    pub fn parse(input: &str) -> Result<Self, DomError> {
        if input.len() > MAX_HTML_SIZE {
            return Err(DomError::HtmlTooLarge {
                size: input.len(),
                max: MAX_HTML_SIZE,
            });
        }
        let html = Html::parse_document(input);
        let tree = Self { html };
        let count = tree.node_count();
        if count > MAX_NODES {
            return Err(DomError::TooManyNodes {
                count,
                max: MAX_NODES,
            });
        }
        Ok(tree)
    }

    /// Parse an HTML string as a fragment (no `<html>`/`<body>` wrappers).
    pub fn parse_fragment(input: &str) -> Result<Self, DomError> {
        if input.len() > MAX_HTML_SIZE {
            return Err(DomError::HtmlTooLarge {
                size: input.len(),
                max: MAX_HTML_SIZE,
            });
        }
        let html = Html::parse_fragment(input);
        let tree = Self { html };
        let count = tree.node_count();
        if count > MAX_NODES {
            return Err(DomError::TooManyNodes {
                count,
                max: MAX_NODES,
            });
        }
        Ok(tree)
    }

    /// Returns the root [`NodeId`].
    pub fn root_id(&self) -> NodeId {
        self.html.tree.root().id()
    }

    /// Total number of nodes in the tree.
    pub fn node_count(&self) -> usize {
        self.html.tree.root().descendants().count()
    }
}

// ─── CSS Selection ───────────────────────────────────────────────────────────

impl DomTree {
    /// Select all elements matching a CSS selector, searching the whole document.
    /// Results are returned in document order (tree traversal), not arena order.
    pub fn select(&self, css: &str) -> Result<Vec<NodeId>, DomError> {
        let sel = parse_selector(css)?;
        // Use root_element().select() which traverses in document order,
        // unlike Html::select() which iterates by arena index.
        Ok(self
            .html
            .root_element()
            .select(&sel)
            .map(|el| el.id())
            .collect())
    }

    /// Select the first element matching a CSS selector.
    pub fn select_one(&self, css: &str) -> Result<Option<NodeId>, DomError> {
        let sel = parse_selector(css)?;
        Ok(self
            .html
            .root_element()
            .select(&sel)
            .next()
            .map(|el| el.id()))
    }

    /// Select all elements matching a CSS selector within a subtree.
    pub fn select_within(&self, node: NodeId, css: &str) -> Result<Vec<NodeId>, DomError> {
        let node_ref = self.get_node(node)?;
        let el_ref =
            scraper::ElementRef::wrap(node_ref).ok_or(DomError::NotAnElement)?;
        let sel = parse_selector(css)?;
        Ok(el_ref.select(&sel).map(|el| el.id()).collect())
    }

    /// Select the first element matching a CSS selector within a subtree.
    pub fn select_one_within(
        &self,
        node: NodeId,
        css: &str,
    ) -> Result<Option<NodeId>, DomError> {
        let node_ref = self.get_node(node)?;
        let el_ref =
            scraper::ElementRef::wrap(node_ref).ok_or(DomError::NotAnElement)?;
        let sel = parse_selector(css)?;
        Ok(el_ref.select(&sel).next().map(|el| el.id()))
    }
}

// ─── Reading ─────────────────────────────────────────────────────────────────

impl DomTree {
    /// Collect all text content of a node and its descendants.
    pub fn text(&self, node: NodeId) -> Result<String, DomError> {
        let node_ref = self.get_node(node)?;
        Ok(collect_text(node_ref))
    }

    /// Get the inner HTML of an element (content between its tags).
    pub fn inner_html(&self, node: NodeId) -> Result<String, DomError> {
        let node_ref = self.get_node(node)?;
        match scraper::ElementRef::wrap(node_ref) {
            Some(el) => Ok(el.inner_html()),
            None => Ok(collect_text(node_ref)),
        }
    }

    /// Get the outer HTML of an element (including its own tag).
    pub fn outer_html(&self, node: NodeId) -> Result<String, DomError> {
        let node_ref = self.get_node(node)?;
        match scraper::ElementRef::wrap(node_ref) {
            Some(el) => Ok(el.html()),
            None => Ok(collect_text(node_ref)),
        }
    }

    /// Get the tag name of an element (lowercase).
    pub fn tag_name(&self, node: NodeId) -> Result<Option<String>, DomError> {
        let node_ref = self.get_node(node)?;
        Ok(node_ref
            .value()
            .as_element()
            .map(|e| e.name().to_string()))
    }

    /// Get the value of an attribute.
    pub fn get_attribute(&self, node: NodeId, name: &str) -> Result<Option<String>, DomError> {
        let node_ref = self.get_node(node)?;
        let el = node_ref.value().as_element().ok_or(DomError::NotAnElement)?;
        Ok(el.attr(name).map(String::from))
    }

    /// Check if an element has a given attribute.
    pub fn has_attribute(&self, node: NodeId, name: &str) -> Result<bool, DomError> {
        let node_ref = self.get_node(node)?;
        let el = node_ref.value().as_element().ok_or(DomError::NotAnElement)?;
        Ok(el.attr(name).is_some())
    }

    /// Get all attributes as `(name, value)` pairs.
    pub fn attributes(&self, node: NodeId) -> Result<Vec<(String, String)>, DomError> {
        let node_ref = self.get_node(node)?;
        let el = node_ref.value().as_element().ok_or(DomError::NotAnElement)?;
        Ok(el
            .attrs()
            .map(|(k, v)| (k.to_string(), v.to_string()))
            .collect())
    }

    /// Get the parent node.
    pub fn parent(&self, node: NodeId) -> Result<Option<NodeId>, DomError> {
        let node_ref = self.get_node(node)?;
        Ok(node_ref.parent().map(|p| p.id()))
    }

    /// Get the children of a node.
    pub fn children(&self, node: NodeId) -> Result<Vec<NodeId>, DomError> {
        let node_ref = self.get_node(node)?;
        Ok(node_ref.children().map(|c| c.id()).collect())
    }

    /// Get child elements only (skipping text/comment nodes).
    pub fn child_elements(&self, node: NodeId) -> Result<Vec<NodeId>, DomError> {
        let node_ref = self.get_node(node)?;
        Ok(node_ref
            .children()
            .filter(|c| c.value().is_element())
            .map(|c| c.id())
            .collect())
    }

    /// Get the first child.
    pub fn first_child(&self, node: NodeId) -> Result<Option<NodeId>, DomError> {
        let node_ref = self.get_node(node)?;
        Ok(node_ref.first_child().map(|c| c.id()))
    }

    /// Get the first child that is an element (skipping text/comment nodes).
    pub fn first_child_element(&self, node: NodeId) -> Result<Option<NodeId>, DomError> {
        let node_ref = self.get_node(node)?;
        Ok(node_ref
            .children()
            .find(|c| c.value().is_element())
            .map(|c| c.id()))
    }

    /// Get the last child.
    pub fn last_child(&self, node: NodeId) -> Result<Option<NodeId>, DomError> {
        let node_ref = self.get_node(node)?;
        Ok(node_ref.last_child().map(|c| c.id()))
    }

    /// Get the last child that is an element (skipping text/comment nodes).
    pub fn last_child_element(&self, node: NodeId) -> Result<Option<NodeId>, DomError> {
        let node_ref = self.get_node(node)?;
        Ok(node_ref
            .children()
            .filter(|c| c.value().is_element())
            .last()
            .map(|c| c.id()))
    }

    /// Get the next sibling.
    pub fn next_sibling(&self, node: NodeId) -> Result<Option<NodeId>, DomError> {
        let node_ref = self.get_node(node)?;
        Ok(node_ref.next_sibling().map(|s| s.id()))
    }

    /// Get the next sibling that is an element (skipping text/comment nodes).
    pub fn next_sibling_element(&self, node: NodeId) -> Result<Option<NodeId>, DomError> {
        let node_ref = self.get_node(node)?;
        let mut curr = node_ref.next_sibling();
        while let Some(sibling) = curr {
            if sibling.value().is_element() {
                return Ok(Some(sibling.id()));
            }
            curr = sibling.next_sibling();
        }
        Ok(None)
    }

    /// Get the previous sibling.
    pub fn prev_sibling(&self, node: NodeId) -> Result<Option<NodeId>, DomError> {
        let node_ref = self.get_node(node)?;
        Ok(node_ref.prev_sibling().map(|s| s.id()))
    }

    /// Get the previous sibling that is an element (skipping text/comment nodes).
    pub fn prev_sibling_element(&self, node: NodeId) -> Result<Option<NodeId>, DomError> {
        let node_ref = self.get_node(node)?;
        let mut curr = node_ref.prev_sibling();
        while let Some(sibling) = curr {
            if sibling.value().is_element() {
                return Ok(Some(sibling.id()));
            }
            curr = sibling.prev_sibling();
        }
        Ok(None)
    }
}

// ─── Mutation ────────────────────────────────────────────────────────────────

impl DomTree {
    /// Set an attribute on an element. Creates the attribute if it doesn't exist.
    pub fn set_attribute(
        &mut self,
        node: NodeId,
        name: &str,
        value: &str,
    ) -> Result<(), DomError> {
        let mut node_mut = self
            .html
            .tree
            .get_mut(node)
            .ok_or(DomError::NodeNotFound(node))?;

        let Node::Element(ref mut el) = *node_mut.value() else {
            return Err(DomError::NotAnElement);
        };

        let qual = QualName::new(None, ns!(), LocalName::from(name));
        let tendril_value: scraper::StrTendril = value.into();

        // Update existing or insert new
        if let Some(existing) = el.attrs.iter_mut().find(|(k, _)| k.local.as_ref() == name) {
            existing.1 = tendril_value;
        } else {
            el.attrs.push((qual, tendril_value));
        }
        Ok(())
    }

    /// Remove an attribute from an element.
    pub fn remove_attribute(&mut self, node: NodeId, name: &str) -> Result<(), DomError> {
        let mut node_mut = self
            .html
            .tree
            .get_mut(node)
            .ok_or(DomError::NodeNotFound(node))?;

        let Node::Element(ref mut el) = *node_mut.value() else {
            return Err(DomError::NotAnElement);
        };

        el.attrs.retain(|(k, _)| k.local.as_ref() != name);
        Ok(())
    }

    /// Set the text content of a node, replacing all children.
    pub fn set_text(&mut self, node: NodeId, text: &str) -> Result<(), DomError> {
        self.remove_children(node)?;
        let text_id = self.create_text_node(text);
        self.append_child(node, text_id)?;
        Ok(())
    }

    /// Set the inner HTML of an element, replacing all children.
    pub fn set_inner_html(&mut self, node: NodeId, html: &str) -> Result<(), DomError> {
        self.remove_children(node)?;

        // Parse the fragment and transplant its children
        let fragment = Html::parse_fragment(html);
        let frag_root = fragment.tree.root();
        self.transplant_children(node, frag_root)?;
        Ok(())
    }

    /// Create a new element node (orphan — not yet attached to the tree).
    pub fn create_element(&mut self, tag: &str) -> NodeId {
        let qual_name = QualName::new(None, ns!(html), LocalName::from(tag));
        let element = scraper::node::Element::new(qual_name, vec![]);
        let node = Node::Element(element);
        self.html.tree.orphan(node).id()
    }

    /// Create a new text node (orphan — not yet attached to the tree).
    pub fn create_text_node(&mut self, text: &str) -> NodeId {
        let node = Node::Text(scraper::node::Text {
            text: text.into(),
        });
        self.html.tree.orphan(node).id()
    }

    /// Append a child node to a parent.
    pub fn append_child(&mut self, parent: NodeId, child: NodeId) -> Result<(), DomError> {
        self.check_node_exists(parent)?;
        self.check_node_exists(child)?;
        let mut parent_mut = self.html.tree.get_mut(parent).unwrap();
        parent_mut.append_id(child);
        Ok(())
    }

    /// Prepend a child node to a parent.
    pub fn prepend_child(&mut self, parent: NodeId, child: NodeId) -> Result<(), DomError> {
        self.check_node_exists(parent)?;
        self.check_node_exists(child)?;
        let mut parent_mut = self.html.tree.get_mut(parent).unwrap();
        parent_mut.prepend_id(child);
        Ok(())
    }

    /// Insert a node before a reference sibling.
    pub fn insert_before(&mut self, new_node: NodeId, ref_node: NodeId) -> Result<(), DomError> {
        self.check_node_exists(new_node)?;
        self.check_node_exists(ref_node)?;
        let mut ref_mut = self.html.tree.get_mut(ref_node).unwrap();
        ref_mut.insert_id_before(new_node);
        Ok(())
    }

    /// Insert a node after a reference sibling.
    pub fn insert_after(&mut self, new_node: NodeId, ref_node: NodeId) -> Result<(), DomError> {
        self.check_node_exists(new_node)?;
        self.check_node_exists(ref_node)?;
        let mut ref_mut = self.html.tree.get_mut(ref_node).unwrap();
        ref_mut.insert_id_after(new_node);
        Ok(())
    }

    /// Remove a node from the tree (detaches it and its subtree).
    pub fn remove(&mut self, node: NodeId) -> Result<(), DomError> {
        let mut node_mut = self
            .html
            .tree
            .get_mut(node)
            .ok_or(DomError::NodeNotFound(node))?;
        node_mut.detach();
        Ok(())
    }

    /// Remove all children of a node.
    pub fn remove_children(&mut self, node: NodeId) -> Result<(), DomError> {
        // Collect child IDs first to avoid borrow issues
        let child_ids: Vec<NodeId> = {
            let node_ref = self.get_node(node)?;
            node_ref.children().map(|c| c.id()).collect()
        };
        for child_id in child_ids {
            let mut child_mut = self.html.tree.get_mut(child_id).unwrap();
            child_mut.detach();
        }
        Ok(())
    }
}

// ─── Serialization ───────────────────────────────────────────────────────────

impl DomTree {
    /// Serialize the entire document to an HTML string.
    pub fn serialize(&self) -> String {
        self.html.html()
    }
}

// ─── Internal helpers ────────────────────────────────────────────────────────

impl DomTree {
    fn get_node(&self, id: NodeId) -> Result<NodeRef<'_, Node>, DomError> {
        self.html
            .tree
            .get(id)
            .ok_or(DomError::NodeNotFound(id))
    }

    fn check_node_exists(&self, id: NodeId) -> Result<(), DomError> {
        self.html
            .tree
            .get(id)
            .ok_or(DomError::NodeNotFound(id))?;
        Ok(())
    }

    /// Transplant children from an external tree's root into a node in this tree.
    fn transplant_children(
        &mut self,
        target: NodeId,
        source_root: NodeRef<'_, Node>,
    ) -> Result<(), DomError> {
        // We need to recursively clone nodes from the source tree into our tree
        for child in source_root.children() {
            let new_id = self.clone_node_recursive(&child);
            self.append_child(target, new_id)?;
        }
        Ok(())
    }

    /// Recursively clone a node (and its subtree) from an external tree into this tree.
    fn clone_node_recursive(&mut self, source: &NodeRef<'_, Node>) -> NodeId {
        let new_id = self.html.tree.orphan(source.value().clone()).id();
        for child in source.children() {
            let child_id = self.clone_node_recursive(&child);
            let mut parent = self.html.tree.get_mut(new_id).unwrap();
            parent.append_id(child_id);
        }
        new_id
    }
}

fn collect_text(node: NodeRef<'_, Node>) -> String {
    let mut text = String::new();
    for descendant in node.descendants() {
        if let Node::Text(t) = descendant.value() {
            text.push_str(&t.text);
        }
    }
    text
}

fn parse_selector(css: &str) -> Result<Selector, DomError> {
    Selector::parse(css).map_err(|e| DomError::InvalidSelector {
        selector: css.to_string(),
        reason: format!("{e}"),
    })
}
