import si from "systeminformation";
import express from "express";

const app = express();

app.use(express.static(`${import.meta.dirname}/../../src`));

app.get("/", (req, res) => res.sendFile(`${import.meta.dirname}/index.html`));

app.get("/data", async (req, res) => {
	const entries = await Promise.all([
		si.currentLoad().then(({ avgLoad }) => [ "cpu", avgLoad ]),
		si.mem().then(({ used }) => [ "mem", used / 1024 / 1024 / 1024 ]),
		si.battery().then(({ percent }) => [ "batt", percent ]),
		si.wifiNetworks().then(([ netif ]) => [ "wifi", netif?.signalLevel ]),
		si.cpuTemperature().then(({ main }) => [ "temp", main ])
	]);
	res.end(JSON.stringify(Object.fromEntries(entries)));
});

app.listen(3000);
