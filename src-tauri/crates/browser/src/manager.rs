//! chromium instance manager with stealth and Cloudflare bypass.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::OnceLock;

use chromiumoxide::{Browser, Page};
use futures::StreamExt;

use crate::chrome::{build_matching_user_agent, find_chrome};
use crate::cloudflare::{bypass_cloudflare, CloudflareBypassOptions, CloudflareBypassResult};
use crate::error::BrowserError;
use crate::stealth::{
    build_stealth_config_with_options,
    BrowserOptions, StealthBrowserConfig,
};
use crate::types::{MouseButtonKind, MouseTarget};

#[cfg(target_os = "windows")]
const FALLBACK_STEALTH_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36";

#[cfg(not(target_os = "windows"))]
const FALLBACK_STEALTH_UA: &str = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36";

static DEFAULT_PROFILE_DIR: OnceLock<PathBuf> = OnceLock::new();

pub fn set_default_profile_dir(path: PathBuf) {
    let _ = DEFAULT_PROFILE_DIR.set(path);
}

fn get_default_profile_dir() -> Option<PathBuf> {
    DEFAULT_PROFILE_DIR.get().cloned()
}

#[derive(Debug, Clone, Copy, Default)]
struct MouseState {
    x: f64,
    y: f64,
    pressed_button: Option<MouseButtonKind>,
}

pub struct BrowserManager {
    browser: Browser,
    _stealth_config: StealthBrowserConfig,
    _handler_handle: tokio::task::JoinHandle<()>,
    custom_user_agent: Option<String>,
    /// UA string that matches the real Chrome version (auto-detected at launch)
    detected_user_agent: String,
    extra_headers: HashMap<String, String>,
    is_headless: bool,
    /// persistent page kept open across calls (navigate -> evaluate -> click …)
    active_page: tokio::sync::Mutex<Option<Page>>,
    mouse_state: tokio::sync::Mutex<MouseState>,
}

impl BrowserManager {
    pub async fn launch() -> Result<Self, BrowserError> {
        let options = BrowserOptions { user_data_dir: get_default_profile_dir(), ..Default::default() };
        Self::launch_with_options(options).await
    }

    pub async fn launch_with_options(mut options: BrowserOptions) -> Result<Self, BrowserError> {
        let chrome = find_chrome()
            .ok_or(BrowserError::ChromeNotFound)?;

        if options.user_data_dir.is_none() {
            options.user_data_dir = get_default_profile_dir();
        }
        if options.user_data_dir.is_none() {
            let fallback = std::env::temp_dir().join("hagitori_browser_profile");
            tokio::fs::create_dir_all(&fallback)
                .await
                .map_err(|e| BrowserError::ProfileCreation(format!("failed to create fallback persistent profile {}: {e}", fallback.display())))?;
            options.user_data_dir = Some(fallback);
        }

        let ua = options.user_agent.clone();
        let headers = options.extra_headers.clone();

        // auto-detect the real Chrome version and build a matching UA
        let detected_ua = build_matching_user_agent(&chrome);

        let stealth_config = build_stealth_config_with_options(&chrome, &options)?;

        tracing::info!(
            "launching browser {} (window: {}x{}, detected UA: {})",
            if options.headless { "headless" } else { "headful" },
            options.window_width,
            options.window_height,
            detected_ua,
        );

        let (browser, mut handler) =
            Browser::launch(stealth_config.browser_config.clone()).await?;

        let handler_handle = tokio::spawn(async move {
            while let Some(event) = handler.next().await {
                if let Err(e) = event {
                    tracing::warn!("browser handler error: {:?}", e);
                    break;
                }
            }
        });

        let is_headless = options.headless;
        Ok(Self {
            browser,
            _stealth_config: stealth_config,
            _handler_handle: handler_handle,
            custom_user_agent: ua,
            detected_user_agent: detected_ua,
            extra_headers: headers,
            is_headless,
            active_page: tokio::sync::Mutex::new(None),
            mouse_state: tokio::sync::Mutex::new(MouseState::default()),
        })
    }

    /// returns whether the browser was launched in headless mode.
    pub fn is_headless(&self) -> bool {
        self.is_headless
    }

    /// returns `true` if the browser process is still running.
    pub fn is_alive(&self) -> bool {
        !self._handler_handle.is_finished()
    }

