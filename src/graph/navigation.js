// @ts-check

// spell-checker: word touchpad

/** @typedef {import("./graph.js").uPlot2} uPlot */

/**
 * @typedef GraphHandlers
 * @property {(autoScaleState: boolean) => void} autoScaleSetter
 * @property {(xAxisLimits: { min: number, max: number }) => void} updateRangePicker
 * @property {() => boolean} verticalZoomDefaultGetter
 */

/**
 * @typedef ScaleInfo
 * @property {number} pixelOffset
 * @property {number} pixelRange
 * @property {number} valueRange
 * @property {number} anchor
 */

const touchAxisSelectionThreshold = 4;
const touchMinPinchDistance = 24;



/**
 * Scales visible zoom range around an anchor
 * @param {number} min Smallest number currently in the axis
 * @param {number} max Biggest number currently in the axis
 * @param {number} delta Change to the scale
 * @param {number} anchor Position of the anchor to scale around
 * @returns {{ min: number, max: number }}
 */
function scaleLimits(min, max, delta, anchor) {
	const factor = Math.exp(delta * 0.002);
	const initialRange = max - min;
	const anchorValue = min + initialRange * anchor;
	const zoomedRange = initialRange * factor;

	return {
		min: anchorValue - zoomedRange * anchor,
		max: anchorValue + zoomedRange * (1 - anchor)
	};
}

/**
 * @param {uPlot} plot Plot to zoom time scale on
 * @param {number} delta Change to the time scale
 * @param {number} anchor Position of the anchor to scale time around
 */
function zoomTime(plot, delta, anchor) {
	const limits = plot.scales.x;
	const { min, max } = scaleLimits(limits.min, limits.max, delta, anchor);
	const [ xAxisData ] = plot.data;
	plot.setScale("x", {
		min: Math.max(min, xAxisData[0]),
		max: Math.min(max, xAxisData[xAxisData.length - 1])
	});
}

/**
 * @param {uPlot} plot
 * @param {number} min
 * @param {number} max
 * @param {number} offset
 */
function moveTime(plot, min, max, offset) {
	offset *= (max - min);
	min += offset;
	max += offset;

	// Clamps plot view to its data limits
	const [ xAxisData ] = plot.data;
	const first = xAxisData[0];
	const last = xAxisData[xAxisData.length - 1];
	if (max > last) {
		min -= max - last;
		max = last;
	}
	else if (min < first) {
		max -= min - first;
		min = first;
	}

	plot.setScale("x", { min, max });
}

/**
 * Registers click and drag handler with automatic cleanup
 * @param {(moveEvent: MouseEvent) => void} dragMoveHandler
 */
function registerDragHandler(dragMoveHandler) {
	function dragStopHandler() {
		document.removeEventListener("mousemove", dragMoveHandler);
		document.removeEventListener("mouseup", dragStopHandler);
	}

	document.addEventListener("mousemove", dragMoveHandler);
	document.addEventListener("mouseup", dragStopHandler);
}



/**
 * @param {uPlot} plot
 * @param {string} key
 * @param {number} anchorPosition
 */
function createScaleInfo(plot, key, anchorPosition) {
	const { min, max } = plot.scales[key];
	const pixelMin = plot.valToPos(min, key);
	const pixelMax = plot.valToPos(max, key);

	return {
		pixelRange: pixelMax - pixelMin,
		pixelOffset: pixelMin,
		valueRange: max - min,
		anchor: plot.posToVal(anchorPosition, key)
	};
}

/**
 * @param {ScaleInfo} scaleInfo
 * @param {number} position
 * @param {number} factor
 */
function touchScaleLimits(scaleInfo, position, factor) {
	const ratio = (position - scaleInfo.pixelOffset) / scaleInfo.pixelRange;
	const range = scaleInfo.valueRange * factor;
	const min = scaleInfo.anchor - ratio * range;
	const max = min + range;
	return { min, max };
}

/**
 * @param {uPlot} plot
 * @param {string} name
 * @param {ScaleInfo} scaleInfo
 * @param {number} position
 * @param {number} factor
 */
