#![expect(clippy::needless_pass_by_value, reason = "rquickjs FromJs requires String, not &str")]

//! Extension JS API for browser automation.
//!
//! ## Exposed functions
//! - `browser.interceptRequests(url, patterns, options?)` -> `InterceptedRequest[]`
//! - `browser.interceptResponses(url, patterns, options?)` -> `InterceptedResponse[]`
//! - `browser.intercept(url, options)` -> `{ requests, responses }`
//! - `browser.getCookies(url)` -> `{ [name]: value }`
//! - `browser.bypassCloudflare(url, options?)` -> `CloudflareResult`
//! - `browser.navigate(url, options?)` -> `void`
//! - `browser.evaluate(jsCode)` -> `any`
//! - `browser.click(selector)` -> `void`
//! - `browser.mouseMove(target, options?)` -> `void`
//! - `browser.mouseDown(target?, options?)` -> `void`
//! - `browser.mouseUp(target?, options?)` -> `void`
//! - `browser.drag(from, to, options?)` -> `void`
//! - `browser.waitForSelector(selector, timeout?)` -> `boolean`
//! - `browser.waitForFunction(jsCode, timeout?)` -> `boolean`
//! - `browser.close()` -> `void`

use std::collections::HashMap;
use std::sync::Arc;

use rquickjs::class::Trace;
use rquickjs::prelude::{Async, Opt};
use rquickjs::{Class, Ctx, Function, Object, Value};

use crate::runtime::RuntimeData;

// ─── JS class: CloudflareResult ─────────────────────────────────────────────
// Returned by browser.bypassCloudflare(). Stores cookies + user-agent.

#[derive(Trace, rquickjs::JsLifetime)]
#[rquickjs::class(rename = "CloudflareResult")]
pub struct JsCloudflareResult {
    cookies_json: String,
    user_agent_val: String,
    has_clearance: bool,
}

#[rquickjs::methods]
impl JsCloudflareResult {
    /// result.cookies -> { [name]: value }
    #[qjs(get)]
    pub fn cookies<'js>(&self, ctx: Ctx<'js>) -> rquickjs::Result<Value<'js>> {
        let parsed: serde_json::Value = serde_json::from_str(&self.cookies_json)
            .map_err(|e| rquickjs::Error::new_from_js_message("CloudflareResult", "cookies", &format!("{e}")))?;
        crate::runtime::json_to_js_value(&ctx, &parsed)
            .map_err(|e| rquickjs::Error::new_from_js_message("CloudflareResult", "cookies", &e))
    }

    /// result.userAgent -> string
    #[qjs(get, rename = "userAgent")]
    pub fn user_agent(&self) -> String {
        self.user_agent_val.clone()
    }

    /// result.hasCfClearance -> bool
    #[qjs(get, rename = "hasCfClearance")]
    pub fn has_cf_clearance(&self) -> bool {
        self.has_clearance
    }

    /// result.cookieHeader -> "name=value; name2=value2"
    #[qjs(get, rename = "cookieHeader")]
    pub fn cookie_header(&self) -> String {
        let map: HashMap<String, String> = serde_json::from_str(&self.cookies_json).unwrap_or_default();
        map.iter()
            .map(|(k, v)| format!("{k}={v}"))
            .collect::<Vec<_>>()
            .join("; ")
    }
}

// ─── JS class: InterceptResult ──────────────────────────────────────────────
// Returned by browser.intercept(). Stores requests + responses as JSON.

#[derive(Trace, rquickjs::JsLifetime)]
#[rquickjs::class(rename = "InterceptResult")]
pub struct JsInterceptResult {
    requests_json: String,
    responses_json: String,
}

#[rquickjs::methods]
impl JsInterceptResult {
    /// result.requests -> InterceptedRequest[]
    #[qjs(get)]
    pub fn requests<'js>(&self, ctx: Ctx<'js>) -> rquickjs::Result<Value<'js>> {
        let parsed: serde_json::Value = serde_json::from_str(&self.requests_json)
            .map_err(|e| rquickjs::Error::new_from_js_message("InterceptResult", "requests", &format!("{e}")))?;
        crate::runtime::json_to_js_value(&ctx, &parsed)
            .map_err(|e| rquickjs::Error::new_from_js_message("InterceptResult", "requests", &e))
    }

    /// result.responses -> InterceptedResponse[]
    #[qjs(get)]
    pub fn responses<'js>(&self, ctx: Ctx<'js>) -> rquickjs::Result<Value<'js>> {
        let parsed: serde_json::Value = serde_json::from_str(&self.responses_json)
            .map_err(|e| rquickjs::Error::new_from_js_message("InterceptResult", "responses", &format!("{e}")))?;
        crate::runtime::json_to_js_value(&ctx, &parsed)
            .map_err(|e| rquickjs::Error::new_from_js_message("InterceptResult", "responses", &e))
    }
}