    pub async fn new_stealth_page(&self, _user_agent: Option<&str>) -> Result<Page, BrowserError> {
        let page = self.browser.new_page("about:blank").await?;

        if !self.extra_headers.is_empty() {
            use chromiumoxide::cdp::browser_protocol::network::SetExtraHttpHeadersParams;
            let headers_map: HashMap<String, String> = self.extra_headers.clone();
            let params = SetExtraHttpHeadersParams::new(
                chromiumoxide::cdp::browser_protocol::network::Headers::new(
                    headers_map.into_iter().map(|(k, v)| (k, serde_json::Value::String(v))).collect::<serde_json::Map<String, serde_json::Value>>()
                )
            );
            page.execute(params).await?;
            tracing::debug!("extra headers applied: {:?}", self.extra_headers.keys().collect::<Vec<_>>());
        }

        tracing::debug!(
            "new stealth page created (mode={}, UA: {})",
            if self.is_headless { "headless" } else { "headful" },
            self.custom_user_agent.as_deref().unwrap_or(&self.detected_user_agent)
        );
        Ok(page)
    }

    pub async fn bypass_cloudflare(
        &self,
        url: &str,
    ) -> Result<CloudflareBypassResult, BrowserError> {
        self.bypass_cloudflare_with_options(url, &CloudflareBypassOptions::default()).await
    }

    pub async fn bypass_cloudflare_with_options(
        &self,
        url: &str,
        options: &CloudflareBypassOptions,
    ) -> Result<CloudflareBypassResult, BrowserError> {
        let page = self.new_stealth_page(None).await?;
        let result = bypass_cloudflare(&page, url, options).await;
        close_page_quietly(page, "bypass_cloudflare").await;
        result
    }

    // ── Active-page API ──────────────────────────────────────────────────────
    // these methods operate on a single persistent page that stays open across
    // calls, enabling multi-step interactions (navigate -> evaluate -> click -> …).

