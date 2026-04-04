//! QuickJS DOM API — mutable DOM tree backed by `hagitori-dom`.
//!
//! Replaces the old read-only `html.rs` API. Exposes `parseHtml()` global,
//! `Document` class, and `Element` class with full read + mutation support.

use std::cell::RefCell;
use std::rc::Rc;

use hagitori_dom::{DomError, DomTree, NodeId};
use rquickjs::class::Trace;
use rquickjs::prelude::This;
use rquickjs::{Array, Class, Ctx, Function, Value};

type SharedTree = Rc<RefCell<DomTree>>;

#[expect(clippy::needless_pass_by_value, reason = "used as map_err callback")]
fn dom_err(e: DomError) -> rquickjs::Error {
    rquickjs::Error::new_from_js_message("dom", "DomError", &e.to_string())
}

// ─── JsDomDocument ───────────────────────────────────────────────────────────

#[derive(Trace, rquickjs::JsLifetime)]
#[rquickjs::class(rename = "Document")]
pub struct JsDomDocument {
    #[qjs(skip_trace)]
    tree: SharedTree,
}

#[rquickjs::methods]
#[allow(clippy::needless_pass_by_value)]
impl JsDomDocument {
    /// select(css) -> Element[]
    pub fn select<'js>(&self, ctx: Ctx<'js>, css: String) -> rquickjs::Result<Array<'js>> {
        let tree = self.tree.borrow();
        let ids = tree.select(&css).map_err(dom_err)?;
        node_ids_to_array(&ctx, &self.tree, &ids)
    }

    /// selectOne(css) -> Element | null
    #[qjs(rename = "selectOne")]
    pub fn select_one<'js>(&self, ctx: Ctx<'js>, css: String) -> rquickjs::Result<Value<'js>> {
        let tree = self.tree.borrow();
        match tree.select_one(&css).map_err(dom_err)? {
            Some(id) => {
                drop(tree);
                let el = JsDomElement::new(Rc::clone(&self.tree), id);
                Ok(Class::instance(ctx, el)?.into_value())
            }
            None => Ok(Value::new_null(ctx)),
        }
    }

    /// text() -> string
    pub fn text(&self) -> rquickjs::Result<String> {
        let tree = self.tree.borrow();
        tree.text(tree.root_id()).map_err(dom_err)
    }

    /// html() -> string (serialized document)
    pub fn html(&self) -> String {
        self.tree.borrow().serialize()
    }

    /// serialize() -> string
    pub fn serialize(&self) -> String {
        self.tree.borrow().serialize()
    }

    /// createElement(tag) -> Element
    #[qjs(rename = "createElement")]
    pub fn create_element<'js>(&self, ctx: Ctx<'js>, tag: String) -> rquickjs::Result<Class<'js, JsDomElement>> {
        let id = self.tree.borrow_mut().create_element(&tag);
        let el = JsDomElement::new(Rc::clone(&self.tree), id);
        Class::instance(ctx, el)
    }

    /// createTextNode(text) -> Element
    #[qjs(rename = "createTextNode")]
    pub fn create_text_node<'js>(&self, ctx: Ctx<'js>, text: String) -> rquickjs::Result<Class<'js, JsDomElement>> {
        let id = self.tree.borrow_mut().create_text_node(&text);
        let el = JsDomElement::new(Rc::clone(&self.tree), id);
        Class::instance(ctx, el)
    }
}

// ─── JsDomElement ────────────────────────────────────────────────────────────

#[derive(Trace, rquickjs::JsLifetime)]
#[rquickjs::class(rename = "Element")]
pub struct JsDomElement {
    #[qjs(skip_trace)]
    tree: SharedTree,
    #[qjs(skip_trace)]
    node_id: NodeId,
}

impl JsDomElement {
    fn new(tree: SharedTree, node_id: NodeId) -> Self {
        Self { tree, node_id }
    }
}

#[rquickjs::methods]
#[allow(clippy::needless_pass_by_value)]
impl JsDomElement {
    // ── Read ──

    /// text() -> string
    pub fn text(&self) -> rquickjs::Result<String> {
        self.tree.borrow().text(self.node_id).map_err(dom_err)
    }

    /// html() -> string (innerHTML)
    pub fn html(&self) -> rquickjs::Result<String> {
        self.tree.borrow().inner_html(self.node_id).map_err(dom_err)
    }

    /// outerHtml() -> string
    #[qjs(rename = "outerHtml")]
    pub fn outer_html(&self) -> rquickjs::Result<String> {
        self.tree.borrow().outer_html(self.node_id).map_err(dom_err)
    }

