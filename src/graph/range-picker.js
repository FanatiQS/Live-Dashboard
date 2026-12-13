// @ts-check

// spell-checker: word datetime

/**
 * Formats UNIX epoch time for datetime-local
 * @param {number} value
 */
function formatDateValue(value) {
	const offset = new Date().getTimezoneOffset() * 60 * 1000;
	return new Date(value * 1000 - offset).toISOString().slice(0, 16);
}

/**
 * Creates a date+time picker
 * @param {number} value
 * @param {() => void} rangeUpdateHandler
 */
function createPicker(value, rangeUpdateHandler) {
	const element = document.createElement("input");
	element.classList.add("ldb-graph-range");
	element.type = "datetime-local";
	element.value = formatDateValue((value != null) ? value : Date.now() / 1000);

	// Suppresses onchange events from firing while typing
	element.addEventListener("keypress", (event) => {
		if (event.code === "Enter") {
			element.removeAttribute("data-suppressed");
			rangeUpdateHandler();
		}
		else {
			element.setAttribute("data-suppressed", "true");
		}
	});

	// Updates after typing is done
	element.addEventListener("blur", () => {
		if (!element.hasAttribute("data-suppressed")) return;
		element.removeAttribute("data-suppressed");
		rangeUpdateHandler();
	});

	// Runs event handler if not triggered by typing
	element.addEventListener("change", () => {
		if (element.hasAttribute("data-suppressed")) return;
		rangeUpdateHandler();
	})

	return element;
}

/**
 * Clamps value to bounds
 * @param {HTMLInputElement} element
 * @param {number} min
 * @param {number} max
 */
function clampRangeValue(element, min, max) {
	const value = new Date(element.value).getTime() / 1000;

	if (value < min) {
		if ((min - value) > 60) {
			element.value = formatDateValue(min);
		}
		return min;
	}
	else if ((max - value) < 60) {
		if (value > max) {
			element.value = formatDateValue(max);
		}
		return max;
	}

	return value;
}

export class RangePicker {
	/**
	 * @param {{ min: number, max: number }} xAxisLimits
	 * @param {number[]} xAxisData
	 * @param {(xAxisLimits: { min: number, max: number }) => void} rangeUpdateHandler
	 */
	constructor(xAxisLimits, xAxisData, rangeUpdateHandler) {
		this.container = document.createElement("div");

		this.minPicker = createPicker(xAxisData[0], () => {
			const value = clampRangeValue(this.minPicker, xAxisData[0], xAxisData[xAxisData.length - 1] - 60);

			if (value >= xAxisLimits.max) {
				this.maxPicker.value = formatDateValue(value + 60);
				rangeUpdateHandler({ min: value, max: value + 60 });
			}
			else {
				rangeUpdateHandler({ min: value, max: xAxisLimits.max });
			}
		});

		this.maxPicker = createPicker(xAxisData[xAxisData.length - 1], () => {
			const value = clampRangeValue(this.maxPicker, xAxisData[0] + 60, xAxisData[xAxisData.length - 1]);

			if (value <= xAxisLimits.min) {
				this.minPicker.value = formatDateValue(value - 60);
				rangeUpdateHandler({ min: value - 60, max: value });
			}
			else {
				rangeUpdateHandler({ min: xAxisLimits.min, max: value });
			}
		});
		
		this.container.appendChild(this.minPicker);
		this.container.appendChild(document.createElement("span")).textContent = "→";
		this.container.appendChild(this.maxPicker);
	}

	/**
	 * @param {{ min: number, max: number }} xAxisLimits
	 */
	update(xAxisLimits) {
		if (!this.minPicker.hasAttribute("data-suppressed")) {
			this.minPicker.value = formatDateValue(xAxisLimits.min);
		}
		if (!this.maxPicker.hasAttribute("data-suppressed")) {
			this.maxPicker.value = formatDateValue(xAxisLimits.max);
		}
	}
}