function applyTouchTimeScale(plot, name, scaleInfo, position, factor) {
	const { min, max } = touchScaleLimits(scaleInfo, position, factor);
	const [ xAxisData ] = plot.data;
	plot.setScale(name, {
		min: Math.max(min, xAxisData[0]),
		max: Math.min(max, xAxisData[xAxisData.length - 1])
	});
}

/**
 * @param {HTMLDivElement} target
 * @param {(touches: TouchList, rect: DOMRect) => void} reset
 * @param {(touchesStart: TouchList, touchesLatest: TouchList, rect: DOMRect) => void} update
 * @param {DOMRect} rect
 */
function registerTouchHandler(target, reset, update, rect) {
	/**
	 * @this {HTMLDivElement}
	 * @param {TouchEvent} startEvent
	 */
	function elementTouchStartHandler(startEvent) {
		startEvent.preventDefault();

		// Removes plot start event listener while active
		target.removeEventListener("touchstart", elementTouchStartHandler);

		/** @type {number|null} */
		let animationFrameHandle = null;

		/** @type {TouchList} */
		let touchesLatest;
		let touchesStart = startEvent.touches;

		reset(touchesStart, rect);

		function requestAnimationFrameCallback() {
			animationFrameHandle = null;
			update(touchesStart, touchesLatest, rect);
		}

		/**
		 * @param {TouchEvent} event
		 */
		function updateStartPosition(event) {
			// Updates plot immediately before reading data from it
			if (animationFrameHandle != null) {
				cancelAnimationFrame(animationFrameHandle);
				animationFrameHandle = null;
				update(touchesStart, touchesLatest, rect);
			}

			touchesStart = event.touches;
			reset(touchesStart, rect);
		}

		/**
		 * @param {TouchEvent} event
		 */
		function touchStartHandler(event) {
			event.preventDefault();

			if (event.touches.length > 2) return;

			updateStartPosition(event);
		}

		/**
		 * @param {TouchEvent} event
		 */
		function touchMoveHandler(event) {
			event.preventDefault();

			touchesLatest = event.touches;
			if (animationFrameHandle == null) {
				animationFrameHandle = requestAnimationFrame(requestAnimationFrameCallback);
			}
		}

		/**
		 * @param {TouchEvent} event
		 */
		function touchStopHandler(event) {
			if (event.touches.length !== 0) {
				updateStartPosition(event);
				return;
			}

			document.removeEventListener("touchstart", touchStartHandler);
			document.removeEventListener("touchmove", touchMoveHandler);
			document.removeEventListener("touchend", touchStopHandler);
			document.removeEventListener("touchcancel", touchStopHandler);

			target.addEventListener("touchstart", elementTouchStartHandler);
		}

		// Registers all event handlers
		document.addEventListener("touchstart", touchStartHandler, { passive: false });
		document.addEventListener("touchmove", touchMoveHandler, { passive: false });
		document.addEventListener("touchend", touchStopHandler);
		document.addEventListener("touchcancel", touchStopHandler);
	}

	target.addEventListener("touchstart", elementTouchStartHandler);
}



/**
 * Registers a navigation handler for horizontal scale events
 * @param {uPlot} plot
 * @param {GraphHandlers} handlers
 */