    /// attr(name) -> string | null
    pub fn attr<'js>(&self, ctx: Ctx<'js>, name: String) -> rquickjs::Result<Value<'js>> {
        match self.tree.borrow().get_attribute(self.node_id, &name).map_err(dom_err)? {
            Some(val) => Ok(rquickjs::String::from_str(ctx, &val)?.into_value()),
            None => Ok(Value::new_null(ctx)),
        }
    }

    /// hasAttribute(name) -> boolean
    #[qjs(rename = "hasAttribute")]
    pub fn has_attribute(&self, name: String) -> rquickjs::Result<bool> {
        self.tree
            .borrow()
            .has_attribute(self.node_id, &name)
            .map_err(dom_err)
    }

    /// attributes() -> { [name]: value }
    pub fn attributes<'js>(&self, ctx: Ctx<'js>) -> rquickjs::Result<rquickjs::Object<'js>> {
        let tree = self.tree.borrow();
        let attrs = tree.attributes(self.node_id).map_err(dom_err)?;
        let obj = rquickjs::Object::new(ctx)?;
        for (k, v) in attrs {
            obj.set(k, v)?;
        }
        Ok(obj)
    }

    /// tagName -> string | null
    #[qjs(get, rename = "tagName")]
    pub fn tag_name(&self) -> rquickjs::Result<Option<String>> {
        self.tree
            .borrow()
            .tag_name(self.node_id)
            .map_err(dom_err)
    }

    // ── Selection ──

    /// select(css) -> Element[]
    pub fn select<'js>(&self, ctx: Ctx<'js>, css: String) -> rquickjs::Result<Array<'js>> {
        let tree = self.tree.borrow();
        let ids = tree.select_within(self.node_id, &css).map_err(dom_err)?;
        drop(tree);
        node_ids_to_array(&ctx, &self.tree, &ids)
    }

    /// selectOne(css) -> Element | null
    #[qjs(rename = "selectOne")]
    pub fn select_one<'js>(&self, ctx: Ctx<'js>, css: String) -> rquickjs::Result<Value<'js>> {
        let tree = self.tree.borrow();
        match tree.select_one_within(self.node_id, &css).map_err(dom_err)? {
            Some(id) => {
                drop(tree);
                let el = JsDomElement::new(Rc::clone(&self.tree), id);
                Ok(Class::instance(ctx, el)?.into_value())
            }
            None => Ok(Value::new_null(ctx)),
        }
    }

    // ── Mutation: attributes ──

    /// setAttribute(name, value)
    #[qjs(rename = "setAttribute")]
    pub fn set_attribute(&self, name: String, value: String) -> rquickjs::Result<()> {
        self.tree
            .borrow_mut()
            .set_attribute(self.node_id, &name, &value)
            .map_err(dom_err)
    }

    /// removeAttribute(name)
    #[qjs(rename = "removeAttribute")]
    pub fn remove_attribute(&self, name: String) -> rquickjs::Result<()> {
        self.tree
            .borrow_mut()
            .remove_attribute(self.node_id, &name)
            .map_err(dom_err)
    }

    // ── Mutation: content ──

    /// setText(text)
    #[qjs(rename = "setText")]
    pub fn set_text(&self, text: String) -> rquickjs::Result<()> {
        self.tree
            .borrow_mut()
            .set_text(self.node_id, &text)
            .map_err(dom_err)
    }

    /// setHtml(html) — replaces innerHTML
    #[qjs(rename = "setHtml")]
    pub fn set_html(&self, html: String) -> rquickjs::Result<()> {
        self.tree
            .borrow_mut()
            .set_inner_html(self.node_id, &html)
            .map_err(dom_err)
    }

    // ── Mutation: tree structure ──

    /// appendChild(child: Element)
    #[qjs(rename = "appendChild")]
    pub fn append_child(&self, child: This<Class<'_, JsDomElement>>) -> rquickjs::Result<()> {
        let child_id = child.0.borrow().node_id;
        self.tree
            .borrow_mut()
            .append_child(self.node_id, child_id)
            .map_err(dom_err)
    }

    /// prependChild(child: Element)
    #[qjs(rename = "prependChild")]
    pub fn prepend_child(&self, child: This<Class<'_, JsDomElement>>) -> rquickjs::Result<()> {
        let child_id = child.0.borrow().node_id;
        self.tree
            .borrow_mut()
            .prepend_child(self.node_id, child_id)
            .map_err(dom_err)
    }

    /// insertBefore(newChild: Element, refChild: Element)
    #[qjs(rename = "insertBefore")]
    pub fn insert_before(
        &self,
        new_child: Class<'_, JsDomElement>,
        ref_child: Class<'_, JsDomElement>,
    ) -> rquickjs::Result<()> {
        let new_id = new_child.borrow().node_id;
        let ref_id = ref_child.borrow().node_id;
        self.tree
            .borrow_mut()
            .insert_before(new_id, ref_id)
            .map_err(dom_err)
    }

    /// insertAfter(newChild: Element, refChild: Element)
    #[qjs(rename = "insertAfter")]
    pub fn insert_after(
        &self,
        new_child: Class<'_, JsDomElement>,
        ref_child: Class<'_, JsDomElement>,
    ) -> rquickjs::Result<()> {
        let new_id = new_child.borrow().node_id;
        let ref_id = ref_child.borrow().node_id;
        self.tree
            .borrow_mut()
            .insert_after(new_id, ref_id)
            .map_err(dom_err)
    }

    /// remove() — detach this element from the tree
    pub fn remove(&self) -> rquickjs::Result<()> {
        self.tree
            .borrow_mut()
            .remove(self.node_id)
            .map_err(dom_err)
    }

    /// removeChildren()
    #[qjs(rename = "removeChildren")]
    pub fn remove_children(&self) -> rquickjs::Result<()> {
        self.tree
            .borrow_mut()
            .remove_children(self.node_id)
            .map_err(dom_err)
    }

    // ── Traversal ──

    /// parent() -> Element | null
    pub fn parent<'js>(&self, ctx: Ctx<'js>) -> rquickjs::Result<Value<'js>> {
        match self.tree.borrow().parent(self.node_id).map_err(dom_err)? {
            Some(id) => {
                let el = JsDomElement::new(Rc::clone(&self.tree), id);
                Ok(Class::instance(ctx, el)?.into_value())
            }
            None => Ok(Value::new_null(ctx)),
        }
    }

    /// children() -> Element[]
    pub fn children<'js>(&self, ctx: Ctx<'js>) -> rquickjs::Result<Array<'js>> {
        let tree = self.tree.borrow();
        let ids = tree.child_elements(self.node_id).map_err(dom_err)?;
        drop(tree);
        node_ids_to_array(&ctx, &self.tree, &ids)
    }

    /// firstChild() -> Element | null
    #[qjs(rename = "firstChild")]
    pub fn first_child<'js>(&self, ctx: Ctx<'js>) -> rquickjs::Result<Value<'js>> {
        match self.tree.borrow().first_child_element(self.node_id).map_err(dom_err)? {
            Some(id) => {
                let el = JsDomElement::new(Rc::clone(&self.tree), id);
                Ok(Class::instance(ctx, el)?.into_value())
            }
            None => Ok(Value::new_null(ctx)),
        }
    }

    /// lastChild() -> Element | null
    #[qjs(rename = "lastChild")]
    pub fn last_child<'js>(&self, ctx: Ctx<'js>) -> rquickjs::Result<Value<'js>> {
        match self.tree.borrow().last_child_element(self.node_id).map_err(dom_err)? {
            Some(id) => {
                let el = JsDomElement::new(Rc::clone(&self.tree), id);
                Ok(Class::instance(ctx, el)?.into_value())
            }
            None => Ok(Value::new_null(ctx)),
        }
    }

    /// nextSibling() -> Element | null
    #[qjs(rename = "nextSibling")]
    pub fn next_sibling<'js>(&self, ctx: Ctx<'js>) -> rquickjs::Result<Value<'js>> {
        match self.tree.borrow().next_sibling_element(self.node_id).map_err(dom_err)? {
            Some(id) => {
                let el = JsDomElement::new(Rc::clone(&self.tree), id);
                Ok(Class::instance(ctx, el)?.into_value())
            }
            None => Ok(Value::new_null(ctx)),
        }
    }

    /// prevSibling() -> Element | null
    #[qjs(rename = "prevSibling")]
    pub fn prev_sibling<'js>(&self, ctx: Ctx<'js>) -> rquickjs::Result<Value<'js>> {
        match self.tree.borrow().prev_sibling_element(self.node_id).map_err(dom_err)? {
            Some(id) => {
                let el = JsDomElement::new(Rc::clone(&self.tree), id);
                Ok(Class::instance(ctx, el)?.into_value())
            }
            None => Ok(Value::new_null(ctx)),
        }
    }
}

// ─── Registration ────────────────────────────────────────────────────────────

pub fn register(ctx: &Ctx<'_>) -> rquickjs::Result<()> {
    let globals = ctx.globals();

    Class::<JsDomDocument>::define(&globals)?;
    Class::<JsDomElement>::define(&globals)?;

    // parseHtml(htmlString) -> Document
    globals.set(
        "parseHtml",
        Function::new(ctx.clone(), |body: String| -> rquickjs::Result<JsDomDocument> {
            let tree = DomTree::parse(&body).map_err(dom_err)?;
            Ok(JsDomDocument {
                tree: Rc::new(RefCell::new(tree)),
            })
        })?,
    )?;

    Ok(())
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

fn node_ids_to_array<'js>(
    ctx: &Ctx<'js>,
    tree: &SharedTree,
    ids: &[NodeId],
) -> rquickjs::Result<Array<'js>> {
    let arr = Array::new(ctx.clone())?;
    for (i, &id) in ids.iter().enumerate() {
        let el = JsDomElement::new(Rc::clone(tree), id);
        let instance = Class::instance(ctx.clone(), el)?;
        arr.set(i, instance)?;
    }
    Ok(arr)
}
