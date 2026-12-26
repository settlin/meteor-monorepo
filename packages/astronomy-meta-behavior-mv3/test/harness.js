// Registers each test with Tinytest and with mocha. scripts/test.sh runs both
// drivers, and each runs only its own tests.
import { EJSON } from 'meteor/ejson';

export const testCase = (name, run) => {
	Tinytest.addAsync(name, async (test) => {
		try {
			await run();
			test.ok();
		} catch (error) {
			test.fail({ type: 'exception', message: String((error && error.stack) || error) });
		}
	});
	if (typeof it === 'function') {
		it(name, function () {
			this.timeout(30000);
			return run();
		});
	}
};

export const ok = (value, message = 'expected a truthy value') => {
	if (!value) {
		throw new Error(message);
	}
};

export const equal = (actual, expected) => {
	ok(EJSON.equals(actual, expected), `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
};

export const rejection = async (promise) => {
	try {
		await promise;
	} catch (error) {
		return error;
	}
	throw new Error('expected a rejection');
};

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
