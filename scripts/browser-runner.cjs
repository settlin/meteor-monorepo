// Opens the test page in headless Chrome, which runs the client tests, and waits for the run to end.
const puppeteer = require('puppeteer');

(async () => {
	const url = process.argv[2];
	const browser = await puppeteer.launch({args: ['--no-sandbox']});
	const page = await browser.newPage();
	page.on('console', (msg) => console.log(msg.text()));
	page.on('pageerror', (err) => console.log(`PAGE ERROR ${err.stack || err.message}`));
	await page.goto(url);
	await page.waitForFunction('window.TEST_STATUS && window.TEST_STATUS.DONE', {timeout: 600000, polling: 1000});
	const failures = await page.evaluate('window.TEST_STATUS.FAILURES');
	console.log(`RUN DONE failures=${failures}`);
	await browser.close();
	process.exit(failures ? 1 : 0);
})().catch((err) => {
	console.error(err);
	process.exit(2);
});