export function registerHorizontalNavigationHandlers(plot, handlers) {
	const target = plot.axes[0]._el;

	// Pan or zoom time scale on scroll event or touchpad pinch event over X scale
	target.addEventListener("wheel", (event) => {
		event.preventDefault();

		// Moves time scale on horizontal scroll
		if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
			const { min, max } = plot.scales.x;
			moveTime(plot, min, max, event.deltaX / plot.rect.width);
		}
		// Moves time scale on vertical scroll with shift modifier key held
		else if (event.shiftKey) {
			const { min, max } = plot.scales.x;
			moveTime(plot, min, max, event.deltaY / plot.rect.height);
		}
		// Zooms time scale on vertical scroll without shift modifier key held
		else {
			zoomTime(plot, event.deltaY, (event.clientX - plot.rect.left) / plot.rect.width);
		}

		handlers.updateRangePicker(plot.scales.x);
	});

	// Sets time scale to full range on double clicking X scale
	target.addEventListener("dblclick", (event) => {
		event.preventDefault();

		const [ xAxisData ] = plot.data;
		plot.setScale("x", {
			min: xAxisData[0],
			max: xAxisData[xAxisData.length - 1]
		});

		handlers.updateRangePicker(plot.scales.x);
	});

	// Offsets horizontal axis when dragging its scale
	target.addEventListener("mousedown", (startEvent) => {
		startEvent.preventDefault();

		const { min, max } = plot.scales.x;
		registerDragHandler((moveEvent) => {
			moveTime(plot, min, max, -(moveEvent.clientX - startEvent.clientX) / plot.over.clientWidth);
			handlers.updateRangePicker(plot.scales.x);
		});
	});

	/** @type {ScaleInfo} */
	let scaleInfo;

	/**
	 * @param {TouchList} touches
	 * @param {DOMRect} rect
	 */
	function reset(touches, rect) {
		const anchor = (touches.length === 1) ? touches[0].clientX : (touches[0].clientX + touches[1].clientX) / 2;
		scaleInfo = createScaleInfo(plot, "x", anchor - rect.left);
	}

	/**
	 * @param {TouchList} touchesStart
	 * @param {TouchList} touchesLatest
	 * @param {DOMRect} rect
	 */
	function update(touchesStart, touchesLatest, rect) {
		if (touchesStart.length === 1) {
			const xLatest = touchesLatest[0].clientX - rect.left;
			applyTouchTimeScale(plot, "x", scaleInfo, xLatest, 1);
		}
		else {
			const dxStart = Math.abs(touchesStart[0].clientX - touchesStart[1].clientX);
			const dxLatest = Math.abs(touchesLatest[0].clientX - touchesLatest[1].clientX);
			const factor = Math.max(dxStart, touchMinPinchDistance) / Math.max(dxLatest, touchMinPinchDistance);
			const xLatest = (touchesLatest[0].clientX + touchesLatest[1].clientX) / 2 - rect.left;
			applyTouchTimeScale(plot, "x", scaleInfo, xLatest, factor);
		}

		handlers.updateRangePicker(plot.scales.x);
	}

	registerTouchHandler(target, reset, update, plot.rect);
}

/**
 * Registers a navigation handler for vertical scale events
 * @param {uPlot} plot
 * @param {string} key
 * @param {HTMLDivElement} target
 * @param {GraphHandlers} handlers
 */
export function registerVerticalNavigationHandlers(plot, key, target, handlers) {
	// Zooms individual Y axis on wheel event over Y scale
	target.addEventListener("wheel", (event) => {
		event.preventDefault();

		// Ignores horizontal scroll
		if (!event.deltaY) return;

		// Moves vertical axis when shift is held
		if (event.shiftKey) {
			const { min, max } = plot.scales[key];
			const offset = event.deltaY * (max - min) / plot.rect.height;
			plot.setScale(key, {
				min: min + offset,
				max: max + offset
			});
		}
		// Zooms vertical axis when shift is not held
		else {
			const { min, max } = plot.scales[key];
			const anchor = 1 - (event.clientY - plot.rect.top) / plot.rect.height;
			plot.setScale(key, scaleLimits(min, max, event.deltaY, anchor));
		}

		// Disables auto scaling on manual override
		handlers.autoScaleSetter(false);
	});

	// Auto-scales vertical axis on double clicking its Y scale
	target.addEventListener("dblclick", (event) => {
		event.preventDefault();
		plot.setScale(key, { min: null, max: null });
	});

	// Offsets vertical axis by dragging its scale
	target.addEventListener("mousedown", (startEvent) => {
		const { min, max } = plot.scales[key];
		const factor = (max - min) / plot.over.clientHeight;

		registerDragHandler((moveEvent) => {
			const distance = (moveEvent.clientY - startEvent.clientY) * factor;
			plot.setScale(key, {
				min: min + distance,
				max: max + distance
			});

			// Disables auto scaling on manual override
			handlers.autoScaleSetter(false);
		});
	});

	/** @type {ScaleInfo} */
	let scaleInfo;

	/**
	 * @param {TouchList} touches
	 * @param {DOMRect} rect
	 */
	function reset(touches, rect) {
		const anchorPosition = (touches.length === 1) ? touches[0].clientY : (touches[0].clientY + touches[1].clientY) / 2;
		scaleInfo = createScaleInfo(plot, key, anchorPosition - rect.top);
	}

	/**
	 * @param {TouchList} touchesStart
	 * @param {TouchList} touchesLatest
	 * @param {DOMRect} rect
	 */
	function update(touchesStart, touchesLatest, rect) {
		if (touchesStart.length === 1) {
			const yLatest = touchesLatest[0].clientY - rect.top;
			plot.setScale(key, touchScaleLimits(scaleInfo, yLatest, 1));
		}
		else {
			const dyStart = Math.abs(touchesStart[0].clientY - touchesStart[1].clientY);
			const dyLatest = Math.abs(touchesLatest[0].clientY - touchesLatest[1].clientY);
			const factor = Math.max(dyStart, touchMinPinchDistance) / Math.max(dyLatest, touchMinPinchDistance);
			const yLatest = (touchesLatest[0].clientY + touchesLatest[1].clientY) / 2 - rect.top;
			plot.setScale(key, touchScaleLimits(scaleInfo, yLatest, factor));
		}

		handlers.autoScaleSetter(false);
	}

	registerTouchHandler(target, reset, update, plot.rect);
}