// ─── Helpers ───────────────────────────────────────────────────────────────

async fn get_browser(
    data: &RuntimeData,
    headless: bool,
) -> Result<Arc<hagitori_browser::BrowserManager>, rquickjs::Error> {
    {
        let guard = data.browser_manager.lock().await;
        if let Some(bm) = guard.as_ref() {
            if !bm.is_alive() {
                tracing::info!("browser process died, relaunching");
                drop(guard);
            } else if !headless && bm.is_headless() {
                tracing::info!("relaunching browser in headful mode");
                drop(guard);
            } else {
                return Ok(bm.clone());
            }
        }
    }

    let options = hagitori_browser::BrowserOptions {
        headless,
        window_width: if headless { 1920 } else { 1280 },
        window_height: if headless { 1080 } else { 800 },
        ..Default::default()
    };

    tracing::info!("launching browser on demand (headless={headless})");
    let new_browser = hagitori_browser::BrowserManager::launch_with_options(options)
        .await
        .map_err(|e| browser_err("launch", e))?;

    let bm = Arc::new(new_browser);
    let mut guard = data.browser_manager.lock().await;
    *guard = Some(bm.clone());
    Ok(bm)
}

fn browser_err(method: &'static str, e: impl std::fmt::Display) -> rquickjs::Error {
    rquickjs::Error::new_from_js_message("browser", method, &format!("{e}"))
}

/// extracts a string array from a JS value.
fn extract_string_array<'js>(val: &Value<'js>) -> rquickjs::Result<Vec<String>> {
    let mut result = Vec::new();
    if let Some(arr) = val.as_array() {
        for i in 0..arr.len() {
            let item: Value = arr.get(i)?;
            if let Some(s) = item.as_string() {
                result.push(s.to_string()?);
            }
        }
    }
    Ok(result)
}

fn value_as_u64(val: &Value<'_>) -> Option<u64> {
    val.as_int()
        .map(|n| n.max(0) as u64)
        .or_else(|| val.as_float().map(|n| n.max(0.0) as u64))
}

fn value_as_u32(val: &Value<'_>) -> Option<u32> {
    value_as_u64(val).and_then(|n| u32::try_from(n).ok())
}

fn value_as_f64(val: &Value<'_>) -> Option<f64> {
    val.as_int()
        .map(f64::from)
        .or_else(|| val.as_float())
}

fn parse_mouse_button_value(
    val: &Value<'_>,
) -> rquickjs::Result<Option<hagitori_browser::MouseButtonKind>> {
    let Some(raw) = val.as_string() else {
        return Ok(None);
    };

    let button = match raw.to_string()?.as_str() {
        "left" => Some(hagitori_browser::MouseButtonKind::Left),
        "middle" => Some(hagitori_browser::MouseButtonKind::Middle),
        "right" => Some(hagitori_browser::MouseButtonKind::Right),
        other => {
            return Err(rquickjs::Error::new_from_js_message(
                "browser",
                "mouse",
                &format!("unsupported mouse button '{other}'"),
            ));
        }
    };

    Ok(button)
}

fn parse_mouse_target<'js>(val: &Value<'js>) -> rquickjs::Result<hagitori_browser::MouseTarget> {
    if let Some(selector) = val.as_string() {
        return Ok(hagitori_browser::MouseTarget::Selector(selector.to_string()?));
    }

    let Some(obj) = val.as_object() else {
        return Err(rquickjs::Error::new_from_js_message(
            "browser",
            "mouse",
            "mouse target must be a CSS selector string or an object { x, y }",
        ));
    };

    let x = obj.get::<_, Value>("x").ok().as_ref().and_then(value_as_f64);
    let y = obj.get::<_, Value>("y").ok().as_ref().and_then(value_as_f64);

    match (x, y) {
        (Some(x), Some(y)) => Ok(hagitori_browser::MouseTarget::Position { x, y }),
        _ => Err(rquickjs::Error::new_from_js_message(
            "browser",
            "mouse",
            "mouse target object must contain numeric x and y",
        )),
    }
}

