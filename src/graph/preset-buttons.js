// @ts-check

const defaultPresets = [
	{ label: "6 hours", range: 60 * 60 * 6 },
	{ label: "3 hours", range: 60 * 60 * 3 },
	{ label: "1 hour", range: 60 * 60 },
	{ label: "30 min", range: 60 * 30 },
	{ label: "15 min", range: 60 * 15 },
	{ label: "5 min", range: 60 * 5 },
	{ label: "1 min", range: 60 }
];

/**
 * @param {number[]} xAxisData
 * @param {((xAxisLimits: { min: number, max: number }, index: number) => void)[]} listeners
 * @param {(viewBounds: { min: number, max: number }) => void} rangeUpdateHandler
 */
export function createViewPresets(xAxisData, listeners, rangeUpdateHandler) {
	const container = document.createElement("div");
	container.classList.add("ldb-graph-presets-container");

	const fullBtn = document.createElement("button");
	fullBtn.classList.add("ldb-graph-presets-button");
	fullBtn.textContent = "Full";
	fullBtn.addEventListener("click", () => {
		rangeUpdateHandler({
			min: xAxisData[0],
			max: xAxisData[xAxisData.length - 1]
		});
	});
	container.appendChild(fullBtn);

	for (const { label, range } of defaultPresets) {
		const element = document.createElement("button");
		element.classList.add("ldb-graph-presets-button");
		element.textContent = label;
		element.disabled = true;

		element.addEventListener("click", () => {
			const latest = xAxisData[xAxisData.length - 1];
			rangeUpdateHandler({
				min: latest - range,
				max: latest
			});
		});

		listeners.push(({ min, max }, index) => {
			if ((max - min) < range) return;
			element.disabled = false;
			listeners.splice(index, 1);
		});

		container.appendChild(element);
	}

	return container;
}
