// @ts-check

import uPlot from "https://cdn.jsdelivr.net/npm/uplot@1.6.31/+esm";

/**
 * @typedef uPlot
 * @property {number[][]} data
 * @property {{ _el: HTMLDivElement, scale: string }[]} axes
 * @property {Record<string, { min: number, max: number, auto: () => boolean }>} scales
 * @property {HTMLDivElement} over
 * @property {DOMRect} rect
 * @property {(scaleKey: string, limits: { min: number | null, max: number | null}) => void} setScale
 * @property {(fn: () => void) => void} batch
 * @property {(leftTop: number, scaleKey: string) => number} posToVal
 * @property {(val: number, scaleKey: string) => number} valToPos
 * @property {(data: number[][], resetScales: boolean) => void} setData
 */

/**
 * @param {HTMLElement} container
 * @param {Object} config
 * @param {Record<string, { data: number[], label: string, color: string }>} config.sensors
 * @param {number[]} config.timestamps
 * @param {() => boolean} autoScaleGetter
 * @returns {uPlot}
 */
export function createGraph(container, config, autoScaleGetter) {
	container.classList.add("ldb-graph");

	// Detects if range needs to be recalculated
	function autoScale() {
		return autoScaleGetter() || !Number.isFinite(this.min);
	}

	const entries = Object.entries(config.sensors);
	const plot = new uPlot({
		width: container.clientWidth,
		scales: {
			x: {
				time: true,
				auto: false
			},
			...Object.fromEntries(entries.map(([ key ]) => [ key, { auto: autoScale }]))
		},
		axes: [
			{
				scale: "x",
				side: 2,
				grid: { show: true }
			},
			...entries.map(([ key, { label, color, main } ]) => ({
				scale: key,
				stroke: color,
				side: (main) ? 3 : 1,
				grid: { show: main }
			}))
		],
		series: [
			{
				scale: "x",
				label: "Time"
			},
			...entries.map(([ key, { label, color } ]) => ({
				scale: key,
				label: label,
				stroke: color,
				width: 1.5
			}))
		],
		cursor: {
			drag: { x: false },
			bind: {
				dblclick: () => {/* noop */}
			}
		}
	}, [ config.timestamps, ...Object.values(config.sensors).map(({ data }) => data) ], container);

	// Automatically adjusts plot size to container
	new ResizeObserver(() => {
		plot.setSize({
			width: container.clientWidth,
			height: container.clientHeight - (plot.root.clientHeight - (plot.height || 0))
		});
	}).observe(container);

	return plot;
}