fn parse_mouse_button_opt(
    opts: &Opt<Object<'_>>,
) -> rquickjs::Result<Option<hagitori_browser::MouseButtonKind>> {
    opts.0
        .as_ref()
        .and_then(|o| o.get::<_, Value>("button").ok())
        .as_ref()
        .map(parse_mouse_button_value)
        .transpose()
        .map(|button| button.flatten())
}

fn parse_steps_opt(opts: &Opt<Object<'_>>) -> Option<u32> {
    opts.0
        .as_ref()
        .and_then(|o| o.get::<_, Value>("steps").ok())
        .as_ref()
        .and_then(value_as_u32)
        .map(|n| n.max(1))
}

fn parse_duration_opt(opts: &Opt<Object<'_>>) -> Option<u64> {
    opts.0
        .as_ref()
        .and_then(|o| {
            o.get::<_, Value>("durationMs")
                .ok()
                .or_else(|| o.get::<_, Value>("duration").ok())
        })
        .as_ref()
        .and_then(value_as_u64)
}

/// serializes `InterceptedRequest[]` to JSON.
fn serialize_requests(requests: &[hagitori_browser::InterceptedRequest]) -> String {
    let arr: Vec<serde_json::Value> = requests
        .iter()
        .map(|r| {
            serde_json::json!({
                "url": r.url,
                "method": r.method,
                "headers": r.headers,
                "postBody": r.post_body,
                "resourceType": r.resource_type,
            })
        })
        .collect();
    serde_json::to_string(&arr).unwrap_or_else(|_| "[]".to_string())
}

/// serializes `InterceptedResponse[]` to JSON, auto-decoding base64 bodies.
fn serialize_responses(responses: &[hagitori_browser::InterceptedResponse]) -> String {
    let arr: Vec<serde_json::Value> = responses
        .iter()
        .map(|r| {
            let body_val = if r.base64_encoded {
                use base64::Engine;
                match base64::engine::general_purpose::STANDARD.decode(&r.body) {
                    Ok(bytes) => {
                        let text = String::from_utf8_lossy(&bytes).to_string();
                        serde_json::from_str::<serde_json::Value>(&text)
                            .unwrap_or(serde_json::Value::String(text))
                    }
                    Err(_) => serde_json::Value::String(r.body.clone()),
                }
            } else {
                serde_json::from_str::<serde_json::Value>(&r.body)
                    .unwrap_or(serde_json::Value::String(r.body.clone()))
            };
            serde_json::json!({
                "url": r.url,
                "status": r.status,
                "body": body_val,
                "headers": r.headers,
            })
        })
        .collect();
    serde_json::to_string(&arr).unwrap_or_else(|_| "[]".to_string())
}

// ─── browser.* API registration ─────────────────────────────────────────────

