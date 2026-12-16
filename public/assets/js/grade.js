/* Grade calculator splash — live scoring and self-dismissal. */
(function () {
	const overlay = document.getElementById("grade-overlay");
	if (!overlay) return;

	const scoreInput = document.getElementById("grade-score");
	const nameInput = document.getElementById("grade-name");
	const letter = document.getElementById("grade-letter");
	const points = document.getElementById("grade-points");
	const message = document.getElementById("grade-message");
	const bar = document.getElementById("grade-bar");
	const reset = document.getElementById("grade-reset");
	const close = document.getElementById("grade-close");

	const BANDS = [
		{ min: 90, letter: "A", points: 4 },
		{ min: 80, letter: "B", points: 3 },
		{ min: 70, letter: "C", points: 2 },
		{ min: 60, letter: "D", points: 1 },
		{ min: 0, letter: "F", points: 0 },
	];

	const NEXT = {
		A: null,
		B: { letter: "A", min: 90 },
		C: { letter: "B", min: 80 },
		D: { letter: "C", min: 70 },
		F: { letter: "D", min: 60 },
	};

	function evaluate(raw) {
		if (raw === "" || raw === null || raw === undefined) return null;
		const value = Number(raw);
		if (!isFinite(value)) return null;
		const score = Math.min(100, Math.max(0, value));
		const band = BANDS.find((b) => score >= b.min);
		return { score: score, letter: band.letter, points: band.points };
	}

	function render() {
		const result = evaluate(scoreInput.value);

		if (!result) {
			letter.textContent = "–";
			points.textContent = "GPA points";
			message.textContent = "Enter a score between 0 and 100";
			bar.style.width = "0%";
			return;
		}

		letter.textContent = result.letter;
		points.textContent = result.points.toFixed(1) + " GPA points";
		bar.style.width = result.score + "%";

		const next = NEXT[result.letter];
		if (!next) {
			message.textContent = "Perfect score — top of the class.";
			return;
		}

		const needed = Math.ceil((next.min - result.score) * 10) / 10;
		const article = next.letter === "A" ? "an" : "a";
		message.textContent =
			needed + (needed === 1 ? " point" : " points") + " to reach " + article + " " + next.letter;
	}

	function dismiss() {
		if (overlay.classList.contains("grade-closing")) return;
		overlay.classList.add("grade-closing");
	}

	overlay.addEventListener("animationend", (event) => {
		if (event.target === overlay && overlay.classList.contains("grade-closing")) overlay.remove();
	});

	scoreInput.addEventListener("input", render);
	nameInput.addEventListener("input", render);

	reset.addEventListener("click", () => {
		scoreInput.value = "";
		nameInput.value = "";
		render();
		scoreInput.focus();
	});

	close.addEventListener("click", dismiss);

	render();
})();
