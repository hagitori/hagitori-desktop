use hagitori_dom::DomTree;

#[test]
fn parse_and_select() {
    let html = r#"<html><body><div class="a">Hello</div><div class="b">World</div></body></html>"#;
    let tree = DomTree::parse(html).unwrap();
    let ids = tree.select("div").unwrap();
    assert_eq!(ids.len(), 2);
}

#[test]
fn select_one() {
    let html = r#"<html><body><p id="first">A</p><p>B</p></body></html>"#;
    let tree = DomTree::parse(html).unwrap();
    let id = tree.select_one("p").unwrap().unwrap();
    let text = tree.text(id).unwrap();
    assert_eq!(text, "A");
}

#[test]
fn select_one_not_found() {
    let html = "<html><body></body></html>";
    let tree = DomTree::parse(html).unwrap();
    assert!(tree.select_one("span").unwrap().is_none());
}

#[test]
fn select_within() {
    let html = r#"<div id="outer"><span>A</span><div id="inner"><span>B</span></div></div>"#;
    let tree = DomTree::parse(html).unwrap();
    let inner = tree.select_one("#inner").unwrap().unwrap();
    let spans = tree.select_within(inner, "span").unwrap();
    assert_eq!(spans.len(), 1);
    assert_eq!(tree.text(spans[0]).unwrap(), "B");
}

#[test]
fn text_extraction() {
    let html = "<p>Hello <b>World</b></p>";
    let tree = DomTree::parse(html).unwrap();
    let p = tree.select_one("p").unwrap().unwrap();
    assert_eq!(tree.text(p).unwrap(), "Hello World");
}

#[test]
fn inner_and_outer_html() {
    let html = r#"<div><span class="x">Hi</span></div>"#;
    let tree = DomTree::parse(html).unwrap();
    let div = tree.select_one("div").unwrap().unwrap();
    assert!(tree.inner_html(div).unwrap().contains("<span"));
    assert!(tree.outer_html(div).unwrap().starts_with("<div>"));
}

#[test]
fn attributes() {
    let html = r#"<a href="https://example.com" class="link">Click</a>"#;
    let tree = DomTree::parse(html).unwrap();
    let a = tree.select_one("a").unwrap().unwrap();

    assert_eq!(tree.get_attribute(a, "href").unwrap().as_deref(), Some("https://example.com"));
    assert_eq!(tree.get_attribute(a, "class").unwrap().as_deref(), Some("link"));
    assert!(tree.has_attribute(a, "href").unwrap());
    assert!(!tree.has_attribute(a, "target").unwrap());
    assert_eq!(tree.get_attribute(a, "missing").unwrap(), None);

    let attrs = tree.attributes(a).unwrap();
    assert!(attrs.len() >= 2);
}

#[test]
fn tag_name() {
    let html = "<div><span>X</span></div>";
    let tree = DomTree::parse(html).unwrap();
    let span = tree.select_one("span").unwrap().unwrap();
    assert_eq!(tree.tag_name(span).unwrap().as_deref(), Some("span"));
}

#[test]
fn traversal() {
    let html = "<ul><li>A</li><li>B</li><li>C</li></ul>";
    let tree = DomTree::parse(html).unwrap();
    let ul = tree.select_one("ul").unwrap().unwrap();

    let children = tree.child_elements(ul).unwrap();
    assert_eq!(children.len(), 3);

    let first = tree.first_child(ul).unwrap().unwrap();
    assert_eq!(tree.text(first).unwrap(), "A");

    let last = tree.last_child(ul).unwrap().unwrap();
    assert_eq!(tree.text(last).unwrap(), "C");

    let second = tree.next_sibling(first).unwrap().unwrap();
    assert_eq!(tree.text(second).unwrap(), "B");

    let back = tree.prev_sibling(second).unwrap().unwrap();
    assert_eq!(tree.text(back).unwrap(), "A");

    let parent = tree.parent(first).unwrap().unwrap();
    assert_eq!(tree.tag_name(parent).unwrap().as_deref(), Some("ul"));
}