pub fn register<'js>(ctx: &Ctx<'js>, data: Arc<RuntimeData>) -> rquickjs::Result<()> {
    let globals = ctx.globals();

    Class::<JsCloudflareResult>::define(&globals)?;
    Class::<JsInterceptResult>::define(&globals)?;

    let browser_obj = Object::new(ctx.clone())?;

    // browser.interceptRequests(url, patterns, options?) -> Promise<Value>
    // Returns array of intercepted requests matching the patterns.
    //
    // options: { waitTime?: number (default 30), headless?: boolean (default false) }
    let data_ir = data.clone();
    browser_obj.set(
        "interceptRequests",
        Function::new(
            ctx.clone(),
            Async(move |url: String, patterns_val: Value<'_>, opts: Opt<Object<'_>>| {
                let data = data_ir.clone();
                let patterns = extract_string_array(&patterns_val);
                let wait_time = opts.0.as_ref()
                    .and_then(|o| o.get::<_, Value>("waitTime").ok())
                    .and_then(|v| v.as_int().or_else(|| v.as_float().map(|f| f as i32)))
                    .map(|n| n.max(1) as u64)
                    .unwrap_or(30);
                let headless = opts.0.as_ref()
                    .and_then(|o| o.get::<_, Value>("headless").ok())
                    .and_then(|v| v.as_bool())
                    .unwrap_or(false);

                async move {
                    let patterns = patterns?;

                    let browser = get_browser(&data, headless).await?;
                    let pattern_refs: Vec<&str> = patterns.iter().map(|s| s.as_str()).collect();

                    let requests = hagitori_browser::intercept_requests(
                        &browser, &url, &pattern_refs, wait_time,
                    )
                    .await
                    .map_err(|e| browser_err("interceptRequests", e))?;

                    let json = serialize_requests(&requests);

                    // return raw JSON string   extension parses with JSON.parse()
                    Ok::<_, rquickjs::Error>(json)
                }
            }),
        )?,
    )?;

    // browser.interceptResponses(url, patterns, options?) -> Promise<Value>
    // Returns array of intercepted responses matching the patterns.
    //
    // options: { waitTime?: number (default 30), headless?: boolean (default false) }
    let data_iresp = data.clone();
    browser_obj.set(
        "interceptResponses",
        Function::new(
            ctx.clone(),
            Async(move |url: String, patterns_val: Value<'_>, opts: Opt<Object<'_>>| {
                let data = data_iresp.clone();
                let patterns = extract_string_array(&patterns_val);
                let wait_time = opts.0.as_ref()
                    .and_then(|o| o.get::<_, Value>("waitTime").ok())
                    .and_then(|v| v.as_int().or_else(|| v.as_float().map(|f| f as i32)))
                    .map(|n| n.max(1) as u64)
                    .unwrap_or(30);
                let headless = opts.0.as_ref()
                    .and_then(|o| o.get::<_, Value>("headless").ok())
                    .and_then(|v| v.as_bool())
                    .unwrap_or(false);

                async move {
                    let patterns = patterns?;

                    let browser = get_browser(&data, headless).await?;
                    let pattern_refs: Vec<&str> = patterns.iter().map(|s| s.as_str()).collect();

                    let responses = hagitori_browser::intercept_responses(
                        &browser, &url, &pattern_refs, wait_time,
                    )
                    .await
                    .map_err(|e| browser_err("interceptResponses", e))?;

                    let json = serialize_responses(&responses);
                    Ok::<_, rquickjs::Error>(json)
                }
            }),
        )?,
    )?;

    // browser.intercept(url, options) -> Promise<InterceptResult>
    // Intercepts both requests and responses simultaneously.
    //
    // options: {
    //   requests?: string[],   // URL patterns for requests
    //   responses?: string[],  // URL patterns for responses
    //   waitTime?: number,     // timeout in seconds (default 30)
    //   headless?: boolean,    // use headless mode (default false)
    // }
    let data_ia = data.clone();
    browser_obj.set(
        "intercept",
        Function::new(
            ctx.clone(),
            Async(move |url: String, opts: Opt<Object<'_>>| {
                let data = data_ia.clone();

                let parsed = opts.0.as_ref().map(|o| {
                    let req_val: Value = o.get("requests").unwrap_or_else(|_| Value::new_undefined(o.ctx().clone()));
                    let resp_val: Value = o.get("responses").unwrap_or_else(|_| Value::new_undefined(o.ctx().clone()));
                    let wt: Value = o.get("waitTime").unwrap_or_else(|_| Value::new_undefined(o.ctx().clone()));
                    let hl: Value = o.get("headless").unwrap_or_else(|_| Value::new_undefined(o.ctx().clone()));

                    let req_patterns = extract_string_array(&req_val).unwrap_or_default();
                    let resp_patterns = extract_string_array(&resp_val).unwrap_or_default();
                    let wait_time = wt.as_int()
                        .or_else(|| wt.as_float().map(|f| f as i32))
                        .map(|n| n.max(1) as u64)
                        .unwrap_or(30);
                    let headless = hl.as_bool().unwrap_or(false);

                    (req_patterns, resp_patterns, wait_time, headless)
                });

                async move {
                    let (req_patterns, resp_patterns, wait_time, headless) = parsed.unwrap_or_default();

                    let browser = get_browser(&data, headless).await?;
                    let req_refs: Vec<&str> = req_patterns.iter().map(|s| s.as_str()).collect();
                    let resp_refs: Vec<&str> = resp_patterns.iter().map(|s| s.as_str()).collect();

                    let page_data = hagitori_browser::intercept_all(
                        &browser, &url, &req_refs, &resp_refs, wait_time,
                    )
                    .await
                    .map_err(|e| browser_err("intercept", e))?;

                    Ok::<_, rquickjs::Error>(JsInterceptResult {
                        requests_json: serialize_requests(&page_data.requests),
                        responses_json: serialize_responses(&page_data.responses),
                    })
                }
            }),
        )?,
    )?;

    // browser.getCookies(url) -> Promise<string>
    // returns JSON string of { name: value } cookie map.
    // always uses headful.
    let data_cookies = data.clone();
    browser_obj.set(
        "getCookies",
        Function::new(
            ctx.clone(),
            Async(move |url: String| {
                let data = data_cookies.clone();
                async move {
                    let browser = get_browser(&data, false).await?;
                    let cookies = browser
                        .get_cookies(&url)
                        .await
                        .map_err(|e| browser_err("getCookies", e))?;

                    let json = serde_json::to_string(&cookies)
                        .unwrap_or_else(|_| "{}".to_string());
                    Ok::<_, rquickjs::Error>(json)
                }
            }),
        )?,
    )?;

    // browser.bypassCloudflare(url, options?) -> Promise<CloudflareResult>
    //
    // options: { timeout?: number (seconds, default 60) }
    let data_cf = data.clone();
    browser_obj.set(
        "bypassCloudflare",
        Function::new(
            ctx.clone(),
            Async(move |url: String, opts: Opt<Object<'_>>| {
                let data = data_cf.clone();

                let auto_click = opts.0.as_ref()
                    .and_then(|o| o.get::<_, Value>("autoClick").ok())
                    .and_then(|v| v.as_bool())
                    .unwrap_or(true);

                async move {
                    let cf_opts = hagitori_browser::CloudflareBypassOptions {
                        auto_click,
                    };

                    // always use a persistent headful browser for bypass  
                    // CF cookies are tied to the browser fingerprint, so the same
                    // browser must be reused for subsequent intercept() calls.
                    let browser = get_browser(&data, false).await?;
                    let result = browser
                        .bypass_cloudflare_with_options(&url, &cf_opts)
                        .await
                        .map_err(|e| browser_err("bypassCloudflare", e))?;

                    // propagate cookies + user-agent to HTTP session store
                    if let Ok(parsed) = url::Url::parse(&url) {
                        let domain = parsed.host_str().unwrap_or("").to_string();

                        if !result.cookies.is_empty() {
                            data.http_client
                                .session_store()
                                .set_cookies(&domain, result.cookies.clone());
                            tracing::info!(
                                "propagated {} cookies to HTTP session (domain: {})",
                                result.cookies.len(),
                                domain,
                            );
                        }

                        // propagate browser UA so subsequent fetch() calls use the
                        // same User-Agent that obtained the cf_clearance cookie.
                        if !result.user_agent.is_empty() {
                            data.http_client
                                .session_store()
                                .set_user_agent(&domain, &result.user_agent);
                            tracing::info!(
                                "propagated browser User-Agent to HTTP session (domain: {})",
                                domain,
                            );
                        }
                    }

                    let cookies_json = serde_json::to_string(&result.cookies)
                        .unwrap_or_else(|_| "{}".to_string());
                    let has_clearance = result.has_cf_clearance();

                    Ok::<_, rquickjs::Error>(JsCloudflareResult {
                        cookies_json,
                        user_agent_val: result.user_agent,
                        has_clearance,
                    })
                }
            }),
        )?,
    )?;

    // browser.navigate(url, options?) -> Promise<void>
    // Navigates the active page to a URL. The page stays open for subsequent
    // evaluate/click/waitFor calls.
    //
    // options: { waitForSelector?: string, timeout?: number (ms, default 10000) }
    let data_nav = data.clone();
    browser_obj.set(
        "navigate",
        Function::new(
            ctx.clone(),
            Async(move |url: String, opts: Opt<Object<'_>>| {
                let data = data_nav.clone();
                let wait_for = opts.0.as_ref()
                    .and_then(|o| o.get::<_, Value>("waitForSelector").ok())
                    .and_then(|v| v.as_string().and_then(|s| s.to_string().ok()));
                let timeout = opts.0.as_ref()
                    .and_then(|o| o.get::<_, Value>("timeout").ok())
                    .and_then(|v| v.as_int().or_else(|| v.as_float().map(|f| f as i32)))
                    .map(|n| n.max(100) as u64);
                async move {
                    let browser = get_browser(&data, false).await?;
                    browser
                        .page_navigate(&url, wait_for.as_deref(), timeout)
                        .await
                        .map_err(|e| browser_err("navigate", e))?;
                    Ok::<_, rquickjs::Error>(())
                }
            }),
        )?,
    )?;

    // browser.evaluate(jsCode) -> Promise<any>
    // Executes JS on the active page and returns the result.
    let data_eval = data.clone();
    browser_obj.set(
        "evaluate",
        Function::new(
            ctx.clone(),
            Async(move |js: String| {
                let data = data_eval.clone();
                async move {
                    let browser = get_browser(&data, false).await?;
                    let value = browser
                        .page_evaluate(&js)
                        .await
                        .map_err(|e| browser_err("evaluate", e))?;
                    Ok::<_, rquickjs::Error>(
                        serde_json::to_string(&value).unwrap_or_else(|_| "null".to_string()),
                    )
                }
            }),
        )?,
    )?;

    // browser.click(selector) -> Promise<void>
    // Clicks the first element matching the CSS selector on the active page.
    let data_click = data.clone();
    browser_obj.set(
        "click",
        Function::new(
            ctx.clone(),
            Async(move |selector: String| {
                let data = data_click.clone();
                async move {
                    let browser = get_browser(&data, false).await?;
                    browser
                        .page_click(&selector)
                        .await
                        .map_err(|e| browser_err("click", e))?;
                    Ok::<_, rquickjs::Error>(())
                }
            }),
        )?,
    )?;

    // browser.mouseMove(target, options?) -> Promise<void>
    // Moves the cursor to a selector center or a viewport coordinate.
    let data_mouse_move = data.clone();
    browser_obj.set(
        "mouseMove",
        Function::new(
            ctx.clone(),
            Async(move |target: Value<'_>, opts: Opt<Object<'_>>| {
                let data = data_mouse_move.clone();
                let target = parse_mouse_target(&target);
                let steps = parse_steps_opt(&opts);
                let duration_ms = parse_duration_opt(&opts);

                async move {
                    let target = target?;
                    let browser = get_browser(&data, false).await?;
                    browser
                        .page_mouse_move(target, steps, duration_ms)
                        .await
                        .map_err(|e| browser_err("mouseMove", e))?;
                    Ok::<_, rquickjs::Error>(())
                }
            }),
        )?,
    )?;

    // browser.mouseDown(target?, options?) -> Promise<void>
    // options: { button?: "left" | "middle" | "right" }
    let data_mouse_down = data.clone();
    browser_obj.set(
        "mouseDown",
        Function::new(
            ctx.clone(),
            Async(move |target: Opt<Value<'_>>, opts: Opt<Object<'_>>| {
                let data = data_mouse_down.clone();
                let target = target.0.as_ref().map(parse_mouse_target).transpose();
                let button = parse_mouse_button_opt(&opts)
                    .map(|button| button.unwrap_or(hagitori_browser::MouseButtonKind::Left));

                async move {
                    let target = target?;
                    let button = button?;
                    let browser = get_browser(&data, false).await?;
                    browser
                        .page_mouse_down(target, button)
                        .await
                        .map_err(|e| browser_err("mouseDown", e))?;
                    Ok::<_, rquickjs::Error>(())
                }
            }),
        )?,
    )?;

    // browser.mouseUp(target?, options?) -> Promise<void>
    // options: { button?: "left" | "middle" | "right" }
    let data_mouse_up = data.clone();
    browser_obj.set(
        "mouseUp",
        Function::new(
            ctx.clone(),
            Async(move |target: Opt<Value<'_>>, opts: Opt<Object<'_>>| {
                let data = data_mouse_up.clone();
                let target = target.0.as_ref().map(parse_mouse_target).transpose();
                let button = parse_mouse_button_opt(&opts);

                async move {
                    let target = target?;
                    let button = button?;
                    let browser = get_browser(&data, false).await?;
                    browser
                        .page_mouse_up(target, button)
                        .await
                        .map_err(|e| browser_err("mouseUp", e))?;
                    Ok::<_, rquickjs::Error>(())
                }
            }),
        )?,
    )?;

    // browser.drag(from, to, options?) -> Promise<void>
    // options: { button?: "left" | "middle" | "right", steps?: number, durationMs?: number }
    let data_drag = data.clone();
    browser_obj.set(
        "drag",
        Function::new(
            ctx.clone(),
            Async(move |from: Value<'_>, to: Value<'_>, opts: Opt<Object<'_>>| {
                let data = data_drag.clone();
                let from = parse_mouse_target(&from);
                let to = parse_mouse_target(&to);
                let button = parse_mouse_button_opt(&opts)
                    .map(|button| button.unwrap_or(hagitori_browser::MouseButtonKind::Left));
                let steps = parse_steps_opt(&opts);
                let duration_ms = parse_duration_opt(&opts);

                async move {
                    let from = from?;
                    let to = to?;
                    let button = button?;
                    let browser = get_browser(&data, false).await?;
                    browser
                        .page_drag(from, to, button, steps, duration_ms)
                        .await
                        .map_err(|e| browser_err("drag", e))?;
                    Ok::<_, rquickjs::Error>(())
                }
            }),
        )?,
    )?;

    // browser.waitForSelector(selector, timeout?) -> Promise<boolean>
    // Waits until a CSS selector matches an element on the active page.
    // Returns true if found, false on timeout.
    let data_wfs = data.clone();
    browser_obj.set(
        "waitForSelector",
        Function::new(
            ctx.clone(),
            Async(move |selector: String, timeout: Opt<f64>| {
                let data = data_wfs.clone();
                let timeout_ms = timeout.0.map(|t| t.max(100.0) as u64).unwrap_or(10_000);
                async move {
                    let browser = get_browser(&data, false).await?;
                    let found = browser
                        .page_wait_for_selector(&selector, timeout_ms)
                        .await
                        .map_err(|e| browser_err("waitForSelector", e))?;
                    Ok::<_, rquickjs::Error>(found)
                }
            }),
        )?,
    )?;

    // browser.waitForFunction(jsCode, timeout?) -> Promise<boolean>
    // Polls until the JS expression returns a truthy value on the active page.
    // Returns true if truthy, false on timeout.
    let data_wff = data.clone();
    browser_obj.set(
        "waitForFunction",
        Function::new(
            ctx.clone(),
            Async(move |js: String, timeout: Opt<f64>| {
                let data = data_wff.clone();
                let timeout_ms = timeout.0.map(|t| t.max(100.0) as u64).unwrap_or(30_000);
                async move {
                    let browser = get_browser(&data, false).await?;
                    let result = browser
                        .page_wait_for_function(&js, timeout_ms)
                        .await
                        .map_err(|e| browser_err("waitForFunction", e))?;
                    Ok::<_, rquickjs::Error>(result)
                }
            }),
        )?,
    )?;

    // browser.close() -> Promise<void>
    let data_close = data.clone();
    browser_obj.set(
        "close",
        Function::new(
            ctx.clone(),
            Async(move || {
                let data = data_close.clone();
                async move {
                    let mut guard = data.browser_manager.lock().await;
                    if let Some(bm) = guard.as_ref() {
                        bm.close_browser().await;
                    }
                    *guard = None;
                    Ok::<_, rquickjs::Error>(())
                }
            }),
        )?,
    )?;

    globals.set("browser", browser_obj)?;
    Ok(())
}

/// registers a stub that throws errors when browser.* is called without the capability.
pub fn register_stub<'js>(ctx: &Ctx<'js>) -> rquickjs::Result<()> {
    let globals = ctx.globals();
    let browser_obj = Object::new(ctx.clone())?;

    let stub_methods = [
        "interceptRequests",
        "interceptResponses",
        "intercept",
        "getCookies",
        "bypassCloudflare",
        "navigate",
        "evaluate",
        "click",
        "mouseMove",
        "mouseDown",
        "mouseUp",
        "drag",
        "waitForSelector",
        "waitForFunction",
    ];

    for method in stub_methods {
        let method_name = method.to_string();
        let msg = format!("browser.{method_name}: extension does not have 'browser' capability enabled");
        browser_obj.set(
            method,
            Function::new(ctx.clone(), move || -> rquickjs::Result<String> {
                Err(rquickjs::Error::new_from_js_message(
                    "browser",
                    "stub",
                    &msg,
                ))
            })?,
        )?;
    }

    browser_obj.set("close", Function::new(ctx.clone(), Async(|| async { Ok::<_, rquickjs::Error>(()) }))?)?;

    globals.set("browser", browser_obj)?;
    Ok(())
}
