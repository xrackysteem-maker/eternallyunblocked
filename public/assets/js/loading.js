/* Loading screen shown while a proxied link loads. */
(function () {
	const overlay = document.getElementById("loader");
	if (!overlay) return;

	const host = overlay.querySelector(".loader__host");
	/* keep the overlay up long enough to be readable, even on a fast
	   connection, and never longer than the hard cap */
	const MIN_VISIBLE = 450;
	const MAX_VISIBLE = 20000;

	let shownAt = 0;
	let visible = false;
	let hideTimer = null;
	let maxTimer = null;

	function hostOf(url) {
		try {
			return new URL(url).hostname;
		} catch {
			return "";
		}
	}

	function applyHidden() {
		overlay.classList.remove("loader--visible");
		overlay.setAttribute("aria-hidden", "true");
		visible = false;
	}

	function show(url) {
		overlay.classList.add("loader--visible");
		overlay.setAttribute("aria-hidden", "false");
		visible = true;
		shownAt = Date.now();
		if (host) host.textContent = hostOf(url);
		clearTimeout(hideTimer);
		clearTimeout(maxTimer);
		maxTimer = setTimeout(applyHidden, MAX_VISIBLE);
	}

	function hide() {
		if (!visible) return;
		clearTimeout(hideTimer);
		const elapsed = Date.now() - shownAt;
		hideTimer = setTimeout(applyHidden, Math.max(0, MIN_VISIBLE - elapsed));
	}

	window.shuttleLoader = { show, hide };

	/* Where the embedded page currently sits: has it started navigating,
	   and has it finished? */
	function frameState(frame) {
		try {
			const win = frame.contentWindow;
			const doc = frame.contentDocument;
			if (!win || !doc) return { url: null, done: false };
			return { url: win.location.href, done: doc.readyState === "complete" };
		} catch {
			/* cross origin frame — we cannot inspect it */
			return { url: null, done: false };
		}
	}

	/* The embedded page signals that it finished loading. */
	const frame = document.getElementById("ifr");
	if (frame) {
		frame.addEventListener("load", () => {
			if (!visible) return;
			/* a stale about:blank load is not the page we are waiting for */
			const state = frameState(frame);
			if (state.url === "about:blank") return;
			hide();
		});

		/* pages that embed a proxied site straight away (study, tools) */
		if (frame.getAttribute("src")) {
			const state = frameState(frame);
			const started = !!state.url && state.url !== "about:blank";
			if (!started || !state.done) show();
		}
	}
})();
