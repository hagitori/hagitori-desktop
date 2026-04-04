use hagitori_dom::DomTree;

#[test]
fn set_attribute() {
    let html = r#"<div id="test">Hello</div>"#;
    let mut tree = DomTree::parse(html).unwrap();
    let div = tree.select_one("div").unwrap().unwrap();

    tree.set_attribute(div, "class", "active").unwrap();
    assert_eq!(
        tree.get_attribute(div, "class").unwrap().as_deref(),
        Some("active")
    );

    // Update existing attribute
    tree.set_attribute(div, "class", "done").unwrap();
    assert_eq!(
        tree.get_attribute(div, "class").unwrap().as_deref(),
        Some("done")
    );

    let serialized = tree.serialize();
    assert!(serialized.contains(r#"class="done""#));
}

#[test]
fn remove_attribute() {
    let html = r#"<a href="/link" target="_blank">Go</a>"#;
    let mut tree = DomTree::parse(html).unwrap();
    let a = tree.select_one("a").unwrap().unwrap();

    tree.remove_attribute(a, "target").unwrap();
    assert!(!tree.has_attribute(a, "target").unwrap());
    assert!(tree.has_attribute(a, "href").unwrap());
}

#[test]
fn set_text() {
    let html = "<p>Old text</p>";
    let mut tree = DomTree::parse(html).unwrap();
    let p = tree.select_one("p").unwrap().unwrap();

    tree.set_text(p, "New text").unwrap();
    assert_eq!(tree.text(p).unwrap(), "New text");
}

#[test]
fn set_inner_html() {
    let html = "<div>Old</div>";
    let mut tree = DomTree::parse(html).unwrap();
    let div = tree.select_one("div").unwrap().unwrap();

    tree.set_inner_html(div, "<span>New</span><b>Content</b>")
        .unwrap();

    let inner = tree.inner_html(div).unwrap();
    assert!(inner.contains("<span>New</span>"));
    assert!(inner.contains("<b>Content</b>"));
}

#[test]
fn create_and_append_element() {
    let html = "<ul></ul>";
    let mut tree = DomTree::parse(html).unwrap();
    let ul = tree.select_one("ul").unwrap().unwrap();

    let li = tree.create_element("li");
    tree.append_child(ul, li).unwrap();
    tree.set_text(li, "Item 1").unwrap();

    let children = tree.child_elements(ul).unwrap();
    assert_eq!(children.len(), 1);
    assert_eq!(tree.text(children[0]).unwrap(), "Item 1");
}

#[test]
fn create_and_prepend_element() {
    let html = "<ul><li>B</li></ul>";
    let mut tree = DomTree::parse(html).unwrap();
    let ul = tree.select_one("ul").unwrap().unwrap();

    let li = tree.create_element("li");
    tree.prepend_child(ul, li).unwrap();
    tree.set_text(li, "A").unwrap();

    let children = tree.child_elements(ul).unwrap();
    assert_eq!(children.len(), 2);
    assert_eq!(tree.text(children[0]).unwrap(), "A");
    assert_eq!(tree.text(children[1]).unwrap(), "B");
}

#[test]
fn insert_before() {
    let html = "<ul><li>A</li><li>C</li></ul>";
    let mut tree = DomTree::parse(html).unwrap();
    let lis = tree.select("li").unwrap();
    let li_c = lis[1];

    let li_b = tree.create_element("li");
    tree.set_text(li_b, "B").unwrap();
    tree.insert_before(li_b, li_c).unwrap();

    let all_lis = tree.select("li").unwrap();
    assert_eq!(all_lis.len(), 3);
    assert_eq!(tree.text(all_lis[0]).unwrap(), "A");
    assert_eq!(tree.text(all_lis[1]).unwrap(), "B");
    assert_eq!(tree.text(all_lis[2]).unwrap(), "C");
}

#[test]
fn insert_after() {
    let html = "<ul><li>A</li><li>C</li></ul>";
    let mut tree = DomTree::parse(html).unwrap();
    let lis = tree.select("li").unwrap();
    let li_a = lis[0];

    let li_b = tree.create_element("li");
    tree.set_text(li_b, "B").unwrap();
    tree.insert_after(li_b, li_a).unwrap();

    let all_lis = tree.select("li").unwrap();
    assert_eq!(all_lis.len(), 3);
    assert_eq!(tree.text(all_lis[1]).unwrap(), "B");
}

#[test]
fn remove_element() {
    let html = "<ul><li>A</li><li>B</li><li>C</li></ul>";
    let mut tree = DomTree::parse(html).unwrap();
    let lis = tree.select("li").unwrap();
    let li_b = lis[1];

    tree.remove(li_b).unwrap();

    let remaining = tree.select("li").unwrap();
    assert_eq!(remaining.len(), 2);
    assert_eq!(tree.text(remaining[0]).unwrap(), "A");
    assert_eq!(tree.text(remaining[1]).unwrap(), "C");
}

#[test]
fn remove_children() {
    let html = "<div><span>A</span><span>B</span></div>";
    let mut tree = DomTree::parse(html).unwrap();
    let div = tree.select_one("div").unwrap().unwrap();

    tree.remove_children(div).unwrap();
    let children = tree.child_elements(div).unwrap();
    assert!(children.is_empty());
    assert_eq!(tree.text(div).unwrap(), "");
}

#[test]
fn create_text_node() {
    let html = "<p></p>";
    let mut tree = DomTree::parse(html).unwrap();
    let p = tree.select_one("p").unwrap().unwrap();

    let text_node = tree.create_text_node("Hello");
    tree.append_child(p, text_node).unwrap();
    assert_eq!(tree.text(p).unwrap(), "Hello");
}

#[test]
fn serialize_roundtrip() {
    let html = "<div><p>Hello <b>World</b></p></div>";
    let mut tree = DomTree::parse(html).unwrap();
    let b = tree.select_one("b").unwrap().unwrap();

    tree.set_text(b, "Rust").unwrap();

    let serialized = tree.serialize();
    assert!(serialized.contains("Hello"));
    assert!(serialized.contains("<b>Rust</b>"));
    assert!(!serialized.contains("World"));
}

#[test]
fn complex_manipulation() {
    let html = r#"
        <div class="container">
            <h1>Title</h1>
            <ul>
                <li class="item">Item 1</li>
                <li class="item">Item 2</li>
                <li class="item">Item 3</li>
            </ul>
        </div>
    "#;
    let mut tree = DomTree::parse(html).unwrap();

    // Add a new item
    let ul = tree.select_one("ul").unwrap().unwrap();
    let li = tree.create_element("li");
    tree.set_attribute(li, "class", "item new").unwrap();
    tree.set_text(li, "Item 4").unwrap();
    tree.append_child(ul, li).unwrap();

    // Remove second item
    let items = tree.select("li.item").unwrap();
    assert_eq!(items.len(), 4);
    tree.remove(items[1]).unwrap();

    // Modify title
    let h1 = tree.select_one("h1").unwrap().unwrap();
    tree.set_text(h1, "Updated Title").unwrap();

    // Verify final state
    let final_items = tree.select("li").unwrap();
    assert_eq!(final_items.len(), 3);
    assert_eq!(tree.text(final_items[0]).unwrap(), "Item 1");
    assert_eq!(tree.text(final_items[1]).unwrap(), "Item 3");
    assert_eq!(tree.text(final_items[2]).unwrap(), "Item 4");

    let title = tree.select_one("h1").unwrap().unwrap();
    assert_eq!(tree.text(title).unwrap(), "Updated Title");

    let serialized = tree.serialize();
    assert!(serialized.contains("Updated Title"));
    assert!(serialized.contains("Item 4"));
    assert!(!serialized.contains("Item 2"));
}