/**
 * @param {uPlot} plot
 * @param {GraphHandlers} handlers
 */
export function registerGraphNavigationHandlers(plot, handlers) {
	const target = plot.over;

	// Scroll wheel events or touchpad touch pinch event over graph
	target.addEventListener("wheel", (event) => {
		event.preventDefault();

		// Handles horizontal scroll
		if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
			// Zooms horizontally when ctrl/cmd modifier key is held
			if (event.ctrlKey || event.metaKey) {
				zoomTime(plot, event.deltaX, (event.clientX - plot.rect.left) / plot.rect.width);
			}
			// Moves horizontally when ctrl/cmd modifier key is not held
			else {
				const { min, max } = plot.scales.x;
				moveTime(plot, min, max, event.deltaX / plot.over.clientWidth);
			}

			handlers.updateRangePicker(plot.scales.x);
		}
		// Handles vertical scroll
		else if (event.deltaY) {
			// Moves vertically when shift modifier key is held
			if (event.shiftKey) {
				plot.batch(() => {
					for (let i = 1; i < plot.axes.length; i++) {
						const key = plot.axes[i].scale;
						const { min, max } = plot.scales[key];
						const shift = -event.deltaY / plot.over.clientHeight * (max - min);
						plot.setScale(key, {
							min: min + shift,
							max: max + shift
						});
					}
				});
			}
			// Zooms all vertical axis when alt modifier key matches default configuration
			else if (event.altKey === handlers.verticalZoomDefaultGetter()) {
				const anchor = (1 - (event.clientY - plot.rect.top) / plot.rect.height);
				plot.batch(() => {
					for (let i = 1; i < plot.axes.length; i++) {
						const key = plot.axes[i].scale;
						const { min, max } = plot.scales[key];
						plot.setScale(key, scaleLimits(min, max, event.deltaY, anchor));
					}
				});
			}
			// Zooms horizontally when alt modifier key does not match default configuration
			else {
				zoomTime(plot, event.deltaY, (event.clientX - plot.rect.left) / plot.rect.width);
				handlers.updateRangePicker(plot.scales.x);
				return;
			}

			// Disables auto scaling on modification
			handlers.autoScaleSetter(false);
		}
	});

	// Fits all Y scales visible data to the vertical bounds on graph
	target.addEventListener("dblclick", (event) => {
		event.preventDefault();

		plot.batch(() => {
			for (let i = 1; i < plot.axes.length; i++) {
				plot.setScale(plot.axes[i].scale, { min: null, max: null });
			}
		});

		handlers.autoScaleSetter(true);
	});

	// Offsets both horizontal and vertical axes when dragging
	target.addEventListener("mousedown", (startEvent) => {
		const { min: xMin, max: xMax } = plot.scales.x;
		let lastClientY = startEvent.clientY;

		registerDragHandler((moveEvent) => {
			const offset = (moveEvent.clientY - lastClientY) / plot.over.clientHeight;
			lastClientY = moveEvent.clientY;

			plot.batch(() => {
				moveTime(plot, xMin, xMax, -(moveEvent.clientX - startEvent.clientX) / plot.over.clientWidth);

				for (let i = 1; i < plot.axes.length; i++) {
					const key = plot.axes[i].scale;
					const { min: yMin, max: yMax } = plot.scales[key];
					const offset_axis = offset * (yMax - yMin);

					plot.setScale(key, {
						min: yMin + offset_axis,
						max: yMax + offset_axis
					});
				}
			});

			handlers.updateRangePicker(plot.scales.x);
			handlers.autoScaleSetter(false);
		});
	});

	/** @type {ScaleInfo[]} */
	const scalesInfo = [];
	let zoomAxis = null;

	/**
	 * @param {TouchList} touches
	 * @param {DOMRect} rect
	 */
	function reset(touches, rect) {
		zoomAxis = null;

		let xAnchorPosition;
		let yAnchorPosition;
		if (touches.length === 1) {
			xAnchorPosition = touches[0].clientX - rect.left;
			yAnchorPosition = touches[0].clientY - rect.top;
		}
		else {
			xAnchorPosition = (touches[0].clientX + touches[1].clientX) / 2 - rect.left;
			yAnchorPosition = (touches[0].clientY + touches[1].clientY) / 2 - rect.top;
		}

		scalesInfo[0] = createScaleInfo(plot, plot.axes[0].scale, xAnchorPosition);
		for (let i = 1; i < plot.axes.length; i++) {
			scalesInfo[i] = createScaleInfo(plot, plot.axes[i].scale, yAnchorPosition);
		}
	}

	/**
	 * @param {TouchList} touchesStart
	 * @param {TouchList} touchesLatest
	 * @param {DOMRect} rect
	 */
	function update(touchesStart, touchesLatest, rect) {
		let xLatest;
		let yLatest;
		let xFactor;
		let yFactor;

		// Moves axes on single touch drags
		if (touchesStart.length === 1) {
			xLatest = touchesLatest[0].clientX - rect.left;
			yLatest = touchesLatest[0].clientY - rect.top;
			xFactor = 1;
			yFactor = 1;
		}
		// Zooms axes on two finger pinch
		else {
			const dxStart = Math.abs(touchesStart[0].clientX - touchesStart[1].clientX);
			const dyStart = Math.abs(touchesStart[0].clientY - touchesStart[1].clientY);
			const dxLatest = Math.abs(touchesLatest[0].clientX - touchesLatest[1].clientX);
			const dyLatest = Math.abs(touchesLatest[0].clientY - touchesLatest[1].clientY);
			xLatest = ((touchesLatest[0].clientX + touchesLatest[1].clientX) / 2) - rect.left;
			yLatest = ((touchesLatest[0].clientY + touchesLatest[1].clientY) / 2) - rect.top;

			if (zoomAxis === null) {
				const xChange = Math.abs(dxLatest - dxStart);
				const yChange = Math.abs(dyLatest - dyStart);

				if (Math.max(xChange, yChange) > touchAxisSelectionThreshold) {
					zoomAxis = (xChange > yChange) ? "x" : "y";
				}
			}

			xFactor = (zoomAxis === "x") ? Math.max(dxStart, touchMinPinchDistance) / Math.max(dxLatest, touchMinPinchDistance) : 1;

			yFactor = (zoomAxis === "y") ? Math.max(dyStart, touchMinPinchDistance) / Math.max(dyLatest, touchMinPinchDistance) : 1;
		}

		plot.batch(() => {
			applyTouchTimeScale(plot, "x", scalesInfo[0], xLatest, xFactor);
			for (let i = 1; i < scalesInfo.length; i++) {
				plot.setScale(plot.axes[i].scale, touchScaleLimits(scalesInfo[i], yLatest, yFactor));
			}
		});

		handlers.updateRangePicker(plot.scales.x);
		handlers.autoScaleSetter(false);
	}

	registerTouchHandler(target, reset, update, plot.rect);
}



/**
 * Registers all types of navigation handlers
 * @param {uPlot} plot
 * @param {GraphHandlers} handlers
 */
export function registerNavigationHandlers(plot, handlers) {
	registerGraphNavigationHandlers(plot, handlers);
	registerHorizontalNavigationHandlers(plot, handlers);

	for (let i = 1; i < plot.axes.length; i++) {
		const key = plot.axes[i].scale;
		const target = plot.axes[i]._el;
		registerVerticalNavigationHandlers(plot, key, target, handlers);
	}
}