    /// Ensures an active page exists and returns the lock guard holding it.
    async fn ensure_active_page(
        &self,
    ) -> Result<tokio::sync::MutexGuard<'_, Option<Page>>, BrowserError> {
        let mut guard = self.active_page.lock().await;
        if guard.is_none() {
            let page = self.new_stealth_page(None).await?;
            *guard = Some(page);
            *self.mouse_state.lock().await = MouseState::default();
        }
        Ok(guard)
    }

    async fn reset_mouse_state(&self) {
        *self.mouse_state.lock().await = MouseState::default();
    }

    fn escape_js_string(value: &str) -> String {
        value.replace('\\', "\\\\").replace('\'', "\\'")
    }

    fn cdp_button(
        button: MouseButtonKind,
    ) -> chromiumoxide::cdp::browser_protocol::input::MouseButton {
        use chromiumoxide::cdp::browser_protocol::input::MouseButton;

        match button {
            MouseButtonKind::Left => MouseButton::Left,
            MouseButtonKind::Middle => MouseButton::Middle,
            MouseButtonKind::Right => MouseButton::Right,
        }
    }

    async fn dispatch_mouse_event(
        page: &Page,
        event_type: chromiumoxide::cdp::browser_protocol::input::DispatchMouseEventType,
        x: f64,
        y: f64,
        button: Option<MouseButtonKind>,
        buttons: Option<i64>,
        click_count: Option<i64>,
    ) -> Result<(), BrowserError> {
        use chromiumoxide::cdp::browser_protocol::input::{
            DispatchMouseEventParams, DispatchMouseEventPointerType,
        };

        page.execute(DispatchMouseEventParams {
            r#type: event_type,
            x,
            y,
            modifiers: None,
            timestamp: None,
            button: button.map(Self::cdp_button),
            buttons,
            click_count,
            force: None,
            tangential_pressure: None,
            tilt_x: None,
            tilt_y: None,
            twist: None,
            delta_x: None,
            delta_y: None,
            pointer_type: Some(DispatchMouseEventPointerType::Mouse),
        })
        .await?;

        Ok(())
    }

    async fn resolve_mouse_target_with_page(
        page: &Page,
        target: &MouseTarget,
        context: &str,
    ) -> Result<(f64, f64), BrowserError> {
        match target {
            MouseTarget::Selector(selector) => {
                let escaped = Self::escape_js_string(selector);
                let scroll_js = format!(
                    r#"(() => {{
                        const el = document.querySelector('{escaped}');
                        if (!el) return false;
                        el.scrollIntoView({{ block: 'center', behavior: 'instant' }});
                        return true;
                    }})()"#,
                );
                let did_scroll: bool =
                    page.evaluate(scroll_js).await?.into_value().unwrap_or(false);
                if !did_scroll {
                    return Err(BrowserError::Interaction(format!(
                        "{context}: element not found: {selector}"
                    )));
                }

                tokio::time::sleep(std::time::Duration::from_millis(150)).await;

                let rect_js = format!(
                    r#"(() => {{
                        const el = document.querySelector('{escaped}');
                        if (!el) return null;
                        const r = el.getBoundingClientRect();
                        return JSON.stringify({{ x: r.x, y: r.y, w: r.width, h: r.height }});
                    }})()"#,
                );
                let rect_val: serde_json::Value = page.evaluate(rect_js).await?.into_value()?;
                let rect_str = rect_val.as_str().ok_or_else(|| {
                    BrowserError::Interaction(format!(
                        "{context}: element disappeared before interaction: {selector}"
                    ))
                })?;
                let rect: serde_json::Value = serde_json::from_str(rect_str).map_err(|e| {
                    BrowserError::Interaction(format!("{context}: bad rect JSON: {e}"))
                })?;

                let x = rect["x"].as_f64().unwrap_or(0.0)
                    + rect["w"].as_f64().unwrap_or(0.0) / 2.0;
                let y = rect["y"].as_f64().unwrap_or(0.0)
                    + rect["h"].as_f64().unwrap_or(0.0) / 2.0;
                Ok((x, y))
            }
            MouseTarget::Position { x, y } => Ok((*x, *y)),
        }
    }

    /// Navigates the active page to `url`. Optionally waits for a CSS selector
    /// to appear in the DOM (polling every 200 ms up to `timeout_ms`).
    pub async fn page_navigate(
        &self,
        url: &str,
        wait_for_selector: Option<&str>,
        timeout_ms: Option<u64>,
    ) -> Result<(), BrowserError> {
        let wait_timeout_ms = timeout_ms.unwrap_or(10_000);
        {
            let guard = self.ensure_active_page().await?;
            let page = guard.as_ref().unwrap();
            page.goto(url).await?;
        }
        self.reset_mouse_state().await;
        if let Some(selector) = wait_for_selector {
            let found = self.page_wait_for_selector(selector, wait_timeout_ms).await?;
            if !found {
                return Err(BrowserError::Interaction(format!(
                    "page_navigate: selector '{selector}' not found within {wait_timeout_ms}ms"
                )));
            }
        }
        Ok(())
    }

    /// Executes JavaScript on the active page and returns the result as JSON.
    /// Returns `serde_json::Value::Null` when the expression evaluates to `undefined`.
    pub async fn page_evaluate(
        &self,
        js: &str,
    ) -> Result<serde_json::Value, BrowserError> {
        let guard = self.ensure_active_page().await?;
        let page = guard.as_ref().unwrap();
        let result = page.evaluate(js).await?;
        match result.into_value() {
            Ok(v) => Ok(v),
            Err(_) => Ok(serde_json::Value::Null),
        }
    }

    /// Clicks the first element matching `selector` on the active page.
    /// Scrolls the element into view first, then uses CDP `Input.dispatchMouseEvent`
    /// (mouseDown + mouseUp) so that the browser fires real pointer/mouse events.
    pub async fn page_click(&self, selector: &str) -> Result<(), BrowserError> {
        self.page_mouse_down(
            Some(MouseTarget::Selector(selector.to_string())),
            MouseButtonKind::Left,
        )
        .await?;
        tokio::time::sleep(std::time::Duration::from_millis(80)).await;
        self.page_mouse_up(None, None).await
    }

    /// Moves the mouse cursor to a selector center or viewport coordinate.
    pub async fn page_mouse_move(
        &self,
        target: MouseTarget,
        steps: Option<u32>,
        duration_ms: Option<u64>,
    ) -> Result<(), BrowserError> {
        use chromiumoxide::cdp::browser_protocol::input::DispatchMouseEventType;

        let guard = self.ensure_active_page().await?;
        let page = guard.as_ref().unwrap();
        let (target_x, target_y) =
            Self::resolve_mouse_target_with_page(page, &target, "page_mouse_move").await?;

        let mut state = self.mouse_state.lock().await;
        let start_x = state.x;
        let start_y = state.y;
        let pressed_button = state.pressed_button;
        let total_steps = steps.unwrap_or(1).max(1);
        let step_delay = duration_ms.and_then(|total| {
            let per_step = total / u64::from(total_steps);
            (per_step > 0).then(|| std::time::Duration::from_millis(per_step))
        });

        for step in 1..=total_steps {
            let ratio = f64::from(step) / f64::from(total_steps);
            let x = start_x + (target_x - start_x) * ratio;
            let y = start_y + (target_y - start_y) * ratio;

            Self::dispatch_mouse_event(
                page,
                DispatchMouseEventType::MouseMoved,
                x,
                y,
                None,
                pressed_button.map(MouseButtonKind::buttons_mask),
                None,
            )
            .await?;

            state.x = x;
            state.y = y;

            if step < total_steps {
                if let Some(delay) = step_delay {
                    tokio::time::sleep(delay).await;
                }
            }
        }

        Ok(())
    }

    /// Presses a mouse button at the current cursor position or a resolved target.
    pub async fn page_mouse_down(
        &self,
        target: Option<MouseTarget>,
        button: MouseButtonKind,
    ) -> Result<(), BrowserError> {
        use chromiumoxide::cdp::browser_protocol::input::DispatchMouseEventType;

        let guard = self.ensure_active_page().await?;
        let page = guard.as_ref().unwrap();
        let mut state = self.mouse_state.lock().await;

        let (x, y) = if let Some(target) = target.as_ref() {
            Self::resolve_mouse_target_with_page(page, target, "page_mouse_down").await?
        } else {
            (state.x, state.y)
        };

        if target.is_some()
            && ((state.x - x).abs() > f64::EPSILON || (state.y - y).abs() > f64::EPSILON)
        {
            Self::dispatch_mouse_event(
                page,
                DispatchMouseEventType::MouseMoved,
                x,
                y,
                None,
                state.pressed_button.map(MouseButtonKind::buttons_mask),
                None,
            )
            .await?;
        }

        Self::dispatch_mouse_event(
            page,
            DispatchMouseEventType::MousePressed,
            x,
            y,
            Some(button),
            Some(button.buttons_mask()),
            Some(1),
        )
        .await?;

        state.x = x;
        state.y = y;
        state.pressed_button = Some(button);
        Ok(())
    }

    /// Releases a mouse button at the current cursor position or a resolved target.
    pub async fn page_mouse_up(
        &self,
        target: Option<MouseTarget>,
        button: Option<MouseButtonKind>,
    ) -> Result<(), BrowserError> {
        use chromiumoxide::cdp::browser_protocol::input::DispatchMouseEventType;

        let guard = self.ensure_active_page().await?;
        let page = guard.as_ref().unwrap();
        let mut state = self.mouse_state.lock().await;

        let release_button = button.or(state.pressed_button).unwrap_or(MouseButtonKind::Left);
        let (x, y) = if let Some(target) = target.as_ref() {
            Self::resolve_mouse_target_with_page(page, target, "page_mouse_up").await?
        } else {
            (state.x, state.y)
        };

        if target.is_some()
            && ((state.x - x).abs() > f64::EPSILON || (state.y - y).abs() > f64::EPSILON)
        {
            Self::dispatch_mouse_event(
                page,
                DispatchMouseEventType::MouseMoved,
                x,
                y,
                None,
                state.pressed_button.map(MouseButtonKind::buttons_mask),
                None,
            )
            .await?;
        }

        Self::dispatch_mouse_event(
            page,
            DispatchMouseEventType::MouseReleased,
            x,
            y,
            Some(release_button),
            Some(0),
            Some(1),
        )
        .await?;

        state.x = x;
        state.y = y;
        state.pressed_button = None;
        Ok(())
    }

    /// Drags from one target to another using real mouse events.
    pub async fn page_drag(
        &self,
        from: MouseTarget,
        to: MouseTarget,
        button: MouseButtonKind,
        steps: Option<u32>,
        duration_ms: Option<u64>,
    ) -> Result<(), BrowserError> {
        use chromiumoxide::cdp::browser_protocol::input::DispatchMouseEventType;

        let guard = self.ensure_active_page().await?;
        let page = guard.as_ref().unwrap();
        let (from_x, from_y) =
            Self::resolve_mouse_target_with_page(page, &from, "page_drag").await?;
        let (to_x, to_y) =
            Self::resolve_mouse_target_with_page(page, &to, "page_drag").await?;

        let mut state = self.mouse_state.lock().await;
        let total_steps = steps.unwrap_or(12).max(1);
        let step_delay = duration_ms.and_then(|total| {
            let per_step = total / u64::from(total_steps);
            (per_step > 0).then(|| std::time::Duration::from_millis(per_step))
        });

        Self::dispatch_mouse_event(
            page,
            DispatchMouseEventType::MouseMoved,
            from_x,
            from_y,
            None,
            state.pressed_button.map(MouseButtonKind::buttons_mask),
            None,
        )
        .await?;

        Self::dispatch_mouse_event(
            page,
            DispatchMouseEventType::MousePressed,
            from_x,
            from_y,
            Some(button),
            Some(button.buttons_mask()),
            Some(1),
        )
        .await?;

        state.x = from_x;
        state.y = from_y;
        state.pressed_button = Some(button);

        tokio::time::sleep(std::time::Duration::from_millis(50)).await;

        for step in 1..=total_steps {
            let ratio = f64::from(step) / f64::from(total_steps);
            let x = from_x + (to_x - from_x) * ratio;
            let y = from_y + (to_y - from_y) * ratio;

            Self::dispatch_mouse_event(
                page,
                DispatchMouseEventType::MouseMoved,
                x,
                y,
                None,
                Some(button.buttons_mask()),
                None,
            )
            .await?;

            state.x = x;
            state.y = y;

            if step < total_steps {
                if let Some(delay) = step_delay {
                    tokio::time::sleep(delay).await;
                }
            }
        }

        Self::dispatch_mouse_event(
            page,
            DispatchMouseEventType::MouseReleased,
            to_x,
            to_y,
            Some(button),
            Some(0),
            Some(1),
        )
        .await?;

        state.x = to_x;
        state.y = to_y;
        state.pressed_button = None;
        Ok(())
    }

    /// Polls the active page until `document.querySelector(selector)` is non-null
    /// or `timeout_ms` elapses. Returns `true` if found, `false` on timeout.
    pub async fn page_wait_for_selector(
        &self,
        selector: &str,
        timeout_ms: u64,
    ) -> Result<bool, BrowserError> {
        let js = format!(
            "document.querySelector('{}') !== null",
            selector.replace('\'', "\\'"),
        );
        self.page_wait_for_function(&js, timeout_ms).await
    }

    /// Polls the active page until the JS expression returns a truthy value
    /// or `timeout_ms` elapses. Returns `true` if truthy, `false` on timeout.
    pub async fn page_wait_for_function(
        &self,
        js: &str,
        timeout_ms: u64,
    ) -> Result<bool, BrowserError> {
        let timeout = std::time::Duration::from_millis(timeout_ms);
        let start = std::time::Instant::now();
        let poll = std::time::Duration::from_millis(200);

        let guard = self.ensure_active_page().await?;
        let page = guard.as_ref().unwrap();
        loop {
            let val: bool = page.evaluate(js).await?.into_value().unwrap_or(false);
            if val {
                return Ok(true);
            }
            if start.elapsed() >= timeout {
                return Ok(false);
            }
            tokio::time::sleep(poll).await;
        }
    }

    /// Closes only the active page (keeps the browser instance alive).
    pub async fn close_active_page(&self) {
        let mut guard = self.active_page.lock().await;
        if let Some(page) = guard.take() {
            close_page_quietly(page, "close_active_page").await;
        }
        drop(guard);
        self.reset_mouse_state().await;
    }

    /// Gracefully closes the browser process via CDP.
    pub async fn close_browser(&self) {
        self.close_active_page().await;
        use chromiumoxide::cdp::browser_protocol::browser::CloseParams;
        if let Err(e) = self.browser.execute(CloseParams::default()).await {
            tracing::debug!("browser close CDP command failed: {:?}", e);
        }
    }

    pub async fn get_cookies(
        &self,
        url: &str,
    ) -> Result<HashMap<String, String>, BrowserError> {
        let page = self.new_stealth_page(None).await?;
        page.goto(url).await?;

        let browser_cookies = page.get_cookies().await?;
        let cookies: HashMap<String, String> = browser_cookies
            .into_iter()
            .map(|c| (c.name, c.value))
            .collect();

        close_page_quietly(page, "get_cookies").await;
        Ok(cookies)
    }

    pub fn default_user_agent() -> &'static str {
        FALLBACK_STEALTH_UA
    }

    /// returns the auto-detected UA string that matches the real Chrome version.
    pub fn detected_user_agent(&self) -> &str {
        &self.detected_user_agent
    }

    /// alias for `new_stealth_page` used by intercept.rs
    pub async fn new_page(&self, user_agent: Option<&str>) -> Result<Page, BrowserError> {
        self.new_stealth_page(user_agent).await
    }
}

impl Drop for BrowserManager {
    fn drop(&mut self) {
        self._handler_handle.abort();
        tracing::debug!("BrowserManager dropped   handler task aborted");
    }
}

/// closes a page quietly, logging any error instead of propagating it.
pub async fn close_page_quietly(page: Page, context: &str) {
    if let Err(e) = page.close().await {
        tracing::debug!("failed to close page ({}): {:?}", context, e);
    }
}
