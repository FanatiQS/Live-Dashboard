// @ts-check

/**
 * @param {import("./graph.js").uPlot} plot
 */
export function createAutoScaleToggle(plot) {
	const element = document.createElement("input");
	element.type = "checkbox";

	element.addEventListener("change", () => {
		for (let i = 1; i < plot.axes.length; i++) {
			plot.setScale(plot.axes[i].scale, { min: null, max: null });
		}
	});

	return element;
}
