// @ts-check

/**
 * @template {Record<string, { data: number[] }>} Sensors
 */
export class CaptureManager {
	/**
	 * @param {number[]} timestamps
	 * @param {Sensors} sensors
	 */
	constructor(timestamps, sensors) {
		this.timestamps = timestamps;
		this.sensorDataEntires = Object.entries(sensors);
		
		/** @type {(() => void)[]} */
		this.listeners = [];

		this.loopTimer = null;
		this.loopId = 0;
	}

	/**
	 * Pushes captured data and timestamp to system backing data
	 * @param {number} timestamp
	 * @param {Record<keyof Sensors,number>} capturedData
	 */
	push(timestamp, capturedData) {
		// Pushes timestamp and captured data to backing arrays
		this.timestamps.push(timestamp);
		for (const [ key, sensorDataArray ] of this.sensorDataEntires) {
			sensorDataArray.data.push(capturedData[key]);
		}

		// Fires callbacks listening to data push events
		for (const listener of this.listeners) {
			listener();
		}
	}

	/**
	 * Runs specified capture function and pushes its returned data to the system backing data
	 * @param {() => Promise<Record<keyof Sensors, number>>} captureFunction
	*/
	async run(captureFunction) {
		const timestamp = Date.now() / 1000;
		const capturedData = await captureFunction();
		this.push(timestamp, capturedData);
	}

	/**
	 * Starts running capture function on an interval or resets interval time if already running
	 * @param {() => Promise<Record<keyof Sensors,number>>} captureFunction
	 * @param {number} interval
	 */
	async loop(captureFunction, interval) {
		// Identifier to know if a new loop has taken over
		const id = ++this.loopId;

		// Runs capture function immediately if not already running
		if (id === 1) {
			await this.run(captureFunction);
		}
		// Cleans up existing timer before creating a new one
		else if (this.loopTimer) {
			clearTimeout(this.loopTimer);
		}

		// Runs capture function on an interval until another loop instance takes over
		while (id === this.loopId) {
			await new Promise((resolve) => this.loopTimer = setTimeout(resolve, interval));
			await this.run(captureFunction);
		}
	}

	/**
	 * Cancels running loop
	 */
	cancelLoop() {
		if (this.loopId === 0) return;
		this.loopId = 0;

		if (this.loopTimer) {
			clearTimeout(this.loopTimer);
		}
	}

	/**
	 * @param {string} [delimiter]
	 */
	toCSV(delimiter = ",") {
		const arr = [ "timestamp" + delimiter + this.sensorDataEntires.map(([ key ]) => key).join(delimiter) ];
		for (let i = 0; i < this.timestamps.length; i++) {
			const values = this.sensorDataEntires.map(([ , value ]) => value.data[i]);
			arr.push(this.timestamps[i] + delimiter + values.join(delimiter));
		}

		return arr.join("\n");
	}
}
