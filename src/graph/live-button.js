// @ts-check

/**
 * @param {{ min: number, max: number}} xAxisLimits
 * @param {number[]} xAxisData
 * @param {(viewBounds: { min: number, max: number }) => void} rangeUpdateHandler
 */
export function createLiveButton(xAxisLimits, xAxisData, rangeUpdateHandler) {
	const btn = document.createElement("button");
	btn.classList.add("ldb-graph-live-button");
	btn.textContent = "Jump to Live";

	btn.addEventListener("click", () => {
		const { min, max } = xAxisLimits;
		const range = max - min;
		const latest = xAxisData[xAxisData.length - 1];

		rangeUpdateHandler({
			min: latest - range,
			max: latest
		});
	});

	return btn;
}
