// @ts-check

import { GraphView } from "./graph/view.js";
import { CaptureManager } from "./capture.js";

/**
 * @template {Record<string, { data: number[] }>} Sensors
 */
export class LiveDashboard {
	/**
	 * @param {Object} config
	 * @param {() => Promise<Record<keyof Sensors, number>>} [config.capture]
	 * @param {number} [config.interval]
	 * @param {number[]} config.timestamps
	 * @param {Record<keyof Sensors, { data: number[], label: string, color: string }>} config.sensors
	 */
	constructor(config) {
		this.config = config;
		this.captureManager = new CaptureManager(this.config.timestamps, this.config.sensors);
	}

	/**
	 * Creates a graph and appends it to the container
	 * @param {HTMLElement} container
	 */
	createGraphView(container) {
		const graphView = new GraphView(container, this.config);
		this.captureManager.listeners.push(() => graphView.update());
	}

	/**
	 * Starts a capture loop
	 */
	async loop() {
		if (!this.config.capture) return null;
		const interval = (this.config.interval != null) ? this.config.interval : 500;
		this.captureManager.loop(this.config.capture, interval);
	}

	/**
	 * Pushes captured data to the system
	 * @param {number} timestamp
	 * @param {Record<keyof Sensors,number>} data
	 */
	pushData(timestamp, data) {
		this.captureManager.push(timestamp, data);
	}

	/**
	 * @param {string} filename
	 * @param {string} [delimiter]
	 */
	download(filename, delimiter) {
		const element = document.createElement("a");
		element.href = `data:text/plain;charset-utf8,${encodeURIComponent(this.captureManager.toCSV(delimiter))}`;
		element.download = filename;
		element.click();
	}
}
