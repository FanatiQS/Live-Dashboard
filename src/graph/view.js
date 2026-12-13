// @ts-check

import { createGraph } from "./graph.js";
import { createLiveButton } from "./live-button.js";
import { registerNavigationHandlers } from "./navigation.js";
import { RangePicker } from "./range-picker.js";
import { createViewPresets } from "./preset-buttons.js";
import { createAutoScaleToggle } from "./auto-scale.js";

export class GraphView {
	/**
	 * @param {HTMLElement} container
	 * @param {Object} config
	 * @param {Record<string,{ data: number[], label: string, color: string}>} config.sensors
	 * @param {number[]} config.timestamps
	 */
	constructor(container, config) {
		/** @type {((xAxisLimits: { min: number, max: number }, index: number) => void)[]} */
		this.dataPushListeners = [];

		container.classList.add("ldb-container");

		const toolbar = document.createElement("div");
		toolbar.classList.add("ldb-graph-toolbar");
		container.appendChild(toolbar);

		this.plot = createGraph(container.appendChild(document.createElement("div")), config, () => {
			return autoScaleElement.checked;
		});
		this.dataPushListeners.push((xAxisLimits) => this.plot.setScale("x", xAxisLimits));

		const rangePicker = new RangePicker(this.plot.scales.x, this.plot.data[0], (xAxisLimits) => {
			this.plot.setScale("x", xAxisLimits);
		});
		this.dataPushListeners.push((xAxisLimits) => rangePicker.update(xAxisLimits));
		toolbar.appendChild(rangePicker.container);

		const autoScaleElement = createAutoScaleToggle(this.plot);
		toolbar.appendChild(autoScaleElement);

		toolbar.appendChild(createViewPresets(this.plot.data[0], this.dataPushListeners, (xAxisLimits) => {
			this.plot.setScale("x", xAxisLimits);
			rangePicker.update(xAxisLimits);
		}));

		toolbar.appendChild(createLiveButton(this.plot.scales.x, this.plot.data[0], (xAxisLimits) => {
			this.plot.setScale("x", xAxisLimits);
			rangePicker.update(xAxisLimits);
		}));

		registerNavigationHandlers(this.plot, {
			updateRangePicker: (xAxisLimits) => rangePicker.update(xAxisLimits),
			autoScaleSetter: (autoScaleState) => autoScaleElement.checked = autoScaleState,
			verticalZoomDefaultGetter: () => true
		});
	}

	update() {
		// Force updates plot with updated backing data
		this.plot.setData(this.plot.data, false);

		// Sticks to right side if all the way to the edge before update
		const { min, max } = this.plot.scales.x;
		const [ xAxisData ] = this.plot.data;
		if (max >= xAxisData[xAxisData.length - 2] || max == null) {
			const latest = xAxisData[xAxisData.length - 1];
			const xAxisLimits = {
				min: (min <= xAxisData[0]) ? xAxisData[0] : latest - (max - min),
				max: latest
			};

			for (let i = this.dataPushListeners.length - 1; i >= 0; i--) {
				this.dataPushListeners[i](xAxisLimits, i);
			}
		}
	}
}
