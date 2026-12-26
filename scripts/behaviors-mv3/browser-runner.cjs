// Opens a test page in headless Chrome, which runs the client tests, and waits for them to end.
// Handles both drivers: meteortesting:mocha (window.testsDone) and test-in-console (TEST_STATUS).
const puppeteer = require('puppeteer');

(async () => {
	const url = process.argv[2];
	const browser = await puppeteer.launch({
		executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
		args: ['--no-sandbox'],
	});
	const page = await browser.newPage();
	page.on('console', (msg) => console.log(msg.text()));
	page.on('pageerror', (err) => console.log(`PAGE ERROR ${err.stack || err.message}`));
	await page.goto(url);
	await page.waitForFunction(
		'window.testsDone || (window.TEST_STATUS && window.TEST_STATUS.DONE)',
		{timeout: 600000, polling: 1000},
	);
	const failures = await page.evaluate(
		'window.TEST_STATUS ? window.TEST_STATUS.FAILURES : window.testFailures',
	);
	const ran = await page.evaluate(() => window.TEST_STATUS
		? null
		: document.querySelectorAll('#mocha li.test').length);
	console.log(`CLIENT RUN DONE failures=${failures}${ran === null ? '' : ` mocha-tests=${ran}`}`);
	await browser.close();
	process.exit(failures || ran === 0 ? 1 : 0);
})().catch((err) => {
	console.error(err);
	process.exit(2);
});
